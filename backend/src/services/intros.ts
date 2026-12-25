import { randomUUID } from "node:crypto";
import { rupees, share, showTime } from "@connora/shared";
import { after, changed, contains, NotFound, notify, PAGE_SIZE, people, requireAdmin, slice, UserError } from "../core.ts";
import { together } from "../db.ts";
import type { ConnectionInput, DealInput, IntroRequestInput, ListQuery, ScheduleInput, WantedInput } from "../inputs.ts";
import { Connection, Intro, Profile, Wanted, type Doc } from "../models.ts";
import { addCharge } from "./charges.ts";

type IntroDoc = Doc<typeof Intro>;
type IntroStatus = IntroDoc["status"];
const LIVE: IntroStatus[] = ["offered", "requested", "accepted", "scheduled", "held", "disputed"];
const href = (id: string) => `/app/introductions/${id}`;

/* ---------- Connections ---------- */

export async function addConnection(me: string, input: ConnectionInput) {
  const [row] = await Connection.create([{ introducerId: me, ...input }]);
  return { id: row!._id };
}

export async function setConnectionActive(me: string, id: string, active: boolean) {
  changed(await Connection.findOneAndUpdate({ _id: id, introducerId: me }, { active }).lean());
}

/** What everyone may see about a connection. The person's name is deliberately not here. */
export const connectionView = (c: Doc<typeof Connection>) => ({
  id: c._id, personTitle: c.personTitle, company: c.company, industry: c.industry, size: c.size, region: c.region,
  relationship: c.relationship, meetingFee: c.meetingFee, dealBps: c.dealBps,
});

export async function browseConnections(me: string, { q, page }: ListQuery) {
  const found = await Connection.find({
    active: true, introducerId: { $ne: me },
    ...(q ? { $or: ["personTitle", "company", "industry", "region"].map((f) => ({ [f]: contains(q) })) } : {}),
  }).sort({ createdAt: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE + 1).lean();
  const { rows, more } = slice(found);
  const who = await people(rows.map((c) => c.introducerId));
  return { more, rows: rows.map((c) => ({ ...connectionView(c), introducer: who(c.introducerId) })) };
}

export async function myConnections(me: string) {
  const rows = await Connection.find({ introducerId: me }).sort({ createdAt: -1 }).lean();
  return rows.map((c) => ({ ...connectionView(c), personName: c.personName, active: c.active }));
}

export async function getConnection(me: string, id: string) {
  const c = await Connection.findOne({ _id: id, active: true, introducerId: { $ne: me } }).lean();
  if (!c) throw new NotFound("connection");
  return { ...connectionView(c), introducer: (await people([c.introducerId]))(c.introducerId) };
}

/* ---------- Wanted posts ---------- */

export async function postWanted(me: string, input: WantedInput) {
  const [row] = await Wanted.create([{ ownerId: me, ...input }]);
  return { id: row!._id };
}

export async function closeWanted(me: string, id: string) {
  changed(await Wanted.findOneAndUpdate({ _id: id, ownerId: me }, { open: false }).lean());
}

export async function listWanted(me: string, { page }: ListQuery) {
  const { rows, more } = slice(await Wanted.find({ open: true }).sort({ createdAt: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE + 1).lean());
  const who = await people(rows.map((w) => w.ownerId));
  return { more, rows: rows.map((w) => ({
    id: w._id, target: w.target, industry: w.industry, reason: w.reason, maxFee: w.maxFee, mine: w.ownerId === me, owner: who(w.ownerId),
  })) };
}

/* ---------- Introductions ---------- */

/** One open introduction per person and connection. Taking a turn makes this safe under double clicks. */
async function claim(connectionId: string, requesterId: string) {
  const c = await Connection.findOneAndUpdate({ _id: connectionId, active: true }, { $inc: { turn: 1 } }, after).lean();
  if (!c) throw new NotFound("connection");
  if (await Intro.exists({ connectionId, requesterId, status: { $in: LIVE } })) throw new UserError("There is already an open introduction to this person.");
  const { personTitle, company, meetingFee, dealBps, introducerId } = c;
  return { connectionId, requesterId, introducerId, personTitle, company, meetingFee, dealBps, deals: [] };
}

export const requestIntro = (me: string, connectionId: string, input: IntroRequestInput) => together(async () => {
  const terms = await claim(connectionId, me);
  if (terms.introducerId === me) throw new UserError("This is your own connection.");
  const [row] = await Intro.create([{ ...terms, pitch: input.pitch, status: "requested" as const }]);
  await notify(terms.introducerId, `Someone wants to meet your ${terms.personTitle} at ${terms.company}.`, href(row!._id));
  return { id: row!._id };
});

/** An introducer answers a "who I want to meet" post with one of their connections. */
export const offerIntro = (me: string, wantedId: string, connectionId: string) => together(async () => {
  const w = await Wanted.findOne({ _id: wantedId, open: true }).lean();
  if (!w) throw new NotFound("post");
  if (w.ownerId === me) throw new UserError("This is your own post.");
  const terms = await claim(connectionId, w.ownerId);
  if (terms.introducerId !== me) throw new NotFound("connection");
  const [row] = await Intro.create([{ ...terms, wantedId, pitch: w.reason, status: "offered" as const }]);
  await notify(w.ownerId, `You were offered an introduction to the ${terms.personTitle} at ${terms.company}.`, href(row!._id));
  return { id: row!._id };
});

type Move = { from: IntroStatus[]; to: IntroStatus; by: "requesterId" | "introducerId"; set?: Partial<IntroDoc> };

/** Every step goes through here: only the right side, and only from the right status, can take it. */
async function move(me: string, id: string, { from, to, by, set }: Move): Promise<IntroDoc> {
  if (!(await Intro.exists({ _id: id, [by]: me }))) throw new NotFound("introduction");
  return changed(await Intro.findOneAndUpdate({ _id: id, status: { $in: from } }, { ...set, status: to, updatedAt: new Date() }, after).lean());
}

export async function acceptOffer(me: string, id: string) {
  const row = await move(me, id, { from: ["offered"], to: "accepted", by: "requesterId" });
  await notify(row.introducerId, "Your offer was accepted. Ask your contact and set a time.", href(id));
}

export async function acceptRequest(me: string, id: string) {
  const row = await move(me, id, { from: ["requested"], to: "accepted", by: "introducerId" });
  await notify(row.requesterId, "Your introducer said yes and is asking their contact.", href(id));
}

export async function declineIntro(me: string, id: string) {
  const row = await Intro.findById(id).lean();
  if (row?.status === "offered") {
    const r = await move(me, id, { from: ["offered"], to: "declined", by: "requesterId" });
    await notify(r.introducerId, "Your offer was declined.", href(id));
    return;
  }
  const r = await move(me, id, { from: ["requested", "accepted"], to: "declined", by: "introducerId" });
  await notify(r.requesterId, "This introduction won't go ahead.", href(id));
}

/** Either side can call it off until the meeting has happened. Nothing is owed. */
export async function cancelIntro(me: string, id: string) {
  const row = await Intro.findById(id).lean();
  const mine = row?.requesterId === me;
  const r = await move(me, id, {
    from: mine ? ["requested", "accepted", "scheduled"] : ["offered", "scheduled"], to: "cancelled", by: mine ? "requesterId" : "introducerId",
  });
  await notify(mine ? r.introducerId : r.requesterId, "An introduction was cancelled.", href(id));
}

/** Setting the time also records that the contact agreed, which is when their name is revealed. */
export async function scheduleIntro(me: string, id: string, input: ScheduleInput, now = new Date()) {
  if (input.meetingAt <= now) throw new UserError("Pick a time in the future.");
  const row = await move(me, id, { from: ["accepted", "scheduled"], to: "scheduled", by: "introducerId", set: { ...input, consentAt: now } });
  await notify(row.requesterId, `Your meeting is set for ${showTime(input.meetingAt)}.`, href(id));
}

export async function markHeld(me: string, id: string, now = new Date()) {
  const current = await Intro.findOne({ _id: id, introducerId: me }).lean();
  if (!current) throw new NotFound("introduction");
  if (current.meetingAt && current.meetingAt > now) throw new UserError("The meeting hasn't started yet.");
  const row = await move(me, id, { from: ["scheduled"], to: "held", by: "introducerId" });
  await notify(row.requesterId, "Did your meeting happen? Confirm it, or tell us what went wrong.", href(id));
}

/** The commission is earned here: when the requester agrees that the meeting happened. */
const earn = (row: IntroDoc) => addCharge({
  kind: "meeting", sourceId: row._id, payerId: row.requesterId, payeeId: row.introducerId,
  label: `the introduction to ${row.company}`, href: href(row._id), amount: row.meetingFee,
});

export const confirmHeld = (me: string, id: string) => together(async () => {
  await earn(await move(me, id, { from: ["held"], to: "confirmed", by: "requesterId" }));
});

export async function disputeIntro(me: string, id: string, problem: string) {
  const row = await move(me, id, { from: ["held"], to: "disputed", by: "requesterId", set: { problem } });
  await notify(row.introducerId, "A problem was reported with your introduction. Connora will review it.", href(id));
}

export async function resolveDispute(me: string, id: string, happened: boolean) {
  await requireAdmin(me);
  await together(async () => {
    const row = changed(await Intro.findOneAndUpdate({ _id: id, status: "disputed" },
      { status: happened ? "confirmed" : "cancelled", updatedAt: new Date() }, after).lean());
    if (happened) await earn(row);
    const text = happened
      ? "Connora reviewed the introduction and confirmed that the meeting happened."
      : "Connora reviewed the introduction and cancelled it. Nothing is owed.";
    await notify(row.requesterId, text, href(id));
    await notify(row.introducerId, text, href(id));
  });
}

export const reportDeal = (me: string, id: string, input: DealInput) => together(async () => {
  const row = await Intro.findOne({ _id: id, requesterId: me }).lean();
  if (!row) throw new NotFound("introduction");
  if (row.status !== "confirmed") throw new UserError("Confirm the meeting before reporting a deal.");
  const deal = { _id: randomUUID(), ...input };
  await Intro.updateOne({ _id: id }, { $push: { deals: deal } }, { runValidators: true });
  await addCharge({
    kind: "deal", sourceId: deal._id, payerId: me, payeeId: row.introducerId, label: `the ${rupees(input.value)} deal with ${row.company}`,
    href: href(id), amount: share(input.value, row.dealBps),
  });
});

export async function myIntros(me: string) {
  const rows = await Intro.find({ $or: [{ requesterId: me }, { introducerId: me }] }).sort({ updatedAt: -1 }).limit(200).lean();
  const who = await people(rows.flatMap((i) => [i.requesterId, i.introducerId]));
  return rows.map((i) => ({
    id: i._id, personTitle: i.personTitle, company: i.company, status: i.status, introducing: i.introducerId === me,
    other: who(i.introducerId === me ? i.requesterId : i.introducerId).name,
  }));
}

export async function getIntro(me: string, id: string) {
  const i = await Intro.findById(id).lean();
  const role = i?.introducerId === me ? "introducer" : i?.requesterId === me ? "requester" : "admin";
  if (!i || (role === "admin" && !(await Profile.exists({ _id: me, isAdmin: true })))) throw new NotFound("introduction");
  const [c, who] = await Promise.all([Connection.findById(i.connectionId).lean(), people([i.requesterId, i.introducerId])]);
  return {
    id, role: role as "introducer" | "requester" | "admin", status: i.status, personTitle: i.personTitle, company: i.company,
    personName: role === "introducer" || i.consentAt ? c!.personName : null,
    industry: c!.industry, size: c!.size, region: c!.region, relationship: c!.relationship,
    pitch: i.pitch, meetingFee: i.meetingFee, dealBps: i.dealBps, meetingAt: i.meetingAt ?? null, meetingUrl: i.meetingUrl ?? null, problem: i.problem,
    requester: who(i.requesterId), introducer: who(i.introducerId),
    deals: i.deals.map((d) => ({ id: d._id, value: d.value, note: d.note })).reverse(),
  };
}
