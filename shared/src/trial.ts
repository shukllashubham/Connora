export const TRIAL_DAYS = 14;
const DAY = 86_400_000;

export const trialEnd = (start: Date) => new Date(start.getTime() + TRIAL_DAYS * DAY);

/** Whole days left, counting today. 0 means the trial is over. */
export const trialDaysLeft = (end: Date | string, now = new Date()) =>
  Math.max(0, Math.ceil((new Date(end).getTime() - now.getTime()) / DAY));
