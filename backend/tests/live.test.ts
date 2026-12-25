import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import mongoose from "mongoose";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { Job, Plan, Profile, Project, TrialRequest } from "../src/models.ts";
import { deletePerson, exportPerson } from "../src/services/privacy.ts";
import { importRequests } from "../src/services/requests.ts";
import { person } from "./db.ts";

// A stand-in for the private file store that the first website saved requests in.
const files = vi.hoisted(() => new Map<string, string>());
const reads = vi.hoisted(() => ({ count: 0 }));
vi.mock("@vercel/blob", () => ({
  list: async ({ prefix, cursor }: { prefix: string; cursor?: string }) => {
    const all = [...files.keys()].filter((f) => f.startsWith(prefix)), at = Number(cursor ?? 0); // one per page, to check that it reads them all
    return { blobs: all.slice(at, at + 1).map((pathname) => ({ pathname, uploadedAt: new Date("2026-12-01") })), cursor: String(at + 1), hasMore: at + 1 < all.length };
  },
  get: async (f: string) => { reads.count++; return { statusCode: 200, stream: new Response(files.get(f)).body }; },
  del: async (paths: string[]) => { for (const p of paths) files.delete(p); },
}));
const save = (folder: string, side: string, email: string) =>
  files.set(`${folder}/${side}/${email}.json`, JSON.stringify({ email, side, signedUpAt: "2026-12-20T10:00:00.000Z" }));

let server: Server, base: string;
beforeAll(async () => {
  Object.assign(process.env, {
    APP_URL: "http://localhost:3000", BETTER_AUTH_SECRET: "only-for-tests-0123456789abcdefghij", INTERNAL_KEY: "k", RESEND_API_KEY: "", RATE_LIMIT: "off",
    ADMIN_EMAIL: "Boss@example.com", GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "secret", HIDDEN_SIGN_IN: "google,linkedin",
  });
  const { app } = await import("../src/app.ts");
  await new Promise<void>((ok) => { server = app.listen(0, () => ok()); });
  base = `http://localhost:${(server.address() as AddressInfo).port}`;
});
afterAll(() => { server.close(); });

const call = (path: string, method = "GET", body?: unknown, cookie = "") =>
  fetch(base + path, { method, headers: { "Content-Type": "application/json", cookie, origin: "http://localhost:3000" }, body: body ? JSON.stringify(body) : undefined });
async function signUp(name: string) {
  const res = await call("/api/auth/sign-up/email", "POST", { name, email: `${name}@example.com`, password: "a long password" });
  const cookie = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  await call("/api/me", "PUT", { role: "Founder", headline: "Hi", goals: ["hire"] }, cookie);
  return { cookie, id: (await users().findOne({ email: `${name}@example.com` }))!._id };
}
const users = () => mongoose.connection.collection<{ _id: string; email: string; emailVerified: boolean }>("user");

test("earlier requests come across once, without the test ones, accounts or trials", async () => {
  save("trial-requests", "business", "a@example.com");
  save("trial-requests", "sales", "b@example.com");
  save("early-access", "talent", "a@example.com");
  save("early-access", "both", "form-test@example.com");
  expect(await importRequests()).toBe(3);
  expect((await TrialRequest.find().lean()).map((r) => `${r.kind} ${r.email} ${r.askedAt.toISOString().slice(0, 10)}`).sort())
    .toEqual(["early access a@example.com 2026-12-20", "trial a@example.com 2026-12-20", "trial b@example.com 2026-12-20"]);
  expect(await Profile.countDocuments()).toBe(0);
  reads.count = 0;
  expect(await importRequests()).toBe(0);
  expect(reads.count).toBe(1); // only the test one, which isn't kept
});

test("the owner becomes an admin only once their email is confirmed", async () => {
  const { cookie, id } = await signUp("boss");
  expect((await call("/api/admin", "GET", undefined, cookie)).status).toBe(404);
  await users().updateOne({ _id: id }, { $set: { emailVerified: true } });
  await call("/api/me", "GET", undefined, cookie);
  const res = await call("/api/admin", "GET", undefined, cookie);
  expect(res.status).toBe(200);
  expect(((await res.json()) as { requests: unknown[] }).requests).toHaveLength(3);

  const other = await signUp("other");
  await users().updateOne({ _id: other.id }, { $set: { emailVerified: true } });
  await call("/api/me", "GET", undefined, other.cookie);
  expect((await call("/api/admin", "GET", undefined, other.cookie)).status).toBe(404);
  for (const what of ["export", "delete"]) expect((await call(`/api/admin/people/${what}`, "POST", { email: "boss@example.com", sure: "yes" }, other.cookie)).status).toBe(404);
});

test("without ADMIN_EMAIL, nobody becomes an admin", async () => {
  const { cookie, id } = await signUp("unset");
  await users().updateOne({ _id: id }, { $set: { emailVerified: true } });
  const { ADMIN_EMAIL } = process.env;
  for (const unset of [undefined, ""]) {
    if (unset === undefined) delete process.env.ADMIN_EMAIL; else process.env.ADMIN_EMAIL = unset;
    await call("/api/me", "GET", undefined, cookie);
    expect((await call("/api/admin", "GET", undefined, cookie)).status).toBe(404);
  }
  process.env.ADMIN_EMAIL = ADMIN_EMAIL;
});

test("a hidden sign-in button doesn't work even though its keys are set", async () => {
  expect((await call("/api/auth/sign-in/social", "POST", { provider: "google", callbackURL: "/app" })).status).toBe(404);
});

test("one person's data can be downloaded without anything that opens their account", async () => {
  const { id } = await signUp("copy");
  await Plan.create({ _id: id, offer: "My offer", problem: "P" });
  const admin = await person("Admin", { isAdmin: true });
  const text = JSON.stringify(await exportPerson(admin, "copy@example.com"));
  expect(text).toContain("My offer");
  const [login, session] = [await mongoose.connection.collection("account").findOne({ userId: id }), await mongoose.connection.collection("session").findOne({ userId: id })];
  expect(text).not.toContain(login!.password);
  expect(text).not.toContain(session!.token);
  await expect(exportPerson(admin, "nobody@example.com")).rejects.toThrow("Nobody uses that email");
  expect(await exportPerson(admin, "b@example.com")).toMatchObject({ requests: [{ side: "sales" }] });
});

test("deleting someone waits for open work, then keeps only what others need", async () => {
  process.env.VERCEL_ENV = "production"; // so the original files go too
  const { id, cookie } = await signUp("a");
  const [admin, client] = [await person("Admin", { isAdmin: true }), await person("Client")];
  const work = { ownerId: id, description: "D", deadline: "2027-01-01", budgetMin: 1, budgetMax: 2 };
  await Project.create({ ...work, _id: "unused", title: "Unused", pricing: "fixed" });
  await Job.create({ _id: "job", projectId: "used", title: "Used", deadline: "2027-01-01", clientId: client, freelancerId: id, pricing: "fixed" });

  await expect(deletePerson(admin, "a@example.com")).rejects.toThrow("active work");
  expect(await Profile.exists({ _id: id })).toBeTruthy();
  expect(await TrialRequest.countDocuments({ email: "a@example.com" })).toBe(2);

  await Job.updateOne({ _id: "job" }, { status: "completed" });
  await deletePerson(admin, "a@example.com");
  delete process.env.VERCEL_ENV;
  expect([await Profile.countDocuments({ _id: id }), await Project.countDocuments({ ownerId: id }), await users().countDocuments({ _id: id }), await TrialRequest.countDocuments({ email: "a@example.com" })]).toEqual([0, 0, 0, 0]);
  for (const name of ["session", "account"]) expect(await mongoose.connection.collection(name).countDocuments({ userId: id })).toBe(0);
  expect(await Job.exists({ _id: "job" })).toBeTruthy();
  expect([...files.keys()].some((f) => f.includes("/a@example.com"))).toBe(false);
  expect((await call("/api/me", "GET", undefined, cookie)).status).toBe(401);
  await expect(deletePerson(admin, (await Profile.findById(admin))!.email)).rejects.toThrow();
});
