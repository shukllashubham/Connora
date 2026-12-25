const TZ = "Asia/Kolkata";

/** Today's date in India as YYYY-MM-DD. */
export const today = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(now);

/** "2026-01-31" shown as "31 Jan 2026". */
export const showDay = (day: string) =>
  new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

export const showTime = (at: Date | string) =>
  new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: TZ }).format(new Date(at)) + " IST";

/** Reads a datetime-local value as India time. India has no daylight saving, so the offset is fixed. */
export const parseIst = (value: string) => new Date(`${value}:00+05:30`);
