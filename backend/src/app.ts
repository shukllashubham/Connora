import { timingSafeEqual } from "node:crypto";
import { fromNodeHeaders, toNodeHandler } from "better-auth/node";
import express, { type NextFunction, type Request, type RequestHandler, type Response } from "express";
import type { z } from "zod";
import { isActive } from "@connora/shared";
import { createAuth, indexAuth, type Auth } from "./auth.ts";
import { NotFound, UserError } from "./core.ts";
import { readAccounts } from "./csv.ts";
import { isAdminEmail } from "./config.ts";
import { connect } from "./db.ts";
import * as inputs from "./inputs.ts";
import { Chore, Notification, Profile } from "./models.ts";
import * as charges from "./services/charges.ts";
import * as funding from "./services/funding.ts";
import * as home from "./services/home.ts";
import * as intros from "./services/intros.ts";
import * as leads from "./services/leads.ts";
import * as messages from "./services/messages.ts";
import * as pricing from "./services/pricing.ts";
import * as privacy from "./services/privacy.ts";
import * as profiles from "./services/profiles.ts";
import * as projects from "./services/projects.ts";
import { importRequests } from "./services/requests.ts";
import * as research from "./services/research.ts";

let auth: Auth | undefined;
async function getAuth() {
  await connect();
  if (!auth) { await indexAuth(); auth = createAuth(); await bringRequests(); await pricing.tellOwner(); }
  return auth;
}

/**
 * Copies the requests collected before the app opened, on the live site only. Someone may ask while the
 * site is being switched over, so it looks again now and then for two days. If it fails, the site works on and the next server tries again.
 */
async function bringRequests() {
  if (process.env.VERCEL_ENV !== "production" || !process.env.BLOB_READ_WRITE_TOKEN) return;
  try {
    const [last, now] = [await Chore.findById("import-requests").lean(), Date.now()];
    if (last && (now - last.lastAt.getTime() < 3_600_000 || now - last.firstAt.getTime() > 2 * 86_400_000)) return;
    console.info(`Brought across ${await importRequests()} requests from before the app opened.`);
    await Chore.updateOne({ _id: "import-requests" }, { lastAt: new Date() }, { upsert: true, setDefaultsOnInsert: true });
  } catch (e) { console.error("Couldn't bring across earlier requests:", e); }
}

/** Only our own frontend may say who the visitor is, because sign-in limits are counted per address. */
function fromFrontend(req: Request) {
  const [given, key] = [Buffer.from(req.get("x-internal-key") ?? ""), Buffer.from(process.env.INTERNAL_KEY ?? "")];
  return key.length > 0 && given.length === key.length && timingSafeEqual(given, key);
}

class SignedOut extends UserError {
  override status = 401;
  constructor() { super("Log in to continue."); }
}

class Paused extends UserError {
  override status = 402;
  constructor() { super("This is paused on your account because your free access has ended. Request pricing to use it again."); }
}

export function read<T extends z.ZodType>(schema: T, value: unknown): z.output<T> {
  const parsed = schema.safeParse(value ?? {});
  if (!parsed.success) throw new UserError(parsed.error.issues[0]!.message);
  return parsed.data;
}

type Work = (me: string, req: Request<{ id: string }>) => unknown;
/** A route for signed-in people. Whatever the work returns becomes the JSON answer. */
const route = (work: Work): RequestHandler<{ id: string }> => async (req, res) => { res.json((await work(res.locals.user.id, req)) ?? {}); };

export const app = express();
app.disable("x-powered-by");
app.use((req, _res, next) => { if (!fromFrontend(req)) delete req.headers["x-client-ip"]; next(); });

app.get("/health", async (_req, res) => { await connect(); res.json({ ok: true }); });
// Must come before express.json(): the sign-in handler reads the raw body itself.
app.all("/api/auth/*splat", async (req, res) => { await toNodeHandler(await getAuth())(req, res); });
app.use(express.json({ limit: "1mb" }));
// Open to everyone, so it comes before the check that someone is signed in.
app.post("/api/pricing-requests", async (req, res) => { await getAuth(); res.json(await pricing.requestPricing(read(inputs.pricingInput, req.body))); });

const api = express.Router();
api.use(async (req, res, next) => {
  const session = await (await getAuth()).api.getSession({ headers: fromNodeHeaders(req.headers) });
  if (!session) throw new SignedOut();
  res.locals.user = session.user;
  next();
});

/* You */
api.get("/me", async (_req, res) => {
  const { id, name, email } = res.locals.user;
  if (isAdminEmail(res.locals.user)) await Profile.updateOne({ _id: id, isAdmin: false }, { isAdmin: true });
  const [profile, unread] = await Promise.all([Profile.findById(id).then((p) => p?.toObject() ?? null), Notification.countDocuments({ userId: id, readAt: null })]);
  res.json({ id, name, email, unread, profile } satisfies Me);
});
api.put("/me", async (req, res) => { await profiles.saveProfile(res.locals.user, read(inputs.profileInput, req.body)); res.json({}); });

// Everything below needs a finished profile.
api.use(async (_req, res, next) => {
  const profile = await Profile.findById(res.locals.user.id, { trialEndsAt: 1, paidUntil: 1, isAdmin: 1 }).lean();
  if (!profile) throw new UserError("Finish your profile first.");
  res.locals.active = isActive(profile);
  next();
});

/**
 * Goes on every paid route that starts something new. Once a trial ends unpaid these stop, while reading, saying no,
 * finishing agreed work, messages and money all carry on. What freelancers and introducers do is free, so it
 * never carries this. The rule follows the action, not the goals in a profile, because people can edit those.
 */
const starts: RequestHandler<any> = (_req, res, next) => { if (!res.locals.active) throw new Paused(); next(); };
/** For an answer that can also be no: only a yes starts something. */
const yesStarts: RequestHandler<any> = (req, res, next) => req.body?.approve === true ? starts(req, res, next) : next();

api.get("/home", route((me) => home.waitingOn(me)));
api.get("/notifications", route((me) => home.listNotifications(me)));
api.post("/notifications/read", route((me) => home.readNotifications(me)));
api.post("/me/investor", starts, route((me, req) => profiles.applyAsInvestor(me, read(inputs.investorInput, req.body))));
api.get("/people/:id", route(async (_me, req) => { const p = await profiles.publicProfile(req.params.id); if (!p) throw new NotFound("person"); return p; }));

/* Projects and jobs */
api.get("/projects", route((me, req) => projects.listProjects(me, read(inputs.listQuery, req.query))));
api.post("/projects", starts, route((me, req) => projects.createProject(me, read(inputs.projectInput, req.body))));
api.get("/projects/:id", route((me, req) => projects.getProject(me, req.params.id)));
api.post("/projects/:id/close", route((me, req) => projects.closeProject(me, req.params.id)));
api.post("/projects/:id/proposals", route((me, req) => projects.sendProposal(me, req.params.id, read(inputs.proposalInput, req.body))));
api.get("/proposals", route((me) => projects.myProposals(me)));
api.post("/proposals/:id/accept", starts, route((me, req) => projects.acceptProposal(me, req.params.id)));
api.post("/proposals/:id/decline", route((me, req) => projects.declineProposal(me, req.params.id)));
api.post("/proposals/:id/withdraw", route((me, req) => projects.withdrawProposal(me, req.params.id)));
api.get("/jobs", route((me) => projects.listJobs(me)));
api.get("/jobs/:id", route((me, req) => projects.getJob(me, req.params.id)));
api.post("/jobs/:id/time", route((me, req) => projects.logTime(me, req.params.id, read(inputs.timeInput, req.body))));
api.post("/jobs/:id/finish", route((me, req) => projects.finishJob(me, req.params.id)));
api.post("/milestones/:id/submit", route((me, req) => projects.submitWork(me, req.params.id, read(inputs.submitWorkInput, req.body))));
api.post("/milestones/:id/review", route((me, req) =>
  projects.reviewWork(me, req.params.id, read(inputs.yesNo, req.body).approve, read(inputs.feedbackInput, req.body).feedback)));
api.post("/time/:id/review", route((me, req) => projects.reviewTime(me, req.params.id, read(inputs.yesNo, req.body).approve)));

/* Introductions */
api.get("/connections", route((me, req) => intros.browseConnections(me, read(inputs.listQuery, req.query))));
api.post("/connections", route((me, req) => intros.addConnection(me, read(inputs.connectionInput, req.body))));
api.get("/connections/mine", route((me) => intros.myConnections(me)));
api.get("/connections/:id", route((me, req) => intros.getConnection(me, req.params.id)));
api.post("/connections/:id/active", route((me, req) => intros.setConnectionActive(me, req.params.id, read(inputs.activeInput, req.body).active)));
api.post("/connections/:id/request", starts, route((me, req) => intros.requestIntro(me, req.params.id, read(inputs.introRequestInput, req.body))));
api.get("/wanted", route((me, req) => intros.listWanted(me, read(inputs.listQuery, req.query))));
api.post("/wanted", starts, route((me, req) => intros.postWanted(me, read(inputs.wantedInput, req.body))));
api.post("/wanted/:id/close", route((me, req) => intros.closeWanted(me, req.params.id)));
api.post("/wanted/:id/offer", route((me, req) => intros.offerIntro(me, req.params.id, read(inputs.offerInput, req.body).connectionId)));
api.get("/intros", route((me) => intros.myIntros(me)));
api.get("/intros/:id", route((me, req) => intros.getIntro(me, req.params.id)));
api.post("/intros/:id/accept-offer", starts, route((me, req) => intros.acceptOffer(me, req.params.id)));
api.post("/intros/:id/accept", route((me, req) => intros.acceptRequest(me, req.params.id)));
api.post("/intros/:id/decline", route((me, req) => intros.declineIntro(me, req.params.id)));
api.post("/intros/:id/cancel", route((me, req) => intros.cancelIntro(me, req.params.id)));
api.post("/intros/:id/schedule", route((me, req) => intros.scheduleIntro(me, req.params.id, read(inputs.scheduleInput, req.body))));
api.post("/intros/:id/held", route((me, req) => intros.markHeld(me, req.params.id)));
api.post("/intros/:id/confirm", route((me, req) => intros.confirmHeld(me, req.params.id)));
api.post("/intros/:id/dispute", route((me, req) => intros.disputeIntro(me, req.params.id, read(inputs.problemInput, req.body).problem)));
api.post("/intros/:id/deals", route((me, req) => intros.reportDeal(me, req.params.id, read(inputs.dealInput, req.body))));

/* Leads */
api.get("/plan", route(async (me) => ({ plan: await leads.getPlan(me) })));
api.put("/plan", route((me, req) => leads.savePlan(me, read(inputs.planInput, req.body))));
api.post("/plan/suggestions", route((me, req) => leads.takeSuggestions(me, read(inputs.suggestionInput, req.body).keys)));
api.post("/prospects/:id/like", route((me, req) => leads.setLike(me, req.params.id, read(inputs.likeInput, req.body).liked)));
api.post("/accounts/:id/linkedin", route((me, req) => leads.setLinkedinStatus(me, req.params.id, read(inputs.linkedinInput, req.body).status)));
api.get("/leads", route((me, req) => leads.listLeads(me, req.query.view === "working" ? "working" : "today", req.res!.locals.active)));
api.post("/leads/:id/status", route((me, req) => leads.setLeadStatus(me, req.params.id, read(inputs.leadInput, req.body).status)));
api.get("/accounts", route((me) => leads.listAccounts(me)));
api.post("/accounts", starts, route((me, req) => leads.addAccounts(me, [read(inputs.accountInput, req.body)])));
api.post("/accounts/import", starts, route((me, req) => leads.addAccounts(me, readAccounts(read(inputs.csvInput, req.body).csv))));
api.get("/accounts/:id", route((me, req) => leads.getAccount(me, req.params.id)));
api.post("/accounts/:id/research", starts, route((me, req) => research.researchAccount(me, req.params.id)));
api.put("/accounts/:id", route((me, req) => leads.updateAccount(me, req.params.id, read(inputs.accountInput, req.body))));
api.delete("/accounts/:id", route((me, req) => leads.deleteAccount(me, req.params.id)));

/* Funding */
api.get("/funding", route((me, req) => funding.listFunding(me, read(inputs.listQuery, req.query))));
api.post("/funding", starts, route((me, req) => funding.postFunding(me, read(inputs.fundingInput, req.body))));
api.get("/funding/:id", route((me, req) => funding.getFunding(me, req.params.id)));
api.post("/funding/:id/close", route((me, req) => funding.closeFunding(me, req.params.id)));
api.post("/funding/:id/interest", starts, route((me, req) => funding.showInterest(me, req.params.id, read(inputs.noteInput, req.body).note)));
api.post("/interests/:id/answer", yesStarts, route((me, req) => funding.answerInterest(me, req.params.id, read(inputs.yesNo, req.body).approve)));

/* Money and messages */
api.get("/charges", route((me) => charges.listCharges(me)));
api.post("/charges/:id/sent", route((me, req) => charges.markSent(me, req.params.id)));
api.post("/charges/:id/received", route((me, req) => charges.markReceived(me, req.params.id)));
api.post("/charges/:id/missing", route((me, req) => charges.markMissing(me, req.params.id)));
for (const kind of inputs.threadKind.options) {
  api.get(`/threads/${kind}/:id`, route((me, req) => messages.readThread(me, kind, req.params.id)));
  api.post(`/threads/${kind}/:id`, route((me, req) => messages.sendMessage(me, kind, req.params.id, read(inputs.messageInput, req.body).body)));
}

/* Admin: each service checks that the person is one */
api.get("/admin", route((me) => profiles.adminOverview(me)));
api.post("/admin/investors/:id", route((me, req) => profiles.reviewInvestor(me, req.params.id, read(inputs.yesNo, req.body).approve)));
api.post("/admin/payments", route((me, req) => profiles.recordPayment(me, read(inputs.paymentInput, req.body).email)));
api.post("/admin/people/export", route((me, req) => privacy.exportPerson(me, read(inputs.personInput, req.body).email)));
api.post("/admin/people/delete", route((me, req) => privacy.deletePerson(me, read(inputs.deleteInput, req.body).email)));
api.post("/admin/disputes/:id", route((me, req) => intros.resolveDispute(me, req.params.id, read(inputs.yesNo, req.body).approve)));

app.use("/api", api);
app.use(() => { throw new NotFound(); });

app.use((e: Error & { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
  if (e instanceof UserError) return void res.status(e.status).json({ error: e.message });
  // Broken or oversized JSON is the sender's problem and carries its own 4xx status.
  if (e.status && e.status < 500) return void res.status(e.status).json({ error: "We couldn't read that request." });
  console.error(e);
  res.status(500).json({ error: "Something went wrong on our side. Try again in a moment." });
});

export type Me = { id: string; name: string; email: string; unread: number; profile: import("./models.ts").Doc<typeof Profile> | null };
