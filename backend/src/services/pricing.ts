import type { z } from "zod";
import { UserError } from "../core.ts";
import { emailEnabled, sendEmail } from "../email.ts";
import type { pricingInput } from "../inputs.ts";
import { PricingRequest } from "../models.ts";

const DAY = 86_400_000;
/** Anyone can use this form, so this protects the free database and the daily email allowance that sign-up also needs. */
export const MOST_A_DAY = 30;

/** Saves a request for prices. Asking again within a day changes nothing, and later it replaces the earlier request. */
export async function requestPricing({ email, name, note, trap }: z.output<typeof pricingInput>) {
  if (trap) return {}; // people can't see this field, so a program filled it in
  const [now, dayAgo] = [new Date(), new Date(Date.now() - DAY)];
  if (await PricingRequest.exists({ _id: email, askedAt: { $gt: dayAgo } })) return {};
  if (await PricingRequest.countDocuments({ askedAt: { $gt: dayAgo } }) >= MOST_A_DAY) throw new UserError("We've had a lot of requests today. Please try again tomorrow.");
  await PricingRequest.updateOne({ _id: email }, { name, note, askedAt: now, toldAt: null }, { upsert: true });
  await tellOwner();
  return {};
}

/** Emails each new request to REQUESTS_EMAIL. Until that is set, or if sending fails, they wait here for the next try. */
export async function tellOwner() {
  const owner = process.env.REQUESTS_EMAIL?.trim();
  if (!owner || !emailEnabled()) return;
  for (const { _id } of await PricingRequest.find({ toldAt: null }, { _id: 1 }).sort({ askedAt: 1 }).limit(10).lean()) {
    // Claimed first, so two servers never email the same request.
    const r = await PricingRequest.findOneAndUpdate({ _id, toldAt: null }, { toldAt: new Date() }).lean();
    if (!r) continue;
    try {
      await sendEmail(owner, "Someone requested Connora's pricing", `${r.name} asked about pricing.\n\nEmail: ${r._id}\n\n${r.note || "They left no message."}`);
    } catch (e) {
      await PricingRequest.updateOne({ _id }, { toldAt: null });
      return void console.error("Couldn't email a pricing request:", e);
    }
  }
}
