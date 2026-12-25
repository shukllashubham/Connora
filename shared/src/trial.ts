import type { Goal } from "./options.ts";

export const TRIAL_DAYS = 14;
/** ₹2,000 for each person, each month, in paise. */
export const MONTHLY_PRICE = 2_000_00;
const DAY = 86_400_000;

export const trialEnd = (start: Date) => new Date(start.getTime() + TRIAL_DAYS * DAY);

/** Whole days left, counting today. 0 means the trial is over. */
export const trialDaysLeft = (end: Date | string, now = new Date()) =>
  Math.max(0, Math.ceil((new Date(end).getTime() - now.getTime()) / DAY));

type Access = { trialEndsAt: Date | string; paidUntil?: Date | string | null; isAdmin: boolean };
/** Whether someone can start new things: they're in their trial, have paid, or run Connora. */
export const isActive = (p: Access, now = new Date()) =>
  p.isAdmin || new Date(p.trialEndsAt) > now || (!!p.paidUntil && new Date(p.paidUntil) > now);

/** Freelancing and introducing people are free for good, so more of both join. Everything else needs a trial or a paid month. */
export const FREE_GOALS: readonly Goal[] = ["work", "introduce"];
export const usesOnlyFree = (goals: readonly string[]) => goals.length > 0 && goals.every((g) => (FREE_GOALS as readonly string[]).includes(g));

/** One paid month, counted from when the current access runs out so nobody loses days by paying early. */
export function nextPaidUntil(p: Access, now = new Date()) {
  const end = new Date(Math.max(now.getTime(), new Date(p.trialEndsAt).getTime(), new Date(p.paidUntil ?? 0).getTime()));
  end.setUTCMonth(end.getUTCMonth() + 1);
  return end;
}
