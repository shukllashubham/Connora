import { today } from "@connora/shared";
import { after, changed, NotFound, people, UserError } from "../core.ts";
import { together } from "../db.ts";
import type { AccountInput, PlanInput } from "../inputs.ts";
import { Account, Connection, Lead, Plan, type Doc } from "../models.ts";
import { connectionView } from "./intros.ts";
import { savedResearch } from "./research.ts";

export const LEADS_PER_DAY = 10;
type Icp = Record<"industries" | "sizes" | "regions" | "titles", string[]>;
type Candidate = { industry: string; size: string; region: string; title: string };
/** Scores a person or company against the ideal customer, 0 to 100, over only the parts the plan fills in. */
export function scoreFit(icp: Icp, c: Candidate) {
  const parts = [
    { weight: 35, set: icp.industries, hit: icp.industries.includes(c.industry), why: c.industry },
    { weight: 30, set: icp.titles, hit: icp.titles.some((t) => titleMatches(t, c.title)), why: c.title },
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

/** Whole words only, so "CTO" doesn't match "Director". */
function titleMatches(wantedTitle: string, title: string) {
  const words = (s: string) => ` ${s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
  return words(title).includes(words(wantedTitle));
}

export async function savePlan(me: string, input: PlanInput) {
  await Plan.updateOne({ _id: me }, input, { upsert: true, setDefaultsOnInsert: true });
}

export async function getPlan(me: string) {
  const p = await Plan.findById(me).lean();
  if (!p) return null;
  const { offer, problem, proof, channels, industries, sizes, regions, titles } = p;
  return { offer, problem, proof, channels, industries, sizes, regions, titles };
}

const accountView = ({ _id, ownerId: _o, createdAt: _c, ...rest }: Doc<typeof Account>) => ({ id: _id, ...rest });

/** Accounts ranked by how well they fit the plan. */
export async function listAccounts(me: string) {
  const [icp, rows] = await Promise.all([Plan.findById(me).lean(), Account.find({ ownerId: me }).lean()]);
  return rows.map((a) => ({
    id: a._id, company: a.company, website: a.website, industry: a.industry, size: a.size, region: a.region,
    fit: icp ? scoreFit(icp, { ...a, title: a.contactTitle }).score : null,
  })).sort((a, b) => (b.fit ?? 0) - (a.fit ?? 0) || a.company.localeCompare(b.company));
}

export async function getAccount(me: string, id: string) {
  const a = await Account.findOne({ _id: id, ownerId: me }).lean();
  if (!a) throw new NotFound("account");
  return { ...accountView(a), research: await savedResearch(a.company, a.website) };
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
  changed(await Account.findOneAndUpdate({ _id: id, ownerId: me }, input).lean());
}

export const deleteAccount = (me: string, id: string) => together(async () => {
  await Account.deleteOne({ _id: id, ownerId: me });
  await Lead.deleteMany({ ownerId: me, sourceId: id });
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
  const found = [
    ...reachable.map((c) => ({ kind: "connection" as const, sourceId: c._id, ...scoreFit(icp, { ...c, title: c.personTitle }) })),
    ...accounts.map((a) => ({ kind: "account" as const, sourceId: a._id, ...scoreFit(icp, { ...a, title: a.contactTitle }) })),
  ].filter((l) => l.score > 0).sort((a, b) => b.score - a.score).slice(0, room);
  if (found.length) await Lead.insertMany(found.map((l) => ({ ownerId: me, day, ...l })));
});

type LeadView = Pick<Doc<typeof Lead>, "score" | "reasons" | "status"> & {
  id: string;
  connection: (ReturnType<typeof connectionView> & { introducer: string }) | null;
  account: { id: string; company: string; contactName: string } | null;
};

export async function listLeads(me: string, view: "today" | "working", active = true) {
  if (view === "today" && active) await fillToday(me);
  const rows = await Lead.find({ ownerId: me, ...(view === "today" ? { day: today(), status: "new" as const } : { status: { $in: ["working", "won"] as const } }) })
    .sort({ score: -1, day: -1 }).limit(200).lean();
  const ids = rows.map((l) => l.sourceId);
  const [connections, accounts] = await Promise.all([Connection.find({ _id: { $in: ids } }).lean(), Account.find({ _id: { $in: ids }, ownerId: me }).lean()]);
  const who = await people(connections.map((c) => c.introducerId));
  return rows.flatMap((l): LeadView[] => {
    const base = { id: l._id, score: l.score, reasons: l.reasons, status: l.status };
    const c = connections.find((x) => x._id === l.sourceId);
    if (c) return [{ ...base, connection: { ...connectionView(c), introducer: who(c.introducerId).name }, account: null }];
    const a = accounts.find((x) => x._id === l.sourceId);
    return a ? [{ ...base, connection: null, account: { id: a._id, company: a.company, contactName: a.contactName } }] : [];
  });
}
