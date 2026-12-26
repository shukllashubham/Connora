import { NotFound, notify, people, UserError } from "../core.ts";
import { Funding, Interest, Intro, Job, Message, type Doc } from "../models.ts";

export type ThreadKind = Doc<typeof Message>["kind"];

/** Who is in a conversation, and whether it is open for new messages. */
async function find(kind: ThreadKind, id: string) {
  if (kind === "work") {
    const r = await Job.findById(id).lean();
    return r && { members: [r.clientId, r.freelancerId], open: true, href: `/app/work/${id}` };
  }
  if (kind === "intro") {
    const r = await Intro.findById(id).lean();
    return r && { members: [r.requesterId, r.introducerId], open: r.status !== "declined" && r.status !== "cancelled", href: `/app/introductions/${id}` };
  }
  const r = await Interest.findById(id).lean();
  const f = r && (await Funding.findById(r.fundingId).lean());
  return f && { members: [r.investorId, f.founderId], open: r.status === "accepted", href: `/app/funding/${f._id}` };
}

async function join(me: string, kind: ThreadKind, id: string) {
  const thread = await find(kind, id);
  if (!thread?.members.includes(me)) throw new NotFound("conversation");
  return thread;
}

export async function readThread(me: string, kind: ThreadKind, id: string) {
  const { open } = await join(me, kind, id);
  const rows = await Message.find({ kind, threadId: id }).sort({ createdAt: 1 }).lean();
  const who = await people(rows.map((m) => m.senderId));
  return { open, messages: rows.map((m) => ({ id: m._id, mine: m.senderId === me, sender: who(m.senderId).name, body: m.body, createdAt: m.createdAt })) };
}

export async function sendMessage(me: string, kind: ThreadKind, id: string, body: string) {
  const thread = await join(me, kind, id);
  if (!thread.open) throw new UserError("This conversation is closed.");
  await Message.create([{ kind, threadId: id, senderId: me, body }]);
  for (const m of thread.members) if (m !== me) await notify(m, "You have a new message.", thread.href);
}
