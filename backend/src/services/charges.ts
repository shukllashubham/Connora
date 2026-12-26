import { PLATFORM_BPS, rupees, share } from "@connora/shared";
import { after, changed, notify, people } from "../core.ts";
import { Charge, type Doc } from "../models.ts";

type NewCharge = Pick<Doc<typeof Charge>, "kind" | "sourceId" | "payerId" | "payeeId" | "label" | "href" | "amount">;

/** Records money owed. A source can only ever be charged once: the collection has a unique index on it. */
export async function addCharge(input: NewCharge) {
  if (input.amount === 0) return;
  await Charge.create([{ ...input, platformFee: share(input.amount, PLATFORM_BPS[input.kind]) }]);
  await notify(input.payeeId, `${rupees(input.amount)} is now owed to you for ${input.label}.`, "/app/money");
}

export async function markSent(me: string, id: string) {
  const c = changed(await Charge.findOneAndUpdate({ _id: id, payerId: me, status: "due" }, { status: "sent" }, after).lean());
  await notify(c.payeeId, `${rupees(c.amount)} for ${c.label} was marked as paid. Confirm when it arrives.`, "/app/money");
}

export async function markReceived(me: string, id: string) {
  const c = changed(await Charge.findOneAndUpdate({ _id: id, payeeId: me, status: "sent" }, { status: "settled" }, after).lean());
  await notify(c.payerId, `Your payment for ${c.label} was received.`, "/app/money");
}

/** The payee says a payment marked as sent never arrived. */
export async function markMissing(me: string, id: string) {
  const c = changed(await Charge.findOneAndUpdate({ _id: id, payeeId: me, status: "sent" }, { status: "due" }, after).lean());
  await notify(c.payerId, `Your payment for ${c.label} hasn't arrived yet. Please check it.`, "/app/money");
}

export async function listCharges(me: string) {
  const rows = await Charge.find({ $or: [{ payerId: me }, { payeeId: me }] }).sort({ createdAt: -1 }).lean();
  const who = await people(rows.flatMap((c) => [c.payerId, c.payeeId]));
  const view = (c: (typeof rows)[number], other: string) => ({
    id: c._id, amount: c.amount, platformFee: c.platformFee, label: c.label, href: c.href, status: c.status, other: who(other).name,
  });
  return {
    earning: rows.filter((c) => c.payeeId === me).map((c) => view(c, c.payerId)),
    paying: rows.filter((c) => c.payerId === me).map((c) => view(c, c.payeeId)),
  };
}
