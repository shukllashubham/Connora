import { describe, expect, test } from "vitest";
import { Account, Interest, Lead, Profile } from "../src/models.ts";
import * as funding from "../src/services/funding.ts";
import * as leads from "../src/services/leads.ts";
import { reviewInvestor } from "../src/services/profiles.ts";
import { readThread, sendMessage } from "../src/services/messages.ts";
import { accountInput } from "../src/inputs.ts";
import { addConnection } from "../src/services/intros.ts";
import { inCommon, openingNote, suggestIcp, NOTE_LENGTH } from "../src/services/insights.ts";
import { person } from "./db.ts";

const icp = { industries: ["Healthcare"], sizes: ["51-200"], regions: [], titles: ["CTO"] };

describe("leads", () => {
  test("fit counts only what the plan asks for", () => {
    expect(leads.scoreFit(icp, { industry: "Healthcare", size: "51-200", region: "Europe", title: "Group CTO" }).score).toBe(100);
    expect(leads.scoreFit(icp, { industry: "Healthcare", size: "1-10", region: "", title: "Director" }))
      .toEqual({ score: 41, reasons: ["Healthcare"] });
    expect(leads.scoreFit({ industries: [], sizes: [], regions: [], titles: [] }, { industry: "", size: "", region: "", title: "" }).score).toBe(0);
  });

  test("ten a day, best first, never repeated, even with two tabs open", async () => {
    const me = await person("Seller");
    await leads.savePlan(me, { offer: "x", problem: "x", proof: "", channels: "", ...icp } as never);
    const row = { website: null, region: "", contactName: "", contactTitle: "", contactLinkedin: null, contactLocation: "", contactAbout: "", growth: "", mission: "", strategy: "" } as const;
    await leads.addAccounts(me, [
      ...Array.from({ length: 12 }, (_, i) => ({ ...row, company: `Weak ${i}`, industry: "" as const, size: "51-200" as const })),
      ...Array.from({ length: 3 }, (_, i) => ({ ...row, company: `Strong ${i}`, industry: "Healthcare" as const, size: "51-200" as const })),
      { ...row, company: "No fit", industry: "Logistics", size: "" },
    ]);
    await Promise.all([leads.fillToday(me, "2026-01-01"), leads.fillToday(me, "2026-01-01")]);
    const first = await Lead.find({ ownerId: me }).lean();
    expect(first).toHaveLength(10);
    const strong = await Account.distinct("_id", { ownerId: me, company: /^Strong/ });
    expect(first.filter((l) => strong.includes(l.sourceId))).toHaveLength(3);
    await leads.fillToday(me, "2026-01-02");
    await leads.fillToday(me, "2026-01-03");
    const all = await Lead.find({ ownerId: me }).lean();
    expect(new Set(all.map((l) => l.sourceId)).size).toBe(15);
    const many = Array.from({ length: leads.MAX_ACCOUNTS - 15 }, (_, i) => ({ ...row, company: `More ${i}`, industry: "" as const, size: "" as const }));
    await expect(leads.addAccounts(me, many)).rejects.toThrow("room for 984 more");
  });
});

describe("prospects", () => {
  const plan = { offer: "x", problem: "x", proof: "", channels: "", industries: ["Healthcare"], sizes: [], regions: [], titles: [] } as never;
  const row = (company: string, extra: object = {}) => accountInput.parse({ company, ...extra });
  const idOf = async (me: string, company: string) => (await Account.findOne({ ownerId: me, company }).lean())!._id;

  test("only what both sides say is shown as common, and the note fits LinkedIn", () => {
    const you = { name: "Asha Rao", role: "Founder" as const, location: "Pune, India", company: "Tata", skills: ["Go"], interests: ["cricket", "Chess"] };
    const them = { company: "Acme", industry: "", contactName: "Ravi Shah", contactTitle: "Co-founder", contactLocation: "Pune", contactAbout: "Plays cricket. Ergonomics expert, ex Google." };
    expect(inCommon(you, them).points.map((p) => p.text)).toEqual(["You're both in Pune", "You share cricket", "You both run a company"]);
    const news = [{ title: "x", url: "x", source: "x", signal: "Funding" }];
    expect(openingNote(you, them, news)).toBe("Hi Ravi, I noticed we share an interest in cricket. I'm in Pune too. Would be good to connect. Asha");
    const nothing = { ...them, contactTitle: "CTO", contactLocation: "", contactAbout: "" };
    expect(inCommon(you, nothing).points).toEqual([]);
    expect(openingNote(you, { ...nothing, contactName: "" }, news)).toMatch(/^Hi, I read the recent funding news about Acme\./);
    expect(openingNote(you, { ...them, company: "A".repeat(120) }, news).length).toBeLessThanOrEqual(NOTE_LENGTH);
  });

  test("accounts and profiles saved before these fields existed still open", async () => {
    const me = await person("Seller");
    await leads.addAccounts(me, [row("Old")]);
    await Account.collection.updateOne({ ownerId: me }, { $unset: { contactAbout: "", contactLocation: "", linkedinStatus: "", contactLinkedin: "" } });
    await Profile.collection.updateOne({ _id: me as never }, { $unset: { interests: "" } });
    expect(await leads.getAccount(me, await idOf(me, "Old"))).toMatchObject({ common: [], linkedinStatus: "none", contactAbout: "" });
  });

  test("LinkedIn links must be profiles", () => {
    expect(row("A", { contactLinkedin: "in.linkedin.com/in/ravi?x=1" }).contactLinkedin).toBe("https://www.linkedin.com/in/ravi");
    for (const bad of ["https://evil.com/in/ravi", "https://linkedin.com.evil.com/in/a", "javascript:alert(1)", "https://linkedin.com/company/a"])
      expect(accountInput.safeParse({ company: "A", contactLinkedin: bad }).success).toBe(false);
  });

  test("likes suggest a sharper ideal customer, rank what comes next, and stay private", async () => {
    const me = await person("Seller"), other = await person("Other");
    await leads.savePlan(me, plan);
    await leads.addAccounts(me, [
      ...["F1", "F2", "F3"].map((c) => row(c, { industry: "Fintech and banking" })), ...["H1", "H2"].map((c) => row(c, { industry: "Healthcare" })), row("Edu", { industry: "Education" }),
    ]);
    await expect(leads.setLike(other, await idOf(me, "F1"), true)).rejects.toThrow("couldn't find");
    await leads.fillToday(me, "2026-01-01");
    expect(await Lead.countDocuments({ ownerId: me })).toBe(2); // only healthcare fits the plan
    await leads.setLike(me, await idOf(me, "F1"), true);
    await leads.setLike(me, await idOf(me, "F1"), true); // twice counts once
    expect((await leads.getPlan(me))!.suggestions).toEqual([]);
    await leads.setLike(me, await idOf(me, "F2"), true);
    await leads.setLike(me, await idOf(me, "H1"), false);
    expect(await Lead.findOne({ ownerId: me, sourceId: await idOf(me, "H1") }).lean()).toMatchObject({ status: "dismissed" });
    expect((await leads.getAccount(me, await idOf(me, "H1"))).liked).toBe(false);

    await leads.fillToday(me, "2026-01-02"); // fintech now comes up on likes alone
    expect(await Lead.findOne({ ownerId: me, sourceId: await idOf(me, "F3") }).lean()).toMatchObject({ reasons: ["Fintech and banking (you liked 2)"] });
    expect(await Lead.exists({ ownerId: me, sourceId: await idOf(me, "Edu") })).toBeNull();

    const { suggestions } = (await leads.getPlan(me))!;
    expect(suggestions).toMatchObject([{ add: true, value: "Fintech and banking", yes: 2, no: 0 }]);
    await expect(leads.takeSuggestions(me, ["add|industries|Government"])).rejects.toThrow("changed");
    await leads.takeSuggestions(me, [suggestions[0]!.key]);
    expect(await leads.getPlan(me)).toMatchObject({ industries: ["Healthcare", "Fintech and banking"], suggestions: [] });
  });

  test("a suggestion never turns a list into any", () => {
    const pass = { liked: false, industry: "Healthcare", size: "", region: "", title: "" };
    const none = { sizes: [], regions: [], titles: [] };
    expect(suggestIcp({ industries: ["Healthcare"], ...none }, [pass, pass, pass])).toEqual([]);
    expect(suggestIcp({ industries: ["Healthcare", "Logistics"], ...none }, [pass, pass, pass])).toMatchObject([{ add: false, value: "Healthcare" }]);
  });

  test("an account shows who can introduce you without naming the contact, and forgets a request when the person changes", async () => {
    const me = await person("Seller"), friend = await person("Friend");
    await addConnection(friend, { personName: "Secret Name", personTitle: "CTO", company: "Acme Pvt. Ltd.", industry: "Healthcare", size: "11-50", region: "Europe", relationship: "x", meetingFee: 0, dealBps: 0 });
    await leads.addAccounts(me, [row("Acme", { contactName: "Ravi" })]);
    const id = await idOf(me, "Acme");
    const page = await leads.getAccount(me, id);
    expect(page.introducers).toMatchObject([{ personTitle: "CTO", introducer: { name: "Friend" } }]);
    expect(JSON.stringify(page)).not.toContain("Secret Name");
    await expect(leads.setLinkedinStatus(friend, id, "sent")).rejects.toThrow();
    await leads.setLinkedinStatus(me, id, "sent");
    await leads.updateAccount(me, id, row("Acme", { contactName: "Ravi", growth: "more" }));
    expect((await leads.getAccount(me, id)).linkedinStatus).toBe("sent");
    await leads.updateAccount(me, id, row("Acme", { contactName: "Meera" }));
    expect((await leads.getAccount(me, id)).linkedinStatus).toBe("none");
  });
});

describe("funding", () => {
  test("only approved investors can read a request, and founders choose who to talk to", async () => {
    const [founder, investor, stranger] = [await person("Founder"), await person("Investor", { investorStatus: "pending" }), await person("Stranger")];
    const f = await funding.postFunding(founder, {
      company: "Acme", oneLiner: "x", sector: "Healthcare", stage: "Seed", amount: 1, product: "x", traction: "x", useOfFunds: "x", productUrl: null, deckUrl: null,
    });
    await expect(funding.getFunding(investor, f.id)).rejects.toThrow("couldn't find");
    await expect(reviewInvestor(investor, investor, true)).rejects.toThrow("couldn't find");
    await reviewInvestor(await person("Admin", { isAdmin: true }), investor, true);
    await funding.showInterest(investor, f.id, "I invest in health");
    await expect(funding.showInterest(investor, f.id, "again")).rejects.toThrow("already");
    await expect(funding.showInterest(stranger, f.id, "hi")).rejects.toThrow("couldn't find");
    const i = (await Interest.findOne({ fundingId: f.id }).lean())!;
    await expect(sendMessage(investor, "interest", i._id, "hello")).rejects.toThrow("closed");
    await expect(funding.answerInterest(investor, i._id, true)).rejects.toThrow("couldn't find");
    await funding.answerInterest(founder, i._id, true);
    await sendMessage(investor, "interest", i._id, "hello");
    expect((await readThread(founder, "interest", i._id)).messages).toHaveLength(1);

    const second = await person("Second investor", { investorStatus: "approved" });
    expect((await funding.getFunding(second, f.id)).interests).toEqual([]);
    await funding.closeFunding(founder, f.id);
    await expect(funding.getFunding(second, f.id)).rejects.toThrow("couldn't find");
    expect((await funding.getFunding(investor, f.id)).id).toBe(f.id);
  });
});
