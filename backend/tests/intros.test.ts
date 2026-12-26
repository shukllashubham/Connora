import { beforeEach, describe, expect, test } from "vitest";
import { Charge, Intro } from "../src/models.ts";
import * as intros from "../src/services/intros.ts";
import { markMissing, markReceived, markSent } from "../src/services/charges.ts";
import { readThread, sendMessage } from "../src/services/messages.ts";
import { person } from "./db.ts";

const terms = {
  personName: "Kavya Rao", personTitle: "CTO", company: "Acme", industry: "Healthcare", size: "51-200", region: "South India",
  relationship: "We worked together for years", meetingFee: 10_000_00, dealBps: 500,
} as const;
const pitch = { pitch: "We help clinics cut waiting times and would love twenty minutes." };
const soon = () => ({ meetingAt: new Date(Date.now() + 3_600_000), meetingUrl: "https://meet.example.com/x" });
const later = () => new Date(Date.now() + 7_200_000);
const status = async (id: string) => (await Intro.findById(id).lean())!.status;

let introducer: string, founder: string, other: string;
beforeEach(async () => {
  [introducer, founder, other] = [await person("Introducer"), await person("Founder"), await person("Other")];
});
async function requested() {
  const c = await intros.addConnection(introducer, { ...terms });
  return (await intros.requestIntro(founder, c.id, pitch)).id;
}
async function held() {
  const id = await requested();
  await intros.acceptRequest(introducer, id);
  await intros.scheduleIntro(introducer, id, soon());
  await intros.markHeld(introducer, id, later());
  return id;
}

describe("introductions", () => {
  test("a confirmed meeting creates one commission, and a deal adds its share", async () => {
    const id = await held();
    expect(await Charge.countDocuments({ sourceId: id })).toBe(0);
    await intros.confirmHeld(founder, id);
    const [fee] = await Charge.find({ sourceId: id }).lean();
    expect(fee).toMatchObject({ payerId: founder, payeeId: introducer, amount: 10_000_00, platformFee: 2_000_00, status: "due" });
    await expect(intros.confirmHeld(founder, id)).rejects.toThrow("changed");

    await intros.reportDeal(founder, id, { value: 1_00_000_00, note: "" });
    const [cut] = await Charge.find({ kind: "deal", payeeId: introducer }).lean();
    expect(cut).toMatchObject({ amount: 5_000_00, platformFee: 1_000_00 });
  });

  test("double clicks confirm only once", async () => {
    const id = await held();
    const results = await Promise.allSettled([1, 2, 3].map(() => intros.confirmHeld(founder, id)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await Charge.countDocuments({ sourceId: id })).toBe(1);
  });

  test("each side can only take its own steps, and strangers none", async () => {
    const id = await requested();
    await expect(intros.acceptRequest(founder, id)).rejects.toThrow("couldn't find");
    await expect(intros.acceptRequest(other, id)).rejects.toThrow("couldn't find");
    await intros.acceptRequest(introducer, id);
    await intros.scheduleIntro(introducer, id, soon());
    await expect(intros.markHeld(introducer, id)).rejects.toThrow("hasn't started");
    await intros.markHeld(introducer, id, later());
    await expect(intros.confirmHeld(introducer, id)).rejects.toThrow("couldn't find");
    await expect(readThread(other, "intro", id)).rejects.toThrow("couldn't find");
    await expect(sendMessage(other, "intro", id, "hi")).rejects.toThrow("couldn't find");
  });

  test("a cancelled introduction costs nothing and can't be revived", async () => {
    const id = await requested();
    await intros.acceptRequest(introducer, id);
    await intros.cancelIntro(founder, id);
    await expect(intros.scheduleIntro(introducer, id, soon())).rejects.toThrow("changed");
    expect(await Charge.countDocuments({ sourceId: id })).toBe(0);
  });

  test("only an admin settles a dispute", async () => {
    const admin = await person("Admin", { isAdmin: true });
    const id = await held();
    await intros.disputeIntro(founder, id, "Nobody joined the call");
    await expect(intros.resolveDispute(introducer, id, true)).rejects.toThrow("couldn't find");
    await intros.resolveDispute(admin, id, false);
    expect(await status(id)).toBe("cancelled");
    expect(await Charge.countDocuments({ sourceId: id })).toBe(0);
  });

  test("terms are fixed when the request is made, and repeat requests are refused", async () => {
    const c = await intros.addConnection(introducer, { ...terms });
    await expect(intros.requestIntro(introducer, c.id, pitch)).rejects.toThrow("your own");
    const tries = await Promise.allSettled([1, 2].map(() => intros.requestIntro(founder, c.id, pitch)));
    expect(tries.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  });

  test("a wanted post can be answered only with your own connection", async () => {
    const { id: wantedId } = await intros.postWanted(founder, { target: "CTO", industry: "Healthcare", reason: "We build scheduling for clinics", maxFee: 1 });
    const c = await intros.addConnection(introducer, { ...terms });
    await expect(intros.offerIntro(other, wantedId, c.id)).rejects.toThrow("couldn't find");
    const offer = await intros.offerIntro(introducer, wantedId, c.id);
    await expect(intros.acceptOffer(introducer, offer.id)).rejects.toThrow("couldn't find");
    await intros.acceptOffer(founder, offer.id);
    expect(await status(offer.id)).toBe("accepted");
  });

  test("a payment is settled only when the person owed confirms it", async () => {
    const id = await held();
    await intros.confirmHeld(founder, id);
    const c = (await Charge.findOne({ sourceId: id }).lean())!;
    await expect(markReceived(introducer, c._id)).rejects.toThrow();
    await expect(markSent(introducer, c._id)).rejects.toThrow();
    await markSent(founder, c._id);
    await markMissing(introducer, c._id);
    await markSent(founder, c._id);
    await expect(markReceived(founder, c._id)).rejects.toThrow();
    await markReceived(introducer, c._id);
    expect((await Charge.findById(c._id).lean())!.status).toBe("settled");
  });
});
