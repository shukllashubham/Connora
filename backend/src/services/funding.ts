import { changed, NotFound, notify, PAGE_SIZE, people, slice, UserError } from "../core.ts";
import type { FundingInput, ListQuery } from "../inputs.ts";
import { Funding, Interest, Profile, type Doc } from "../models.ts";

/** Only investors an admin has approved may read funding requests. */
const isInvestor = async (me: string) => Boolean(await Profile.exists({ _id: me, investorStatus: "approved" }));

export async function postFunding(me: string, input: FundingInput) {
  const [row] = await Funding.create([{ founderId: me, ...input }]);
  return { id: row!._id };
}

export async function closeFunding(me: string, id: string) {
  changed(await Funding.findOneAndUpdate({ _id: id, founderId: me, open: true }, { open: false }).lean());
}

const short = (f: Doc<typeof Funding>) => ({ id: f._id, company: f.company, oneLiner: f.oneLiner, sector: f.sector, stage: f.stage, amount: f.amount, open: f.open });

export async function listFunding(me: string, { page }: ListQuery) {
  const [p, mine] = await Promise.all([Profile.findById(me).lean(), Funding.find({ founderId: me }).sort({ createdAt: -1 }).lean()]);
  const base = { investorStatus: p?.investorStatus ?? "none", investorNote: p?.investorNote ?? "", mine: mine.map(short) };
  if (p?.investorStatus !== "approved") return { ...base, open: [], more: false };
  const { rows, more } = slice(await Funding.find({ open: true }).sort({ createdAt: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE + 1).lean());
  const answers = await Interest.find({ investorId: me, fundingId: { $in: rows.map((f) => f._id) } }).lean();
  return { ...base, more, open: rows.map((f) => ({ ...short(f), interest: answers.find((a) => a.fundingId === f._id)?.status ?? null })) };
}

export async function getFunding(me: string, id: string) {
  const f = await Funding.findById(id).lean();
  if (!f) throw new NotFound("funding request");
  const mine = f.founderId === me;
  // Investors never see who else is interested.
  const interests = await Interest.find({ fundingId: id, ...(mine ? {} : { investorId: me }) }).sort({ createdAt: 1 }).lean();
  if (!mine && (!(await isInvestor(me)) || (!f.open && !interests.length))) throw new NotFound("funding request");
  const who = await people([f.founderId, ...interests.map((i) => i.investorId)]);
  return {
    ...short(f), mine, founder: who(f.founderId), product: f.product, traction: f.traction, useOfFunds: f.useOfFunds,
    productUrl: f.productUrl, deckUrl: f.deckUrl,
    interests: interests.map((i) => ({ id: i._id, investor: who(i.investorId), note: i.note, status: i.status })),
  };
}

export async function showInterest(me: string, id: string, note: string) {
  const f = await getFunding(me, id);
  if (f.mine) throw new UserError("This is your own funding request.");
  if (!f.open) throw new UserError("This funding request is closed.");
  try {
    await Interest.create([{ fundingId: id, investorId: me, note }]);
  } catch (e) {
    if ((e as { code?: number }).code === 11000) throw new UserError("You've already told this founder you're interested.");
    throw e;
  }
  await notify(f.founder.id, `An investor is interested in ${f.company}.`, `/app/funding/${id}`);
}

export async function answerInterest(me: string, id: string, accept: boolean) {
  const row = await Interest.findById(id).lean();
  const f = row && (await Funding.findOne({ _id: row.fundingId, founderId: me }).lean());
  if (!f) throw new NotFound("investor");
  changed(await Interest.findOneAndUpdate({ _id: id, status: "sent" }, { status: accept ? "accepted" : "declined" }).lean());
  await notify(row.investorId, accept ? `${f.company} would like to talk. You can message them now.` : `${f.company} passed on your interest.`, `/app/funding/${f._id}`);
}
