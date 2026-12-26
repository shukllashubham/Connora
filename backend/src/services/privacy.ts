import mongoose from "mongoose";
import { requireAdmin, UserError } from "../core.ts";
import { together } from "../db.ts";
import { Account, Charge, Connection, Funding, Interest, Intro, Job, Lead, Like, Message, Notification, Plan, PricingRequest, Profile, Project, Proposal, TrialRequest, Wanted } from "../models.ts";
import { forgetRequests } from "./requests.ts";

/** For people who write in to ask for a copy of their data, or to have it deleted. Only admins can use these. */
const auth = (name: string) => mongoose.connection.collection<{ _id: string } & Record<string, unknown>>(name);

async function find(email: string) {
  const user = await auth("user").findOne({ email });
  if (!user && !(await TrialRequest.exists({ email })) && !(await PricingRequest.exists({ _id: email }))) throw new UserError("Nobody uses that email on Connora.");
  return user;
}

export async function exportPerson(me: string, email: string) {
  await requireAdmin(me);
  const user = await find(email);
  const id = user?._id;
  const [requests, pricingRequest] = await Promise.all([TrialRequest.find({ email }).lean(), PricingRequest.findById(email).lean()]);
  if (!id) return { email, requests, pricingRequest };
  const [profile, plan, accounts, leads, likes, projects, proposals, jobs, connections, wanted, intros, funding, interests, messages, notifications, charges, logins, sessions] = await Promise.all([
    Profile.findById(id).lean(), Plan.findById(id).lean(), Account.find({ ownerId: id }).lean(), Lead.find({ ownerId: id }).lean(), Like.find({ ownerId: id }).lean(),
    Project.find({ ownerId: id }).lean(), Proposal.find({ freelancerId: id }).lean(), Job.find({ $or: [{ clientId: id }, { freelancerId: id }] }).lean(),
    Connection.find({ introducerId: id }).lean(), Wanted.find({ ownerId: id }).lean(), Intro.find({ $or: [{ requesterId: id }, { introducerId: id }] }).lean(),
    Funding.find({ founderId: id }).lean(), Interest.find({ investorId: id }).lean(), Message.find({ senderId: id }).lean(), Notification.find({ userId: id }).lean(),
    Charge.find({ $or: [{ payerId: id }, { payeeId: id }] }).lean(),
    // Never the password or a session's key, which would let the reader log in.
    auth("account").find({ userId: id }, { projection: { providerId: 1, accountId: 1, scope: 1, createdAt: 1 } }).toArray(),
    auth("session").find({ userId: id }, { projection: { ipAddress: 1, userAgent: 1, createdAt: 1, expiresAt: 1 } }).toArray(),
  ]);
  return { email, requests, pricingRequest, user, profile, plan, accounts, leads, likes, projects, proposals, jobs, connections, wanted, intros, funding, interests, messages, notifications, charges, logins, sessions };
}

/**
 * Deletes a person and everything that is only theirs. Agreed work, introductions, messages and money owed stay for the
 * other side, shown as "Former member". Work that is still open has to be settled first.
 */
export async function deletePerson(me: string, email: string) {
  await requireAdmin(me);
  const id = (await find(email))?._id;
  if (id === me) throw new UserError("You can't delete your own admin account here.");
  if (id) await together(async (session) => {
    const open = (await Job.exists({ $or: [{ clientId: id }, { freelancerId: id }], status: "active" }))
      ?? (await Intro.exists({ $or: [{ requesterId: id }, { introducerId: id }], status: { $in: ["accepted", "scheduled", "held", "disputed"] } }))
      ?? (await Charge.exists({ $or: [{ payerId: id }, { payeeId: id }], status: { $ne: "settled" } }));
    if (open) throw new UserError("They still have active work, an introduction under way or money owed. Settle that first.");

    // Whatever hadn't been agreed yet goes, so nobody is left waiting for an answer.
    await Intro.deleteMany({ $or: [{ requesterId: id }, { introducerId: id }], status: { $in: ["offered", "requested"] } });
    const [projects, funding, connections] = [
      await Job.distinct("projectId", { clientId: id }), await Funding.distinct("_id", { founderId: id }), await Intro.distinct("connectionId", { introducerId: id }),
    ];
    const gone = await Project.distinct("_id", { ownerId: id, _id: { $nin: projects } });
    await Proposal.deleteMany({ $or: [{ projectId: { $in: gone } }, { freelancerId: id, status: { $ne: "accepted" } }] });
    await Project.deleteMany({ _id: { $in: gone } });
    // A finished introduction still shows the other side whom they met, so only that contact is kept, switched off.
    await Connection.deleteMany({ introducerId: id, _id: { $nin: connections } });
    await Connection.updateMany({ introducerId: id }, { active: false });
    const talks = await Interest.distinct("_id", { $or: [{ investorId: id }, { fundingId: { $in: funding } }] });
    await Message.deleteMany({ kind: "interest", threadId: { $in: talks } });
    await Interest.deleteMany({ _id: { $in: talks } });
    await Funding.deleteMany({ founderId: id });
    for (const owned of [Account, Lead, Like, Wanted]) await (owned as typeof Account).deleteMany({ ownerId: id });
    await Notification.deleteMany({ userId: id });
    await Plan.deleteOne({ _id: id });
    await Profile.deleteOne({ _id: id });
    for (const name of ["session", "account"]) await auth(name).deleteMany({ userId: id }, { session });
    await auth("user").deleteOne({ _id: id }, { session });
  });
  await PricingRequest.deleteOne({ _id: email });
  await forgetRequests(email); // last, because deleted files can't be rolled back
  return {};
}
