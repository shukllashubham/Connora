import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import mongoose from "mongoose";
import { afterAll, beforeAll, expect, test } from "vitest";
import { TRIAL_DAYS } from "@connora/shared";
import { Intro, Profile } from "../src/models.ts";
import "./db.ts";

let server: Server, base: string;
beforeAll(async () => {
  Object.assign(process.env, { APP_URL: "http://localhost:3000", BETTER_AUTH_SECRET: "only-for-tests-0123456789abcdefghij", INTERNAL_KEY: "k", RESEND_API_KEY: "", RATE_LIMIT: "off" });
  const { app } = await import("../src/app.ts");
  await new Promise<void>((ok) => { server = app.listen(0, () => ok()); });
  base = `http://localhost:${(server.address() as AddressInfo).port}`;
});
afterAll(() => { server.close(); });

const call = (path: string, { cookie = "", method = "GET", body }: { cookie?: string; method?: string; body?: unknown } = {}) =>
  fetch(base + path, { method, headers: { "Content-Type": "application/json", cookie, origin: "http://localhost:3000" }, body: body ? JSON.stringify(body) : undefined });
const json = async (res: Promise<Response>): Promise<any> => (await res).json();

async function signUp(name: string, profile = true) {
  const res = await call("/api/auth/sign-up/email", { method: "POST", body: { name, email: `${name}@example.com`, password: "a long password" } });
  expect(res.status).toBe(200);
  const cookie = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  if (profile) expect((await call("/api/me", { cookie, method: "PUT", body: { role: "Account executive", headline: "Hi", goals: ["hire"] } })).status).toBe(200);
  return cookie;
}

test("signing up starts a 14-day trial, and saving the profile again doesn't extend it", async () => {
  const cookie = await signUp("trial");
  const { profile } = await json(call("/api/me", { cookie }));
  const user = await mongoose.connection.collection("user").findOne({ email: "trial@example.com" });
  expect(new Date(profile.trialEndsAt).getTime() - user!.createdAt.getTime()).toBe(TRIAL_DAYS * 86_400_000);
  await call("/api/me", { cookie, method: "PUT", body: { role: "Founder", headline: "New", goals: ["hire"], trialEndsAt: "2099-01-01", isAdmin: true, investorStatus: "approved" } });
  const again = (await json(call("/api/me", { cookie }))).profile;
  expect(again).toMatchObject({ headline: "New", trialEndsAt: profile.trialEndsAt, isAdmin: false, investorStatus: "none" });
});

test("nothing works signed out, or before the profile is finished", async () => {
  expect((await call("/api/projects")).status).toBe(401);
  const cookie = await signUp("halfway", false);
  expect((await call("/api/projects", { cookie })).status).toBe(400);
  expect((await call("/api/admin", { cookie: await signUp("curious") })).status).toBe(404);
});

test("a contact's name stays out of every answer until they agree", async () => {
  const [introducer, founder] = [await signUp("introducer"), await signUp("founder")];
  const { id } = await json(call("/api/connections", { cookie: introducer, method: "POST", body: {
    personName: "Kavya Secret", personTitle: "CTO", company: "Acme", industry: "Healthcare", size: "51-200", region: "South India",
    relationship: "We worked together for years", meetingFee: "5000", dealBps: "0",
  } }));
  await call("/api/plan", { cookie: founder, method: "PUT", body: { offer: "Scheduling software", problem: "Long waiting times", industries: ["Healthcare"] } });
  const intro = await json(call(`/api/connections/${id}/request`, { cookie: founder, method: "POST", body: { pitch: "We cut waiting times in clinics by a third." } }));
  const paths = ["/api/connections", `/api/connections/${id}`, "/api/leads", "/api/intros", `/api/intros/${intro.id}`, "/api/home", "/api/notifications"];
  for (const path of paths) {
    const text = await (await call(path, { cookie: founder })).text();
    expect(text, path).not.toContain("Secret");
  }
  expect(await (await call("/api/leads", { cookie: founder })).text()).toContain("Acme");
  await Intro.updateOne({ _id: intro.id }, { consentAt: new Date() });
  expect((await json(call(`/api/intros/${intro.id}`, { cookie: founder }))).personName).toBe("Kavya Secret");
});

test("an email can only have one account, even when signing up twice at once", async () => {
  const body = { name: "Twin", email: "twin@example.com", password: "a long password" };
  await Promise.all([1, 2, 3].map(() => call("/api/auth/sign-up/email", { method: "POST", body })));
  expect(await mongoose.connection.collection("user").countDocuments({ email: body.email })).toBe(1);
});

test("bad requests get a clear answer, not a crash", async () => {
  const cookie = await signUp("clumsy");
  const project = await call("/api/projects", { cookie, method: "POST", body: { title: { $ne: "" } } });
  expect(project.status).toBe(400);
  const broken = await fetch(`${base}/api/projects`, { method: "POST", headers: { cookie, "Content-Type": "application/json" }, body: "{" });
  expect(broken.status).toBe(400);
  expect((await call("/api/projects?q[$ne]=x&page=-4&q=a&q=b", { cookie })).status).toBe(200);
  expect((await call("/api/wanted/x/offer", { cookie, method: "POST", body: { connectionId: { $ne: null } } })).status).toBe(400);
  expect(await Profile.countDocuments({ name: "clumsy" })).toBe(1);
});

test("once a trial ends unpaid, new activity stops until an admin records a payment", async () => {
  const [me, boss] = [await signUp("lapsed"), await signUp("boss")];
  const post = (path: string, body?: unknown, cookie = me) => call(path, { cookie, method: "POST", body });
  const account = { company: "Acme" };
  const { profile } = await json(call("/api/me", { cookie: me }));
  expect((await post("/api/accounts", account)).status).toBe(200);
  await Profile.updateOne({ _id: profile._id }, { trialEndsAt: new Date(Date.now() - 1000) });

  for (const path of ["accounts", "accounts/import", "projects", "proposals/x/accept", "connections/x/request",
    "wanted", "intros/x/accept-offer", "funding", "funding/x/interest", "me/investor"]) {
    expect((await post(`/api/${path}`, {})).status, path).toBe(402);
  }
  expect((await post("/api/interests/x/answer", { approve: true })).status).toBe(402);
  // Freelancing and introducing people stay free.
  for (const path of ["projects/x/proposals", "connections", "wanted/x/offer", "intros/x/accept"]) {
    expect((await post(`/api/${path}`, {})).status, path).not.toBe(402);
  }
  expect((await post("/api/connections/x/active", { active: true })).status).not.toBe(402);
  // Saying no, agreed work and reading still get through to the usual checks.
  expect((await post("/api/interests/x/answer", { approve: false })).status).not.toBe(402);
  expect((await post("/api/intros/x/decline")).status).not.toBe(402);
  expect((await post("/api/milestones/x/submit", { note: "Done" })).status).not.toBe(402);
  expect(await json(call("/api/accounts", { cookie: me }))).toHaveLength(1);
  await call("/api/plan", { cookie: me, method: "PUT", body: { offer: "Scheduling software", problem: "Long waiting times", regions: ["South India"] } });
  expect((await call("/api/leads", { cookie: me })).status).toBe(200);

  const pay = { email: "Lapsed@example.com" };
  expect((await post("/api/admin/payments", pay)).status).toBe(404);
  await Profile.updateOne({ email: "boss@example.com" }, { isAdmin: true });
  const first = await json(post("/api/admin/payments", pay, boss));
  expect(new Date(first.paidUntil).getTime()).toBeGreaterThan(Date.now() + 27 * 86_400_000);
  expect((await post("/api/accounts", account)).status).toBe(200);
  const second = await json(post("/api/admin/payments", pay, boss));
  expect(new Date(second.paidUntil).getTime()).toBeGreaterThan(new Date(first.paidUntil).getTime() + 27 * 86_400_000);
});
