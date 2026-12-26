import { randomUUID } from "node:crypto";
import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

// An empty text is a value too: only a missing one fails "required".
Schema.Types.String.checkRequired((v: unknown) => typeof v === "string");

// All money is stored in paise (1 rupee = 100 paise) as whole numbers. Days are stored as "YYYY-MM-DD".
const id = { type: String, default: randomUUID, required: true } as const;
const text = { type: String, default: "", required: true } as const;
const must = { type: String, required: true } as const;
const link = { type: String, default: null } as const;
const list = { type: [String], default: [] as string[], required: true } as const;
const paise = { type: Number, required: true, min: 0, validate: Number.isSafeInteger } as const;
const one = <const T extends readonly string[]>(values: T, first?: T[number]) =>
  ({ type: String, enum: values, required: true, ...(first ? { default: first } : {}) }) as const;
const when = { type: Date, default: () => new Date(), required: true } as const;
// Bumped to make two transactions on the same record take turns.
const turn = { type: Number, default: 0, required: true } as const;
const options = { versionKey: false } as const;

function model<S extends Schema>(name: string, schema: S): Model<InferSchemaType<S>> {
  return (mongoose.models[name] as Model<InferSchemaType<S>>) ?? mongoose.model<InferSchemaType<S>>(name, schema);
}

/** _id is the user's id from sign-in. Name and email are copied here so lists don't need the auth tables. */
const profile = new Schema({
  _id: must, name: must, email: must, role: text, headline: must, bio: text, location: text, company: text,
  website: link, linkedin: link, skills: list, interests: list, hourlyRate: { type: Number, default: null }, goals: list,
  investorStatus: one(["none", "pending", "approved", "rejected"], "none"), investorNote: text,
  isAdmin: { type: Boolean, default: false, required: true }, trialEndsAt: { type: Date, required: true },
  paidUntil: { type: Date, default: null }, createdAt: when,
}, options);
profile.index({ investorStatus: 1 });
profile.index({ email: 1 });
export const Profile = model("Profile", profile);

const project = new Schema({
  _id: id, ownerId: must, title: must, description: must, skills: list, deliverables: list,
  pricing: one(["fixed", "hourly"]), budgetMin: paise, budgetMax: paise, deadline: must,
  status: one(["open", "filled", "closed"], "open"), turn, createdAt: when,
}, options);
project.index({ status: 1, createdAt: -1 });
project.index({ ownerId: 1, createdAt: -1 });
export const Project = model("Project", project);

const proposal = new Schema({
  _id: id, projectId: must, freelancerId: must, note: must,
  // Fixed price: one amount per project deliverable, in order. Hourly: a single rate.
  amounts: { type: [Number], required: true }, days: { type: Number, required: true },
  status: one(["submitted", "accepted", "declined", "withdrawn"], "submitted"), createdAt: when,
}, options);
proposal.index({ projectId: 1, freelancerId: 1 }, { unique: true });
proposal.index({ freelancerId: 1, createdAt: -1 });
export const Proposal = model("Proposal", proposal);

const milestone = new Schema({
  _id: id, title: must, amount: paise, status: one(["pending", "submitted", "changes", "approved"], "pending"),
  note: text, url: link, feedback: text,
});
const timeEntry = new Schema({
  _id: id, day: must, minutes: { type: Number, required: true, min: 1, max: 1440 }, note: must,
  status: one(["submitted", "approved", "rejected"], "submitted"), createdAt: when,
});
/** A hired project: its deliverables or its logged hours live inside it. */
const job = new Schema({
  _id: id, projectId: must, title: must, deadline: must, clientId: must, freelancerId: must,
  pricing: one(["fixed", "hourly"]), hourlyRate: { type: Number, default: null }, status: one(["active", "completed"], "active"),
  milestones: { type: [milestone], required: true }, time: { type: [timeEntry], required: true }, createdAt: when,
}, options);
job.index({ projectId: 1 }, { unique: true });
job.index({ clientId: 1, createdAt: -1 });
job.index({ freelancerId: 1, createdAt: -1 });
job.index({ "milestones._id": 1 });
job.index({ "time._id": 1 });
export const Job = model("Job", job);

/** Someone an introducer can open a door to. personName stays private until a meeting is set. */
const connection = new Schema({
  _id: id, introducerId: must, personName: must, personTitle: must, company: must, industry: must, size: must, region: must,
  relationship: must, meetingFee: paise, dealBps: { type: Number, default: 0, required: true }, // 250 = 2.5% of a closed deal
  active: { type: Boolean, default: true, required: true }, turn, createdAt: when,
}, options);
connection.index({ active: 1, createdAt: -1 });
connection.index({ introducerId: 1, createdAt: -1 });
export const Connection = model("Connection", connection);

/** "I want to meet..." posts that introducers can answer with one of their connections. */
const wanted = new Schema({
  _id: id, ownerId: must, target: must, industry: must, reason: must, maxFee: paise,
  open: { type: Boolean, default: true, required: true }, createdAt: when,
}, options);
wanted.index({ open: 1, createdAt: -1 });
export const Wanted = model("Wanted", wanted);

const deal = new Schema({ _id: id, value: paise, note: text, createdAt: when });
const intro = new Schema({
  _id: id, connectionId: must, wantedId: link, requesterId: must, introducerId: must,
  personTitle: must, company: must, pitch: must,
  // Terms are copied here so a live introduction keeps the price it started with.
  meetingFee: paise, dealBps: { type: Number, required: true },
  status: one(["offered", "requested", "accepted", "scheduled", "held", "confirmed", "disputed", "declined", "cancelled"]),
  meetingAt: { type: Date, default: null }, meetingUrl: link, consentAt: { type: Date, default: null }, problem: text,
  deals: { type: [deal], required: true }, createdAt: when, updatedAt: when,
}, options);
intro.index({ requesterId: 1, updatedAt: -1 });
intro.index({ introducerId: 1, updatedAt: -1 });
intro.index({ connectionId: 1, requesterId: 1 });
intro.index({ status: 1 });
export const Intro = model("Intro", intro);

/** Money owed. No payments are taken in the app yet. */
const charge = new Schema({
  _id: id, kind: one(["milestone", "time", "meeting", "deal"]), sourceId: must, payerId: must, payeeId: must,
  label: must, href: must, amount: paise, platformFee: paise, status: one(["due", "sent", "settled"], "due"), createdAt: when,
}, options);
charge.index({ kind: 1, sourceId: 1 }, { unique: true });
charge.index({ payerId: 1, createdAt: -1 });
charge.index({ payeeId: 1, createdAt: -1 });
export const Charge = model("Charge", charge);

/** _id is the owner's user id: one plan each. */
const plan = new Schema({
  _id: must, offer: must, problem: must, proof: text, channels: text, industries: list, sizes: list, regions: list, titles: list, turn,
}, options);
export const Plan = model("Plan", plan);

/** A company someone wants to win, with their private notes. */
const account = new Schema({
  _id: id, ownerId: must, company: must, website: link, industry: text, size: text, region: text,
  contactName: text, contactTitle: text, growth: text, mission: text, strategy: text,
  // Typed in by the owner. Nothing is collected from LinkedIn.
  contactLinkedin: link, contactLocation: text, contactAbout: text, linkedinStatus: one(["none", "sent", "connected"], "none"), createdAt: when,
}, options);
account.index({ ownerId: 1 });
export const Account = model("TargetAccount", account);

/** What public sources say about a company, shared by everyone who researches it. Deleted after 30 days to save space. */
const research = new Schema({
  _id: must,
  facts: { type: new Schema({
    name: text, about: text, founded: text, staff: { type: Number, default: null }, industries: list, based: text, leaders: list, parent: text, url: must,
  }, { _id: false }), default: null },
  news: { type: [new Schema({ title: must, url: must, source: text, day: must, signal: text }, { _id: false })], required: true },
  jobs: { type: new Schema({ total: { type: Number, required: true }, url: must, roles: list }, { _id: false }), default: null },
  missing: list, checkedAt: when, // missing: the sources that didn't answer last time
}, options);
research.index({ checkedAt: 1 }, { expireAfterSeconds: 30 * 86_400 });
export const Research = model("Research", research);

/** sourceId is a connection or one of the owner's accounts, depending on kind. */
const lead = new Schema({
  _id: id, ownerId: must, kind: one(["connection", "account"]), sourceId: must, day: must,
  score: { type: Number, required: true }, reasons: list, status: one(["new", "working", "won", "dismissed"], "new"),
}, options);
lead.index({ ownerId: 1, sourceId: 1 }, { unique: true });
lead.index({ ownerId: 1, day: 1 });
export const Lead = model("Lead", lead);

/** A like or a pass on a lead or account. What it was like is copied here, so learning needs no other lookups. */
const like = new Schema({
  _id: id, ownerId: must, sourceId: must, liked: { type: Boolean, required: true }, industry: text, size: text, region: text, title: text, createdAt: when,
}, options);
like.index({ ownerId: 1, sourceId: 1 }, { unique: true });
export const Like = model("Like", like);

const funding = new Schema({
  _id: id, founderId: must, company: must, oneLiner: must, sector: must, stage: must, amount: paise,
  product: must, traction: must, useOfFunds: must, productUrl: link, deckUrl: link,
  open: { type: Boolean, default: true, required: true }, createdAt: when,
}, options);
funding.index({ open: 1, createdAt: -1 });
funding.index({ founderId: 1, createdAt: -1 });
export const Funding = model("Funding", funding);

const interest = new Schema({
  _id: id, fundingId: must, investorId: must, note: must, status: one(["sent", "accepted", "declined"], "sent"), createdAt: when,
}, options);
interest.index({ fundingId: 1, investorId: 1 }, { unique: true });
export const Interest = model("Interest", interest);

const message = new Schema({
  _id: id, kind: one(["work", "intro", "interest"]), threadId: must, senderId: must, body: must, createdAt: when,
}, options);
message.index({ kind: 1, threadId: 1, createdAt: 1 });
export const Message = model("Message", message);

/** Someone who asked for a trial or early access before the app opened. _id is the file it was saved in. */
const trialRequest = new Schema({ _id: must, email: must, side: must, kind: one(["trial", "early access"]), askedAt: { type: Date, required: true } }, options);
trialRequest.index({ email: 1 });
export const TrialRequest = model("TrialRequest", trialRequest);

/** Someone who asked what Connora costs, one per email. toldAt is when the owner was emailed about it. */
const pricingRequest = new Schema({ _id: must, name: must, note: text, askedAt: { type: Date, required: true }, toldAt: { type: Date, default: null } }, options);
export const PricingRequest = model("PricingRequest", pricingRequest);

/** Remembers when a job that runs by itself last ran. */
const chore = new Schema({ _id: must, firstAt: when, lastAt: when }, options);
export const Chore = model("Chore", chore);

const notification = new Schema({
  _id: id, userId: must, text: must, href: must, readAt: { type: Date, default: null }, createdAt: when,
}, options);
notification.index({ userId: 1, createdAt: -1 });
notification.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 86_400 }); // MongoDB deletes old ones itself, to save space
export const Notification = model("Notification", notification);

export type Doc<M> = M extends Model<infer T> ? T : never;
