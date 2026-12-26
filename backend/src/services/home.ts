import { rupees } from "@connora/shared";
import { Charge, Funding, Interest, Intro, Job, Notification, Project, Proposal } from "../models.ts";

/** Everything waiting on this person, across the whole product. */
export async function waitingOn(me: string, now = new Date()) {
  const [intros, projects, jobs, charges, rounds] = await Promise.all([
    Intro.find({ $or: [{ requesterId: me }, { introducerId: me }], status: { $in: ["offered", "requested", "accepted", "scheduled", "held"] } }).lean(),
    Project.find({ ownerId: me, status: "open" }).lean(),
    Job.find({ $or: [{ clientId: me }, { freelancerId: me }], status: "active" }).lean(),
    Charge.find({ $or: [{ payerId: me, status: "due" }, { payeeId: me, status: "sent" }] }).lean(),
    Funding.find({ founderId: me }).lean(),
  ]);
  const [proposals, interests] = await Promise.all([
    Proposal.find({ projectId: { $in: projects.map((p) => p._id) }, status: "submitted" }, { projectId: 1 }).lean(),
    Interest.find({ fundingId: { $in: rounds.map((f) => f._id) }, status: "sent" }, { fundingId: 1 }).lean(),
  ]);
  const items: { text: string; href: string }[] = [];
  for (const i of intros) {
    const mine = i.introducerId === me;
    const who = `${i.personTitle} at ${i.company}`;
    const text =
      mine && i.status === "requested" ? `Answer a request to meet your ${who}`
      : mine && i.status === "accepted" ? `Ask your ${who} and set a meeting time`
      : mine && i.status === "scheduled" && i.meetingAt! <= now ? `Say whether the meeting with your ${who} happened`
      : !mine && i.status === "offered" ? `Answer an offer to meet the ${who}`
      : !mine && i.status === "held" ? `Confirm your meeting with the ${who}`
      : null;
    if (text) items.push({ text, href: `/app/introductions/${i._id}` });
  }
  for (const p of projects) {
    const n = proposals.filter((x) => x.projectId === p._id).length;
    if (n) items.push({ text: `Review ${n} ${n === 1 ? "proposal" : "proposals"} for "${p.title}"`, href: `/app/projects/${p._id}` });
  }
  for (const j of jobs) {
    const href = `/app/work/${j._id}`;
    if (j.clientId === me) {
      const n = j.milestones.filter((m) => m.status === "submitted").length + j.time.filter((t) => t.status === "submitted").length;
      if (n) items.push({ text: `Review ${n} ${n === 1 ? "item" : "items"} on "${j.title}"`, href });
    } else {
      const changes = j.milestones.filter((m) => m.status === "changes").length;
      const next = j.milestones.filter((m) => m.status === "pending").length;
      if (changes) items.push({ text: `Make the changes asked for on "${j.title}"`, href });
      else if (next) items.push({ text: `Deliver ${next} more on "${j.title}"`, href });
    }
  }
  for (const c of charges) {
    items.push({ text: c.payerId === me ? `Pay ${rupees(c.amount)} for ${c.label}` : `Confirm that ${rupees(c.amount)} arrived for ${c.label}`, href: "/app/money" });
  }
  for (const f of rounds) {
    const n = interests.filter((x) => x.fundingId === f._id).length;
    if (n) items.push({ text: `Answer ${n} interested ${n === 1 ? "investor" : "investors"} in ${f.company}`, href: `/app/funding/${f._id}` });
  }
  return items;
}

export async function listNotifications(me: string) {
  const rows = await Notification.find({ userId: me }).sort({ createdAt: -1 }).limit(100).lean();
  return rows.map((n) => ({ id: n._id, text: n.text, href: n.href, read: Boolean(n.readAt), createdAt: n.createdAt }));
}

export async function readNotifications(me: string) {
  await Notification.updateMany({ userId: me, readAt: null }, { readAt: new Date() });
}
