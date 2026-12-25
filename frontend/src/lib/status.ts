import type { Tone } from "@/components/ui";

type Look = { tone: Tone; children: string };
const look = (tone: Tone, children: string): Look => ({ tone, children });

export const projectBadge = { open: look("active", "Open"), filled: look("good", "Filled"), closed: look("plain", "Closed") };
export const proposalBadge = {
  submitted: look("active", "Sent"), accepted: look("good", "Accepted"), declined: look("plain", "Declined"), withdrawn: look("plain", "Withdrawn"),
};
export const workBadge = { active: look("active", "In progress"), completed: look("good", "Finished") };
export const milestoneBadge = {
  pending: look("plain", "To do"), submitted: look("wait", "In review"), changes: look("bad", "Changes asked for"), approved: look("good", "Approved"),
};
export const timeBadge = { submitted: look("wait", "In review"), approved: look("good", "Approved"), rejected: look("bad", "Rejected") };
export const introBadge = {
  offered: look("wait", "Offered"), requested: look("wait", "Requested"), accepted: look("active", "Asking the contact"),
  scheduled: look("active", "Meeting set"), held: look("wait", "Waiting for confirmation"), confirmed: look("good", "Meeting confirmed"),
  disputed: look("bad", "Under review"), declined: look("plain", "Declined"), cancelled: look("plain", "Cancelled"),
};
export const chargeBadge = { due: look("wait", "To pay"), sent: look("active", "Marked as paid"), settled: look("good", "Received") };
export const interestBadge = { sent: look("wait", "Waiting for the founder"), accepted: look("good", "In conversation"), declined: look("plain", "Passed") };
