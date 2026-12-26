import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { PricingRequest } from "../src/models.ts";
import { deletePerson, exportPerson } from "../src/services/privacy.ts";
import { MOST_A_DAY, tellOwner } from "../src/services/pricing.ts";
import { adminOverview } from "../src/services/profiles.ts";
import { person } from "./db.ts";

let server: Server, base: string;
const realFetch = fetch;
const sent: { to: string; text: string }[] = [];
let working = true;
beforeAll(async () => {
  Object.assign(process.env, { APP_URL: "http://localhost:3000", BETTER_AUTH_SECRET: "only-for-tests-0123456789abcdefghij", INTERNAL_KEY: "k", RESEND_API_KEY: "key", EMAIL_FROM: "a@example.com" });
  delete process.env.REQUESTS_EMAIL;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (!String(url).includes("resend")) return realFetch(url, init);
    if (!working) return new Response("down", { status: 500 });
    sent.push(JSON.parse(String(init.body)));
    return Response.json({ id: "1" });
  });
  const { app } = await import("../src/app.ts");
  await new Promise<void>((ok) => { server = app.listen(0, () => ok()); });
  base = `http://localhost:${(server.address() as AddressInfo).port}`;
});
afterAll(() => { server.close(); vi.unstubAllGlobals(); });
beforeEach(async () => { await PricingRequest.deleteMany({}); sent.length = 0; working = true; delete process.env.REQUESTS_EMAIL; });

const ask = (body: object) => fetch(`${base}/api/pricing-requests`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const asha = { name: "Asha", email: "Asha@Example.com", note: "For ten people" };

test("anyone can ask, and a request waits until it can be emailed", async () => {
  expect((await ask(asha)).status).toBe(200);
  expect(sent).toHaveLength(0);
  process.env.REQUESTS_EMAIL = "owner@example.com";
  working = false;
  await tellOwner();
  expect((await PricingRequest.findById("asha@example.com"))!.toldAt).toBeNull();
  working = true;
  await Promise.all([tellOwner(), tellOwner()]);
  expect(sent).toMatchObject([{ to: "owner@example.com", text: expect.stringContaining("For ten people") }]);
});

test("asking twice, bad details and programs add nothing", async () => {
  await ask(asha);
  await ask({ ...asha, note: "Changed" });
  expect((await ask({ ...asha, email: "nope" })).status).toBe(400);
  expect((await ask({ ...asha, name: "" })).status).toBe(400);
  expect((await ask({ ...asha, email: "bot@example.com", trap: "x" })).status).toBe(200);
  expect(await PricingRequest.find().lean()).toMatchObject([{ _id: "asha@example.com", note: "For ten people" }]);
});

test("there is a daily limit", async () => {
  await PricingRequest.insertMany(Array.from({ length: MOST_A_DAY }, (_, i) => ({ _id: `${i}@example.com`, name: "N", note: "", askedAt: new Date() })));
  expect((await ask(asha)).status).toBe(400);
  await PricingRequest.updateOne({ _id: "0@example.com" }, { askedAt: new Date(Date.now() - 2 * 86_400_000) });
  expect((await ask(asha)).status).toBe(200);
});

test("admins see requests, and can export or delete them", async () => {
  await ask(asha);
  const admin = await person("Admin", { isAdmin: true });
  expect((await adminOverview(admin)).pricing).toMatchObject([{ name: "Asha", email: "asha@example.com" }]);
  expect(await exportPerson(admin, "asha@example.com")).toMatchObject({ pricingRequest: { note: "For ten people" } });
  await deletePerson(admin, "asha@example.com");
  expect(await PricingRequest.countDocuments()).toBe(0);
});
