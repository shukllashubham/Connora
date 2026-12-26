import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Research } from "../src/models.ts";
import { addAccounts, getAccount, listAccounts } from "../src/services/leads.ts";
import { domainOf, researchAccount, shortName, signalIn } from "../src/services/research.ts";
import { person } from "./db.ts";

// Stand-ins for the public sources, in the shape their documentation gives.
const v = (value: string) => ({ value });
let calls: string[] = [], down: string[] = [];
beforeEach(async () => {
  calls = []; down = [];
  await Research.deleteMany({});
  await Research.collection.deleteMany({});
  vi.stubGlobal("fetch", async (input: string) => {
    const url = new URL(input);
    calls.push(url.hostname);
    if (down.includes(url.hostname)) return new Response("Please limit requests", { status: 429 });
    if (url.hostname === "query.wikidata.org") return Response.json({ results: { bindings: url.searchParams.get("query")!.includes("<https://www.acme.in/>") ? [
      { item: v("http://www.wikidata.org/entity/Q1"), itemLabel: v("Acme"), itemDescription: v("Indian logistics company"), staff: v("1200"), founded: v("1999-01-01T00:00:00Z"), leaderLabel: v("Asha Rao"), placeLabel: v("Pune"), countryLabel: v("India") },
      { item: v("http://www.wikidata.org/entity/Q1"), itemLabel: v("Acme"), leaderLabel: v("Q99"), industryLabel: v("logistics") },
    ] : [] } });
    if (url.hostname === "api.gdeltproject.org") return Response.json({ articles: [
      { url: "https://news.example/0", title: "Market wrap: shares rise", seendate: "20261220T100000Z", domain: "news.example" },
      { url: "https://news.example/1", title: "Acme raises $20 million", seendate: "20261201T100000Z", domain: "news.example" },
      { url: "https://other.example/1", title: "Acme  raises $20 million", seendate: "20261201T110000Z", domain: "other.example" },
      { url: "javascript:alert(1)", title: "Acme launches", seendate: "20261201T110000Z", domain: "bad.example" },
      { url: "https://news.example/2", title: "A day at Acme", seendate: "20261224T110000Z", domain: "news.example" },
    ] });
    if (url.pathname.endsWith("/jobs")) return Response.json({ jobs: [{ title: "Sales lead", location: { name: "Mumbai" } }], meta: { total: 1 } });
    return Response.json({ name: "Acme", content: "" });
  });
});
afterEach(() => { vi.unstubAllGlobals(); });

const blank = { industry: "", size: "", region: "", contactName: "", contactTitle: "", contactLinkedin: null, contactLocation: "", contactAbout: "", growth: "", mission: "", strategy: "" } as const;
async function account(company: string, website: string | null) {
  const me = await person("Seller");
  await addAccounts(me, [{ ...blank, company, website }]);
  return { me, id: (await listAccounts(me))[0]!.id };
}

test("research gathers facts, headlines that name the company, and open roles, then reuses them", async () => {
  const a = await account("Acme Pvt. Ltd.", "https://www.acme.in/about");
  expect((await getAccount(a.me, a.id)).research).toBeNull();
  await researchAccount(a.me, a.id);
  const r = (await getAccount(a.me, a.id)).research!;
  expect(r.facts).toMatchObject({ staff: 1200, founded: "1999", leaders: ["Asha Rao"], industries: ["logistics"], based: "Pune, India", url: "https://www.wikidata.org/entity/Q1" });
  expect(r.news.map((n) => [n.title, n.signal])).toEqual([["Acme raises $20 million", "Funding"], ["A day at Acme", ""]]);
  expect(r.jobs).toMatchObject({ total: 1, roles: ["Sales lead, Mumbai"] });
  const before = calls.length;
  const other = await account("Acme", "https://acme.in"); // someone else, same company
  await researchAccount(other.me, other.id);
  expect(calls).toHaveLength(before);
  expect((await getAccount(other.me, other.id)).research!.facts!.staff).toBe(1200);
  await expect(researchAccount(other.me, a.id)).rejects.toThrow("couldn't find");
});

test("a source that is down doesn't hide the others, and is tried again", async () => {
  const a = await account("Acme", "https://acme.in");
  down = ["api.gdeltproject.org"];
  await researchAccount(a.me, a.id);
  expect((await getAccount(a.me, a.id)).research).toMatchObject({ missing: ["news"], news: [], facts: { staff: 1200 } });
  await Research.collection.deleteOne({ _id: "turn:gdelt" as never });
  down = [];
  await researchAccount(a.me, a.id);
  expect((await getAccount(a.me, a.id)).research).toMatchObject({ missing: [], news: [{ signal: "Funding" }, {}] });
});

test("a namesake's facts and jobs are never shown", async () => {
  const a = await account("Different Company", "https://acme.example");
  await researchAccount(a.me, a.id);
  expect((await getAccount(a.me, a.id)).research).toMatchObject({ facts: null, jobs: null, news: [] });
});

test("names, websites and headlines are read sensibly", () => {
  expect([shortName("Acme Private Limited"), shortName("Limited"), shortName("Incture")]).toEqual(["Acme", "Limited", "Incture"]);
  expect([domainOf("https://WWW.Acme.co.in/x"), domainOf(null)]).toEqual(["acme.co.in", null]);
  expect([signalIn("Acme appoints new CFO"), signalIn("Acme acquires Beta"), signalIn("A day at Acme")]).toEqual(["Leadership", "Deal", ""]);
});
