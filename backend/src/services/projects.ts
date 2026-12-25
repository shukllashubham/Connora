import { today } from "@connora/shared";
import { after, changed, contains, NotFound, notify, PAGE_SIZE, people, slice, UserError } from "../core.ts";
import { together } from "../db.ts";
import type { ListQuery, ProjectInput, ProposalInput, SubmitWorkInput, TimeInput } from "../inputs.ts";
import { Job, Project, Proposal } from "../models.ts";
import { addCharge } from "./charges.ts";

export async function createProject(me: string, input: ProjectInput) {
  if (input.deadline < today()) throw new UserError("Pick a deadline that is today or later.");
  const [p] = await Project.create([{ ownerId: me, ...input }]);
  return { id: p!._id };
}

export async function listProjects(me: string, { q, page, view }: ListQuery) {
  const open = { status: "open" as const, ...(q ? { $or: ["title", "description", "skills"].map((f) => ({ [f]: contains(q) })) } : {}) };
  const found = await Project.find(view === "mine" ? { ownerId: me } : open)
    .sort({ createdAt: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE + 1).lean();
  const { rows, more } = slice(found);
  return { more, rows: rows.map(({ _id, title, description, skills, deadline, budgetMin, budgetMax, pricing, status }) =>
    ({ id: _id, title, description, skills, deadline, budgetMin, budgetMax, pricing, status })) };
}

export async function myProposals(me: string) {
  const rows = await Proposal.find({ freelancerId: me }).sort({ createdAt: -1 }).limit(100).lean();
  const projects = await Project.find({ _id: { $in: rows.map((r) => r.projectId) } }, { title: 1 }).lean();
  return rows.map((r) => ({ id: r._id, projectId: r.projectId, status: r.status, title: projects.find((p) => p._id === r.projectId)?.title ?? "" }));
}

/** The owner sees every proposal. Everyone else sees only their own. */
export async function getProject(me: string, id: string) {
  const p = await Project.findById(id).lean();
  if (!p) throw new NotFound("project");
  const mine = p.ownerId === me;
  const proposals = await Proposal.find(mine ? { projectId: id, status: { $ne: "withdrawn" } } : { projectId: id, freelancerId: me })
    .sort({ createdAt: 1 }).lean();
  if (p.status !== "open" && !mine && !proposals.length) throw new NotFound("project");
  const job = await Job.findOne({ projectId: id, $or: [{ clientId: me }, { freelancerId: me }] }, { _id: 1 }).lean();
  const who = await people([p.ownerId, ...proposals.map((x) => x.freelancerId)]);
  const { title, description, skills, deliverables, pricing, budgetMin, budgetMax, deadline, status } = p;
  return {
    id, title, description, skills, deliverables, pricing, budgetMin, budgetMax, deadline, status, mine, owner: who(p.ownerId), jobId: job?._id ?? null,
    proposals: proposals.map((x) => ({ id: x._id, freelancer: who(x.freelancerId), note: x.note, amounts: x.amounts, days: x.days, status: x.status })),
  };
}

/** Joins the project's queue inside a transaction, so proposals, hiring and closing can't overlap. */
const takeTurn = (filter: { _id: string; ownerId?: string }) => Project.findOneAndUpdate(filter, { $inc: { turn: 1 } }, after).lean();

export const closeProject = (me: string, id: string) => together(async () => {
  changed(await Project.findOneAndUpdate({ _id: id, ownerId: me, status: "open" }, { status: "closed", $inc: { turn: 1 } }).lean());
  const waiting = await Proposal.find({ projectId: id, status: "submitted" }).lean();
  await Proposal.updateMany({ projectId: id, status: "submitted" }, { status: "declined" });
  for (const w of waiting) await notify(w.freelancerId, "A project you sent a proposal for was closed.", `/app/projects/${id}`);
});

export const sendProposal = (me: string, projectId: string, input: ProposalInput) => together(async () => {
  const p = await takeTurn({ _id: projectId });
  if (!p) throw new NotFound("project");
  if (p.ownerId === me) throw new UserError("This is your own project.");
  if (p.status !== "open") throw new UserError("This project is no longer taking proposals.");
  if (input.amounts.length !== (p.pricing === "fixed" ? p.deliverables.length : 1)) throw new UserError("Give a price for every deliverable.");
  const existing = await Proposal.findOne({ projectId, freelancerId: me }).lean();
  if (existing && existing.status !== "submitted" && existing.status !== "withdrawn") throw new UserError("The client has already answered your proposal.");
  if (existing) await Proposal.updateOne({ _id: existing._id }, { ...input, status: "submitted" });
  else await Proposal.create([{ projectId, freelancerId: me, ...input }]);
  await notify(p.ownerId, `New proposal for "${p.title}".`, `/app/projects/${projectId}`);
});

export async function withdrawProposal(me: string, id: string) {
  changed(await Proposal.findOneAndUpdate({ _id: id, freelancerId: me, status: "submitted" }, { status: "withdrawn" }).lean());
}

/** Accepting one proposal fills the project, declines the others and opens the job. */
export const acceptProposal = (me: string, id: string) => together(async () => {
  const chosen = await Proposal.findById(id).lean();
  const p = chosen && (await takeTurn({ _id: chosen.projectId, ownerId: me }));
  if (!p) throw new NotFound("proposal");
  if (p.status !== "open") throw new UserError("You've already filled or closed this project.");
  const hired = changed(await Proposal.findOneAndUpdate({ _id: id, status: "submitted" }, { status: "accepted" }, after).lean(), "This proposal was withdrawn.");
  await Project.updateOne({ _id: p._id }, { status: "filled" });
  const others = await Proposal.find({ projectId: p._id, status: "submitted" }).lean();
  await Proposal.updateMany({ projectId: p._id, status: "submitted" }, { status: "declined" });
  const fixed = p.pricing === "fixed";
  const [job] = await Job.create([{
    projectId: p._id, title: p.title, deadline: p.deadline, clientId: me, freelancerId: hired.freelancerId, pricing: p.pricing,
    hourlyRate: fixed ? null : hired.amounts[0]!, time: [],
    milestones: fixed ? p.deliverables.map((title, i) => ({ title, amount: hired.amounts[i]! })) : [],
  }]);
  await notify(hired.freelancerId, `Your proposal for "${p.title}" was accepted.`, `/app/work/${job!._id}`);
  for (const o of others) await notify(o.freelancerId, `"${p.title}" went to someone else.`, `/app/projects/${p._id}`);
  return { id: job!._id };
});

export async function declineProposal(me: string, id: string) {
  const row = await Proposal.findById(id).lean();
  const p = row && (await Project.findOne({ _id: row.projectId, ownerId: me }).lean());
  if (!p) throw new NotFound("proposal");
  changed(await Proposal.findOneAndUpdate({ _id: id, status: "submitted" }, { status: "declined" }).lean());
  await notify(row.freelancerId, `Your proposal for "${p.title}" was declined.`, `/app/projects/${p._id}`);
}

/* ---------- Jobs ---------- */

const mineOnly = (me: string) => ({ $or: [{ clientId: me }, { freelancerId: me }] });

export async function listJobs(me: string) {
  const rows = await Job.find(mineOnly(me), { title: 1, status: 1, clientId: 1, freelancerId: 1 }).sort({ createdAt: -1 }).limit(200).lean();
  const who = await people(rows.flatMap((j) => [j.clientId, j.freelancerId]));
  return rows.map((j) => ({
    id: j._id, title: j.title, status: j.status, hiring: j.clientId === me, other: who(j.clientId === me ? j.freelancerId : j.clientId).name,
  }));
}

export async function getJob(me: string, id: string) {
  const j = await Job.findOne({ _id: id, ...mineOnly(me) }).lean();
  if (!j) throw new NotFound("job");
  const who = await people([j.clientId, j.freelancerId]);
  return {
    id, title: j.title, deadline: j.deadline, status: j.status, pricing: j.pricing, hourlyRate: j.hourlyRate ?? 0,
    hiring: j.clientId === me, client: who(j.clientId), freelancer: who(j.freelancerId),
    milestones: j.milestones.map(({ _id, title, amount, status, note, url, feedback }) => ({ id: _id, title, amount, status, note, url, feedback })),
    time: j.time.map(({ _id, day, minutes, note, status }) => ({ id: _id, day, minutes, note, status })).sort((a, b) => b.day.localeCompare(a.day)),
  };
}

type Role = "clientId" | "freelancerId";
/** Finds the person's own active job, by its id or by something inside it. */
async function activeJob(me: string, role: Role, filter: Record<string, string>, what: string) {
  const job = await Job.findOne({ ...filter, [role]: me }).lean();
  if (!job) throw new NotFound(what);
  if (job.status !== "active") throw new UserError("This job is finished.");
  return { ...job, href: `/app/work/${job._id}` };
}

export async function submitWork(me: string, id: string, input: SubmitWorkInput) {
  const job = await activeJob(me, "freelancerId", { "milestones._id": id }, "deliverable");
  changed(await Job.findOneAndUpdate(
    { _id: job._id, status: "active", milestones: { $elemMatch: { _id: id, status: { $in: ["pending", "submitted", "changes"] } } } },
    { $set: { "milestones.$.status": "submitted", "milestones.$.note": input.note, "milestones.$.url": input.url } }).lean());
  await notify(job.clientId, `"${job.milestones.find((m) => m._id === id)!.title}" is ready for your review.`, job.href);
}

export const reviewWork = (me: string, id: string, approve: boolean, feedback = "") => together(async () => {
  const job = await activeJob(me, "clientId", { "milestones._id": id }, "deliverable");
  if (!approve && !feedback) throw new UserError("Say what needs to change.");
  changed(await Job.findOneAndUpdate(
    { _id: job._id, status: "active", milestones: { $elemMatch: { _id: id, status: "submitted" } } },
    { $set: { "milestones.$.status": approve ? "approved" : "changes", "milestones.$.feedback": feedback } }).lean());
  const m = job.milestones.find((x) => x._id === id)!;
  if (!approve) { await notify(job.freelancerId, `Changes were asked for on "${m.title}".`, job.href); return; }
  await addCharge({ kind: "milestone", sourceId: id, payerId: me, payeeId: job.freelancerId, label: `"${m.title}"`, href: job.href, amount: m.amount });
});

export async function logTime(me: string, id: string, input: TimeInput) {
  const job = await activeJob(me, "freelancerId", { _id: id }, "job");
  if (job.pricing !== "hourly") throw new UserError("This job has a fixed price, so there is no time to log.");
  if (input.day > today()) throw new UserError("You can't log time for a future day.");
  changed(await Job.findOneAndUpdate({ _id: id, status: "active" }, { $push: { time: input } }, { runValidators: true }).lean());
  await notify(job.clientId, `New hours to review on "${job.title}".`, job.href);
}

export const reviewTime = (me: string, id: string, approve: boolean) => together(async () => {
  const job = await activeJob(me, "clientId", { "time._id": id }, "time entry");
  changed(await Job.findOneAndUpdate({ _id: job._id, status: "active", time: { $elemMatch: { _id: id, status: "submitted" } } },
    { $set: { "time.$.status": approve ? "approved" : "rejected" } }).lean());
  if (!approve) { await notify(job.freelancerId, `Hours on "${job.title}" were rejected.`, job.href); return; }
  const { minutes } = job.time.find((t) => t._id === id)!;
  await addCharge({
    kind: "time", sourceId: id, payerId: me, payeeId: job.freelancerId, label: `hours on "${job.title}"`, href: job.href,
    amount: Math.round((job.hourlyRate! * minutes) / 60),
  });
});

/** The client closes the job once nothing is left to deliver or review. */
export async function finishJob(me: string, id: string) {
  const job = await activeJob(me, "clientId", { _id: id }, "job");
  changed(await Job.findOneAndUpdate({
    _id: id, status: "active", "time.status": { $ne: "submitted" }, milestones: { $not: { $elemMatch: { status: { $ne: "approved" } } } },
  }, { status: "completed" }).lean(), "Review everything that is still open before finishing the job.");
  await notify(job.freelancerId, `"${job.title}" is finished.`, job.href);
}
