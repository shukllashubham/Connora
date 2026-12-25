import { del, get, list } from "@vercel/blob";
import { TrialRequest } from "../models.ts";

/**
 * Before the app opened, connora.io saved each trial or early-access request as a small file in a private Vercel Blob store.
 * This copies them into the database once. It creates no accounts and starts no trials: those 14 days begin at sign-up.
 */
const FOLDERS = { "trial-requests/": "trial", "early-access/": "early access" } as const;
const TEST_EMAILS = ["form-test@example.com"];

async function readFile(pathname: string) {
  const file = await get(pathname, { access: "private" });
  if (file?.statusCode !== 200) throw new Error(`Couldn't read a saved request (${file?.statusCode ?? "missing"})`);
  return JSON.parse(await new Response(file.stream).text()) as { email?: unknown; side?: unknown; signedUpAt?: unknown };
}

export async function importRequests() {
  const known = new Set(await TrialRequest.distinct("_id"));
  let added = 0;
  for (const [prefix, kind] of Object.entries(FOLDERS)) {
    let cursor: string | undefined;
    do {
      const page = await list({ prefix, cursor, limit: 1000 });
      for (const { pathname, uploadedAt } of page.blobs) {
        if (known.has(pathname) || !pathname.endsWith(".json")) continue;
        const { email, side, signedUpAt } = await readFile(pathname);
        if (typeof email !== "string" || TEST_EMAILS.includes(email)) continue;
        const at = new Date(String(signedUpAt));
        // The file's own path is the id, so running this again never adds anyone twice.
        await TrialRequest.updateOne({ _id: pathname }, { $setOnInsert: { email, side: String(side), kind, askedAt: Number.isNaN(at.getTime()) ? uploadedAt : at } }, { upsert: true });
        added++;
      }
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
  }
  return added;
}

/** Also removes the original files, or the next look would bring the person back. */
export async function forgetRequests(email: string) {
  const files = await TrialRequest.distinct("_id", { email });
  if (files.length && process.env.VERCEL_ENV === "production") await del(files);
  await TrialRequest.deleteMany({ email });
}
