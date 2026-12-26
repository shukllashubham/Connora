import { today } from "@connora/shared";
import { after, changed, contains, NotFound, people, STALE, UserError } from "../core.ts";
import { together } from "../db.ts";
import type { AccountInput, PlanInput } from "../inputs.ts";
import { Account, Connection, Lead, Like, Plan, Profile, type Doc } from "../models.ts";
import { applySuggestions, inCommon, mentions, openingNote, suggestIcp, taste, type Icp, type Liked, type Traits } from "./insights.ts";
import { connectionView } from "./intros.ts";
import { plain, savedResearch, shortName } from "./research.ts";

export const LEADS_PER_DAY = 10;
/** Scores a person or company against the ideal customer, 0 to 100, over only the parts the plan fills in. */
export function scoreFit(icp: Icp, c: Traits) {
  const parts = [
    { weight: 35, set: icp.industries, hit: icp.industries.includes(c.industry), why: c.industry },
    { weight: 30, set: icp.titles, hit: icp.titles.some((t) => mentions(c.title, t)), why: c.title },
    { weight: 20, set: icp.sizes, hit: icp.sizes.includes(c.size), why: `${c.size} people` },
    { weight: 15, set: icp.regions, hit: icp.regions.includes(c.region), why: c.region },
  ].filter((p) => p.set.length > 0);
  const total = parts.reduce((n, p) => n + p.weight, 0);
  const hits = parts.filter((p) => p.hit);
  return {
    score: total ? Math.round((hits.reduce((n, p) => n + p.weight, 0) / total) * 100) : 0,
    reasons: hits.map((p) => p.why),
  };
}

/** Likes alone bring up a lead only when they point to it this strongly, so weak guesses don't use up the day's ten. */
const ENOUGH_LIKES = 7;
/** The plan sets the score, and likes and passes move it. Something that fits neither scores 0. */
function rank(icp: Icp, likes: Liked[], c: Traits) {
  const [fit, learned] = [scoreFit(icp, c), taste(likes, c)];
  const score = fit.score > 0 ? Math.min(100, Math.max(1, fit.score + learned.points)) : learned.points >= ENOUGH_LIKES ? learned.points : 0;
  return { score, reasons: [...fit.reasons.filter((r) => !learned.reasons.some((l) => l.startsWith(`${r} (`))), ...learned.reasons] };
}
const accountTraits = (a: Doc<typeof Account>): Traits => ({ industry: a.industry, size: a.size, region: a.region, title: a.contactTitle });
const connectionTraits = (c: Doc<typeof Connection>): Traits => ({ industry: c.industry, size: c.size, region: c.region, title: c.personTitle });
/** The newest choices say most about what someone wants now. */
const likesOf = (me: string) => Like.find({ ownerId: me }).sort({ createdAt: -1 }).limit(300).lean();

export async function savePlan(me: string, input: PlanInput) {
  await Plan.updateOne({ _id: me }, input, { upsert: true, setDefaultsOnInsert: true });
}

export async function getPlan(me: string) {
  const [p, likes] = await Promise.all([Plan.findById(me).lean(), likesOf(me)]);
  if (!p) return null;
  const { offer, problem, proof, channels, industries, sizes, regions, titles } = p;
  return { offer, problem, proof, channels, industries, sizes, regions, titles, likes: likes.length, suggestions: suggestIcp(p, likes) };
}

/** Takes the suggested changes someone ticked. They are worked out again here, so only real suggestions count. */
export const takeSuggestions = (me: string, keys: string[]) => together(async () => {
  const p = changed(await Plan.findOneAndUpdate({ _id: me }, { $inc: { turn: 1 } }, after).lean());
  const chosen = suggestIcp(p, await likesOf(me)).filter((s) => keys.includes(s.key));
  if (chosen.length !== new Set(keys).size) throw new UserError(STALE);
  await Plan.updateOne({ _id: me }, applySuggestions(p, chosen));
});

/** Likes or passes on an account of yours, or someone an introducer can reach. A pass also clears it from today's list. */
export const setLike = (me: string, sourceId: string, liked: boolean) => together(async () => {
  // One after the other: a transaction can't run two queries at once.
  const a = await Account.findOne({ _id: sourceId, ownerId: me }).lean();
  const c = a ? null : await Connection.findOne({ _id: sourceId, active: true, introducerId: { $ne: me } }).lean();
  if (!a && !c) throw new NotFound("lead");
  await Like.updateOne({ ownerId: me, sourceId }, { liked, ...(a ? accountTraits(a) : connectionTraits(c!)), createdAt: new Date() }, { upsert: true, setDefaultsOnInsert: true });
  if (!liked) await Lead.updateOne({ ownerId: me, sourceId, status: "new" }, { status: "dismissed" });
});

const accountView = ({ _id, ownerId: _o, createdAt: _c, ...rest }: Doc<typeof Account>) => ({ id: _id, ...rest });

/** Accounts ranked by how well they fit the plan. */
export async function listAccounts(me: string) {
  const [icp, rows, likes] = await Promise.all([Plan.findById(me).lean(), Account.find({ ownerId: me }).lean(), likesOf(me)]);
  return rows.map((a) => ({
    id: a._id, company: a.company, website: a.website, industry: a.industry, size: a.size, region: a.region,
    fit: icp ? rank(icp, likes, accountTraits(a)).score : null,
  })).sort((a, b) => (b.fit ?? 0) - (a.fit ?? 0) || a.company.localeCompare(b.company));
}

export async function getAccount(me: string, id: string) {
  // toObject fills in fields added since the record was saved, which lean() doesn't.
  const a = (await Account.findOne({ _id: id, ownerId: me }))?.toObject();
  if (!a) throw new NotFound("account");
  const [research, you, like, reachable] = await Promise.all([
    savedResearch(a.company, a.website), Profile.findById(me).then((p) => p!.toObject()), Like.findOne({ ownerId: me, sourceId: id }).lean(),
    Connection.find({ active: true, introducerId: { $ne: me }, company: contains(shortName(a.company)) }).limit(20).lean(),
  ]);
  const who = await people(reachable.map((c) => c.introducerId));
  return {
    ...accountView(a), research, liked: like?.liked ?? null,
    common: inCommon(you, a).points, note: openingNote(you, a, research?.news ?? []),
    // People on Connora who can introduce someone at this company. Their contact's name stays private.
    introducers: reachable.filter((c) => plain(shortName(c.company)) === plain(shortName(a.company))).slice(0, 5)
      .map((c) => ({ id: c._id, personTitle: c.personTitle, introducer: who(c.introducerId) })),
  };
}

/** What happened on LinkedIn, as the person tells us. LinkedIn doesn't let ordinary apps see or send requests. */
export async function setLinkedinStatus(me: string, id: string, linkedinStatus: Doc<typeof Account>["linkedinStatus"]) {
  changed(await Account.findOneAndUpdate({ _id: id, ownerId: me }, { linkedinStatus }).lean());
}

/** Keeps one person from filling the database. */
export const MAX_ACCOUNTS = 1000;

export async function addAccounts(me: string, rows: AccountInput[]) {
  const room = MAX_ACCOUNTS - (await Account.countDocuments({ ownerId: me }));
  if (rows.length > room) throw new UserError(`You can keep up to ${MAX_ACCOUNTS} accounts. You have room for ${Math.max(0, room)} more.`);
  await Account.insertMany(rows.map((r) => ({ ownerId: me, ...r })));
  return { added: rows.length };
}

export async function updateAccount(me: string, id: string, input: AccountInput) {
  const old = changed(await Account.findOneAndUpdate({ _id: id, ownerId: me }, input).lean());
  // A different person hasn't had a request yet.
  const moved = old.contactLinkedin ? old.contactLinkedin !== input.contactLinkedin : old.contactName !== input.contactName;
  if (moved && old.linkedinStatus !== "none") await setLinkedinStatus(me, id, "none");
}

export const deleteAccount = (me: string, id: string) => together(async () => {
  await Account.deleteOne({ _id: id, ownerId: me });
  await Lead.deleteMany({ ownerId: me, sourceId: id });
  await Like.deleteMany({ ownerId: me, sourceId: id });
});

export async function setLeadStatus(me: string, id: string, status: Doc<typeof Lead>["status"]) {
  changed(await Lead.findOneAndUpdate({ _id: id, ownerId: me }, { status }).lean());
}

/**
 * Tops today's list up to ten leads the person hasn't seen before, best fit first. Leads come from
 * people introducers on Connora can reach and from the person's own accounts. Runs when they open the page.
 */
export const fillToday = (me: string, day = today()) => together(async () => {
  // Taking a turn on the plan stops two tabs opened at once from both adding ten.
  const icp = await Plan.findOneAndUpdate({ _id: me }, { $inc: { turn: 1 } }, after).lean();
  if (!icp) return;
  const room = LEADS_PER_DAY - (await Lead.countDocuments({ ownerId: me, day }));
  if (room <= 0) return;
  const seen = await Lead.distinct("sourceId", { ownerId: me });
  const reachable = await Connection.find({ active: true, introducerId: { $ne: me }, _id: { $nin: seen } }).lean();
  const accounts = await Account.find({ ownerId: me, _id: { $nin: seen } }).lean();
  const likes = await likesOf(me);
  const passed = new Set(likes.filter((l) => !l.liked).map((l) => l.sourceId));
  const found = [
    ...reachable.map((c) => ({ kind: "connection" as const, sourceId: c._id, ...rank(icp, likes, connectionTraits(c)) })),
    ...accounts.map((a) => ({ kind: "account" as const, sourceId: a._id, ...rank(icp, likes, accountTraits(a)) })),
  ].filter((l) => l.score > 0 && !passed.has(l.sourceId)).sort((a, b) => b.score - a.score).slice(0, room);
  if (found.length) await Lead.insertMany(found.map((l) => ({ ownerId: me, day, ...l })));
});

type LeadView = Pick<Doc<typeof Lead>, "score" | "reasons" | "status"> & {
  id: string; sourceId: string; liked: boolean;
  connection: (ReturnType<typeof connectionView> & { introducer: string }) | null;
  account: { id: string; company: string; contactName: string } | null;
};

export async function listLeads(me: string, view: "today" | "working", active = true) {
  if (view === "today" && active) await fillToday(me);
  const rows = await Lead.find({ ownerId: me, ...(view === "today" ? { day: today(), status: "new" as const } : { status: { $in: ["working", "won"] as const } }) })
    .sort({ score: -1, day: -1 }).limit(200).lean();
  const ids = rows.map((l) => l.sourceId);
  const [connections, accounts, liked] = await Promise.all([Connection.find({ _id: { $in: ids } }).lean(), Account.find({ _id: { $in: ids }, ownerId: me }).lean(),
    Like.distinct("sourceId", { ownerId: me, liked: true })]);
  const who = await people(connections.map((c) => c.introducerId));
  return rows.flatMap((l): LeadView[] => {
    const base = { id: l._id, sourceId: l.sourceId, liked: liked.includes(l.sourceId), score: l.score, reasons: l.reasons, status: l.status };
    const c = connections.find((x) => x._id === l.sourceId);
    if (c) return [{ ...base, connection: { ...connectionView(c), introducer: who(c.introducerId).name }, account: null }];
    const a = accounts.find((x) => x._id === l.sourceId);
    return a ? [{ ...base, connection: null, account: { id: a._id, company: a.company, contactName: a.contactName } }] : [];
  });
}
