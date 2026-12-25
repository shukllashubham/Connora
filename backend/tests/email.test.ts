import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import "./db.ts";

const site = "http://localhost:3000";
const sent: { from: string; to: string; subject: string; text: string }[] = [];
const realFetch = globalThis.fetch;
let server: Server, base: string;

beforeAll(async () => {
  Object.assign(process.env, {
    APP_URL: site, BETTER_AUTH_SECRET: "only-for-tests-0123456789abcdefghij", INTERNAL_KEY: "k", RATE_LIMIT: "off",
    RESEND_API_KEY: "test", EMAIL_FROM: "Connora <hello@connora.io>",
  });
  // Stands in for Resend, so no real email leaves the tests.
  vi.stubGlobal("fetch", (url: string, init: RequestInit) => {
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
