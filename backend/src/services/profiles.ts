import { nextPaidUntil, trialEnd } from "@connora/shared";
import { after, changed, notify, requireAdmin, UserError } from "../core.ts";
import type { InvestorInput, ProfileInput } from "../inputs.ts";
import { Charge, Intro, Job, PricingRequest, Profile, Project, TrialRequest } from "../models.ts";

type Account = { id: string; name: string; email: string; createdAt: Date };

/** The free trial starts when the account is created, not when the profile is finished. */
export async function saveProfile(user: Account, input: ProfileInput) {
  await Profile.updateOne({ _id: user.id }, {
    $set: input, $setOnInsert: { name: user.name, email: user.email, trialEndsAt: trialEnd(user.createdAt) },
  }, { upsert: true, runValidators: true, setDefaultsOnInsert: true });
}

export async function applyAsInvestor(me: string, input: InvestorInput) {
  changed(await Profile.findOneAndUpdate({ _id: me, investorStatus: { $ne: "approved" } },
    { investorStatus: "pending", investorNote: input.investorNote }).lean(), "You're already approved as an investor.");
}

export async function reviewInvestor(me: string, userId: string, approve: boolean) {
  await requireAdmin(me);
  changed(await Profile.findOneAndUpdate({ _id: userId, investorStatus: "pending" },
    { investorStatus: approve ? "approved" : "rejected" }, after).lean());
  await notify(userId, approve
    ? "You're approved as an investor. You can now read funding requests."
    : "Your investor application wasn't approved. You can update it and apply again.", "/app/funding");
}

/** Until a payment provider is connected, an admin records each month someone has paid for. */
export async function recordPayment(me: string, email: string) {
  await requireAdmin(me);
  const p = await Profile.findOne({ email }).lean();
  if (!p) throw new UserError("Nobody with that email has finished their profile.");
  const paidUntil = nextPaidUntil(p);
  // Guarded by the old date, so two clicks at once add one month, not two.
  changed(await Profile.findOneAndUpdate({ _id: p._id, paidUntil: p.paidUntil ?? null }, { paidUntil }, after).lean());
  await notify(p._id, "Your payment was recorded. Thank you!", "/app");
  return { name: p.name, paidUntil };
}

/** What any member can see about another. Email and investor details are left out. */
export async function publicProfile(id: string) {
  const p = await Profile.findById(id).lean();
  if (!p) return null;
  const [jobs, intros] = await Promise.all([
    Job.countDocuments({ freelancerId: id, status: "completed" }), Intro.countDocuments({ introducerId: id, status: "confirmed" }),
  ]);
  const { name, role, headline, bio, location, company, website, linkedin, skills, hourlyRate } = p;
  return { id, name, role, headline, bio, location, company, website, linkedin, skills, hourlyRate, jobs, intros };
}

export async function adminOverview(me: string) {
  await requireAdmin(me);
  const [investors, disputes, members, projects, meetings, fees, requests, pricing] = await Promise.all([
    Profile.find({ investorStatus: "pending" }).lean(), Intro.find({ status: "disputed" }).lean(),
    Profile.countDocuments(), Project.countDocuments(), Intro.countDocuments({ status: "confirmed" }),
    Charge.aggregate<{ total: number }>([{ $group: { _id: null, total: { $sum: "$platformFee" } } }]),
    TrialRequest.find().sort({ askedAt: -1 }).limit(500).lean(), PricingRequest.find().sort({ askedAt: -1 }).limit(500).lean(),
  ]);
  const names = await Profile.find({ _id: { $in: disputes.flatMap((d) => [d.requesterId, d.introducerId]) } }, { name: 1 }).lean();
  const name = (id: string) => names.find((n) => n._id === id)?.name ?? "Former member";
  return {
    members, projects, meetings, fees: fees[0]?.total ?? 0,
    requests: requests.map((r) => ({ id: r._id, email: r.email, side: r.side, kind: r.kind, askedAt: r.askedAt })),
    pricing: pricing.map((r) => ({ email: r._id, name: r.name, note: r.note, askedAt: r.askedAt })),
    investors: investors.map((p) => ({ id: p._id, name: p.name, email: p.email, headline: p.headline, linkedin: p.linkedin, note: p.investorNote })),
    disputes: disputes.map((d) => ({
      id: d._id, personTitle: d.personTitle, company: d.company, meetingFee: d.meetingFee, problem: d.problem,
      introducer: name(d.introducerId), requester: name(d.requesterId),
    })),
  };
}

