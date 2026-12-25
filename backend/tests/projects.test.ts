import { today } from "@connora/shared";
import { beforeEach, describe, expect, test } from "vitest";
import { Charge, Job, Proposal } from "../src/models.ts";
import * as projects from "../src/services/projects.ts";
import { person } from "./db.ts";

let client: string, dev: string, rival: string;
beforeEach(async () => {
  [client, dev, rival] = [await person("Client"), await person("Dev"), await person("Rival")];
});
const post = (pricing: "fixed" | "hourly") => projects.createProject(client, {
  title: "Build a site", description: "x", skills: [], deliverables: ["Design", "Build"], pricing, budgetMin: 1, budgetMax: 2, deadline: today(),
});
const offer = (amounts: number[]) => ({ note: "I have done this before", amounts, days: 5 });
const proposalOf = async (projectId: string, who: string) =>
  (await Proposal.findOne({ projectId, freelancerId: who }).lean())!;

async function hire(pricing: "fixed" | "hourly", amounts: number[]) {
  const p = await post(pricing);
  await projects.sendProposal(dev, p.id, offer(amounts));
  return projects.acceptProposal(client, (await proposalOf(p.id, dev))._id);
}

describe("projects", () => {
  test("hiring one person declines the rest and opens one job", async () => {
    const p = await post("fixed");
    await projects.sendProposal(dev, p.id, offer([100, 200]));
    await projects.sendProposal(rival, p.id, offer([100, 100]));
    const [a, b] = [(await proposalOf(p.id, dev))._id, (await proposalOf(p.id, rival))._id];
    await expect(projects.acceptProposal(dev, a)).rejects.toThrow("couldn't find");
    const tries = await Promise.allSettled([projects.acceptProposal(client, a), projects.acceptProposal(client, b)]);
    expect(tries.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await Job.countDocuments({ projectId: p.id })).toBe(1);
    expect([(await proposalOf(p.id, dev)).status, (await proposalOf(p.id, rival)).status].sort()).toEqual(["accepted", "declined"]);
    await expect(projects.sendProposal(await person("Late"), p.id, offer([1, 1]))).rejects.toThrow("no longer");
  });

  test("every deliverable needs a price, and you can't bid on your own project", async () => {
    const p = await post("fixed");
    await expect(projects.sendProposal(dev, p.id, offer([100]))).rejects.toThrow("every deliverable");
    await expect(projects.sendProposal(client, p.id, offer([1, 1]))).rejects.toThrow("your own");
  });

  test("approved deliverables are owed once, then the job can finish", async () => {
    const job = await hire("fixed", [1_000_00, 2_000_00]);
    const [one, two] = (await Job.findById(job.id).lean())!.milestones.map((m) => m._id) as [string, string];
    await expect(projects.reviewWork(client, one, true)).rejects.toThrow("changed");
    await expect(projects.submitWork(rival, one, { note: "x", url: null })).rejects.toThrow("couldn't find");
    await projects.submitWork(dev, one, { note: "Done", url: null });
    await expect(projects.reviewWork(dev, one, true)).rejects.toThrow("couldn't find");
    await projects.reviewWork(client, one, false, "Bigger logo");
    await projects.submitWork(dev, one, { note: "Bigger", url: null });
    await projects.reviewWork(client, one, true);
    await expect(projects.submitWork(dev, one, { note: "again", url: null })).rejects.toThrow("changed");
    await expect(projects.finishJob(client, job.id)).rejects.toThrow("still open");
    await projects.submitWork(dev, two, { note: "Done", url: null });
    await projects.reviewWork(client, two, true);
    await projects.finishJob(client, job.id);
    const owed = await Charge.find({ payeeId: dev }).lean();
    expect(owed.map((c) => [c.amount, c.platformFee]).sort((a, b) => a[0]! - b[0]!)).toEqual([[1_000_00, 100_00], [2_000_00, 200_00]]);
  });

  test("approved hours are charged to the paisa", async () => {
    const job = await hire("hourly", [1_000_00]);
    await expect(projects.logTime(dev, job.id, { day: "2999-01-01", minutes: 60, note: "x" })).rejects.toThrow("future");
    await projects.logTime(dev, job.id, { day: today(), minutes: 50, note: "Calls" });
    const [e] = (await Job.findById(job.id).lean())!.time;
    await projects.reviewTime(client, e!._id, true);
    expect((await Charge.findOne({ sourceId: e!._id }).lean())!.amount).toBe(83_333);
  });

  test("a withdrawn proposal can be sent again, a declined one can't", async () => {
    const p = await post("hourly");
    await projects.sendProposal(dev, p.id, offer([100]));
    const { _id: id } = await proposalOf(p.id, dev);
    await projects.withdrawProposal(dev, id);
    await expect(projects.acceptProposal(client, id)).rejects.toThrow("withdrawn");
    await projects.sendProposal(dev, p.id, offer([200]));
    await projects.declineProposal(client, id);
    await expect(projects.sendProposal(dev, p.id, offer([50]))).rejects.toThrow("already answered");
  });
});
