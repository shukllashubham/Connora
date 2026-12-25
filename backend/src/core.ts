import { Notification, Profile } from "./models.ts";

/** A problem the person can fix. Its message is shown to them as is. */
export class UserError extends Error {
  status = 400;
}

/** Same reply for "doesn't exist" and "isn't yours", so ids can't be probed. */
export class NotFound extends UserError {
  override status = 404;
  constructor(what = "page") {
    super(`We couldn't find that ${what}.`);
  }
}

export const STALE = "This has changed since you opened it. Reload the page and try again.";

/** For updates guarded by the current status: returns the record, or explains why nothing changed. */
export function changed<T>(row: T | null, message = STALE): T {
  if (!row) throw new UserError(message);
  return row;
}

export const after = { returnDocument: "after" } as const;

export const notify = (userId: string, text: string, href: string) => Notification.create([{ userId, text, href }]);

export async function requireAdmin(me: string) {
  if (!(await Profile.exists({ _id: me, isAdmin: true }))) throw new NotFound();
}

/** Looks up the people behind a set of user ids. */
export async function people(ids: string[]) {
  const rows = await Profile.find({ _id: { $in: [...new Set(ids)] } }, { name: 1, headline: 1 }).lean();
  const byId = new Map(rows.map((p) => [p._id, { id: p._id, name: p.name, headline: p.headline }]));
  return (id: string) => byId.get(id) ?? { id, name: "Former member", headline: "" };
}

export const PAGE_SIZE = 25;
/** Fetch one more than a page to learn whether there is another. */
export const slice = <T>(rows: T[]) => ({ rows: rows.slice(0, PAGE_SIZE), more: rows.length > PAGE_SIZE });
/** A case-insensitive "contains" search in which every character is ordinary. */
export const contains = (q: string) => new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
