import { describe, expect, test } from "vitest";
import { Account, Interest, Lead } from "../src/models.ts";
import * as funding from "../src/services/funding.ts";
import * as leads from "../src/services/leads.ts";
import { reviewInvestor } from "../src/services/profiles.ts";
import { readThread, sendMessage } from "../src/services/messages.ts";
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
    const row = { website: null, region: "", contactName: "", contactTitle: "", growth: "", mission: "", strategy: "" } as const;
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
