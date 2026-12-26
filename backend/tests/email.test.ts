import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import mongoose from "mongoose";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import "./db.ts";

const site = "http://localhost:3000";
const sent: { from: string; to: string; subject: string; text: string }[] = [];
const realFetch = globalThis.fetch;
let server: Server, base: string;
let member = {};

beforeAll(async () => {
  Object.assign(process.env, {
    APP_URL: site, BETTER_AUTH_SECRET: "only-for-tests-0123456789abcdefghij", INTERNAL_KEY: "k", RATE_LIMIT: "off",
    RESEND_API_KEY: "test", EMAIL_FROM: "Connora <hello@connora.io>", LINKEDIN_CLIENT_ID: "id", LINKEDIN_CLIENT_SECRET: "secret",
  });
  // Stands in for Resend and LinkedIn, so nothing leaves the tests.
  vi.stubGlobal("fetch", (input: string | URL, init: RequestInit) => {
    const url = String(input);
    if (url.startsWith("https://www.linkedin.com/oauth/v2/accessToken")) return Promise.resolve(Response.json({ access_token: "t", expires_in: 3600 }));
    if (url.startsWith("https://api.linkedin.com/v2/userinfo")) return Promise.resolve(Response.json(member));
    if (url !== "https://api.resend.com/emails") return realFetch(url, init);
    sent.push(JSON.parse(String(init.body)));
    return Promise.resolve(Response.json({ id: "1" }));
  });
  const { app } = await import("../src/app.ts");
  await new Promise<void>((ok) => { server = app.listen(0, () => ok()); });
  base = `http://localhost:${(server.address() as AddressInfo).port}`;
});
afterAll(() => { server.close(); vi.unstubAllGlobals(); });

const post = (path: string, body: object) =>
  realFetch(`${base}/api/auth/${path}`, { method: "POST", headers: { "Content-Type": "application/json", origin: site }, body: JSON.stringify(body) });
/** Opens the link in the newest email, as a browser would, but against the test server. */
const openLink = () => realFetch(sent.at(-1)!.text.match(/http\S+/)![0].replace(site, base), { redirect: "manual" });
const email = "mira@example.com";

test("a new person confirms their email before getting in, and can ask for the link again by logging in", async () => {
  await post("sign-up/email", { name: "Mira", email, password: "first password", callbackURL: "/app" });
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ from: "Connora <hello@connora.io>", to: email });
  expect((await post("sign-in/email", { email, password: "first password" })).status).toBe(403);
  expect(sent).toHaveLength(2);
  const opened = await openLink();
  expect(opened.headers.get("location")).toMatch(/\/app$|^\/$/);
  expect(opened.headers.getSetCookie().join()).toContain("session_token");
  expect((await post("sign-in/email", { email, password: "first password" })).status).toBe(200);
});

test("a forgotten password is replaced through the emailed link, which works once", async () => {
  expect((await post("request-password-reset", { email, redirectTo: "/reset" })).status).toBe(200);
  expect(sent.at(-1)!.subject).toBe("Reset your Connora password");
  const token = new URL((await openLink()).headers.get("location")!, site).searchParams.get("token");
  expect((await post("reset-password", { newPassword: "second password", token })).status).toBe(200);
  expect((await post("reset-password", { newPassword: "third password", token })).status).toBe(400);
  expect((await post("sign-in/email", { email, password: "first password" })).status).toBe(401);
  expect((await post("sign-in/email", { email, password: "second password" })).status).toBe(200);
  // Someone without an account gets the same answer, and no email is sent.
  const before = sent.length;
  expect((await post("request-password-reset", { email: "nobody@example.com", redirectTo: "/reset" })).status).toBe(200);
  expect(sent).toHaveLength(before);
});

test("signing up again with the same email always sends something, and a new password gets an unconfirmed person in", async () => {
  const again = { name: "Tara", email: "tara@example.com", password: "tara password", callbackURL: "/app" };
  await post("sign-up/email", again);
  const before = sent.length;
  expect((await post("sign-up/email", { ...again, password: "someone else's" })).status).toBe(200);
  expect(sent).toHaveLength(before + 1);
  expect(sent.at(-1)).toMatchObject({ to: again.email, subject: "You already have a Connora account" });
  expect((await post("sign-in/email", { ...again, password: "someone else's" })).status).toBe(401);
  await post("request-password-reset", { email: again.email, redirectTo: "/reset" });
  const token = new URL((await openLink()).headers.get("location")!, site).searchParams.get("token");
  await post("reset-password", { newPassword: "new password", token });
  expect((await post("sign-in/email", { ...again, password: "new password" })).status).toBe(200);
});

/** Clicks "Continue with LinkedIn", agrees there, and comes back. */
async function linkedIn(as: object) {
  member = as;
  const start = await post("sign-in/social", { provider: "linkedin", callbackURL: "/app", errorCallbackURL: "/sign-in" });
  const state = new URL(((await start.json()) as { url: string }).url).searchParams.get("state");
  const cookie = start.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  const back = await realFetch(`${base}/api/auth/callback/linkedin?code=c&state=${state}`, { redirect: "manual", headers: { cookie } });
  return { to: back.headers.get("location"), signedIn: back.headers.getSetCookie().join().includes("session_token") };
}

test("LinkedIn signs new people up, and opens the same account for someone with a confirmed email", async () => {
  expect(await linkedIn({ sub: "1", name: "Neel", email: "neel@example.com", email_verified: true })).toEqual({ to: expect.stringMatching(/\/app$/), signedIn: true });
  expect(await linkedIn({ sub: "1", name: "Neel", email: "neel@example.com", email_verified: true })).toMatchObject({ signedIn: true });
  expect(await linkedIn({ sub: "2", name: "Mira", email, email_verified: true })).toMatchObject({ signedIn: true });
  const users = await mongoose.connection.collection("user").find({ email: { $in: ["neel@example.com", email] } }).toArray();
  expect(users).toHaveLength(2);
});

test("nobody gets into someone else's account through an email that isn't confirmed", async () => {
  // LinkedIn hasn't confirmed this address, so it can't open Mira's account.
  expect(await linkedIn({ sub: "3", name: "Mallory", email })).toEqual({ to: expect.stringContaining("/sign-in?error="), signedIn: false });
  // A password account whose owner never confirmed it can't be waiting for the real owner to arrive.
  await post("sign-up/email", { name: "Mallory", email: "victim@example.com", password: "mallory password", callbackURL: "/app" });
  expect(await linkedIn({ sub: "4", name: "Victim", email: "victim@example.com", email_verified: true })).toMatchObject({ signedIn: false });
});

test("someone logged in can connect a LinkedIn account that uses another email", async () => {
  const cookies = (r: Response) => r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  const signedIn = cookies(await post("sign-in/email", { email, password: "second password" }));
  const start = await realFetch(`${base}/api/auth/link-social`, {
    method: "POST", headers: { "Content-Type": "application/json", origin: site, cookie: signedIn },
    body: JSON.stringify({ provider: "linkedin", callbackURL: "/app/settings", errorCallbackURL: "/app/settings" }),
  });
  member = { sub: "9", name: "Mira", email: "mira.work@example.com", email_verified: true };
  const state = new URL(((await start.json()) as { url: string }).url).searchParams.get("state");
  const back = await realFetch(`${base}/api/auth/callback/linkedin?code=c&state=${state}`, { redirect: "manual", headers: { cookie: `${signedIn}; ${cookies(start)}` } });
  expect(back.headers.get("location")).toMatch(/\/app\/settings$/);
  const user = await mongoose.connection.collection("user").findOne({ email });
  expect(await mongoose.connection.collection("account").countDocuments({ userId: user!._id, providerId: "linkedin", accountId: "9" })).toBe(1);
  // Nothing that could act on someone's Google or LinkedIn account is kept.
  const kept = await mongoose.connection.collection("account").find({ providerId: "linkedin" }).toArray();
  expect(kept.map((a) => [a.accessToken ?? null, a.refreshToken ?? null, a.idToken ?? null])).toEqual(kept.map(() => [null, null, null]));
});
