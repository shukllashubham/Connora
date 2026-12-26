"use server";

import type { ThreadKind } from "@connora/backend/types";
import { SALES_ROLES, showTime } from "@connora/shared";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { send } from "@/lib/api";

export type ActionState = { error?: string; ok?: string; done?: number };
type S = ActionState;
type Answer = { id: string; added: number; name: string; paidUntil: string };
type Then = { to?: string | ((a: Answer) => string); ok?: string | ((a: Answer) => string) };

/** Sends one change to the backend, which checks it, then refreshes what's on screen. */
async function change(method: "POST" | "PUT" | "DELETE", path: string, body?: unknown, then: Then = {}): Promise<S> {
  const { data, error } = await send<Answer>(method, path, body);
  if (error) return { error };
  revalidatePath("/app", "layout");
  const say = (v: Then["to"]) => (typeof v === "function" ? v(data!) : v);
  const to = say(then.to);
  if (to) redirect(to);
  return { ok: say(then.ok), done: Date.now() };
}
const post = (path: string, body?: unknown, then?: Then) => change("POST", path, body, then);

/** A form as plain data. Names in `lists` may appear several times. */
function read(data: FormData, lists: string[] = []) {
  const all: Record<string, unknown> = Object.fromEntries(data);
  for (const name of lists) all[name] = data.getAll(name);
  return all;
}
const key = encodeURIComponent;

/* Profile */
export const saveProfile = async (first: boolean, _: S, data: FormData) =>
  change("PUT", "/me", read(data, ["goals"]), first ? { to: SALES_ROLES.some((r) => r === data.get("role")) ? "/app/leads" : "/app" } : { ok: "Saved." });
export const applyAsInvestor = async (_: S, data: FormData) => post("/me/investor", read(data));
export const reviewInvestor = async (id: string, approve: boolean) => post(`/admin/investors/${key(id)}`, { approve });

export const requestPricing = async (_: S, data: FormData) =>
  post("/pricing-requests", read(data), { ok: "Thank you. We've got your request and will email you about pricing." });

export const recordPayment = async (_: S, data: FormData) => post("/admin/payments", read(data), {
  ok: (a) => `Recorded. ${a.name} is paid until ${showTime(a.paidUntil)}.`,
});
export const deletePerson = async (_: S, data: FormData) => post("/admin/people/delete", read(data), { ok: "Deleted." });

/* Projects */
export const createProject = async (_: S, data: FormData) => post("/projects", read(data), { to: (a) => `/app/projects/${a.id}` });
export const closeProject = async (id: string) => post(`/projects/${key(id)}/close`);
export const sendProposal = async (id: string, _: S, data: FormData) => post(`/projects/${key(id)}/proposals`, read(data, ["amounts"]));
export const withdrawProposal = async (id: string) => post(`/proposals/${key(id)}/withdraw`);
export const acceptProposal = async (id: string) => post(`/proposals/${key(id)}/accept`, undefined, { to: (a) => `/app/work/${a.id}` });
export const declineProposal = async (id: string) => post(`/proposals/${key(id)}/decline`);
export const submitWork = async (id: string, _: S, data: FormData) => post(`/milestones/${key(id)}/submit`, read(data));
export const approveWork = async (id: string) => post(`/milestones/${key(id)}/review`, { approve: true });
export const askForChanges = async (id: string, _: S, data: FormData) => post(`/milestones/${key(id)}/review`, { ...read(data), approve: false });
export const logTime = async (id: string, _: S, data: FormData) => post(`/jobs/${key(id)}/time`, read(data));
export const reviewTime = async (id: string, approve: boolean) => post(`/time/${key(id)}/review`, { approve });
export const finishWork = async (id: string) => post(`/jobs/${key(id)}/finish`);

/* Introductions */
export const addConnection = async (_: S, data: FormData) => post("/connections", read(data), { to: "/app/introductions?view=connections" });
export const setConnectionActive = async (id: string, active: boolean) => post(`/connections/${key(id)}/active`, { active });
export const postWanted = async (_: S, data: FormData) => post("/wanted", read(data), { to: "/app/introductions?view=wanted" });
export const closeWanted = async (id: string) => post(`/wanted/${key(id)}/close`);
const toIntro = { to: (a: Answer) => `/app/introductions/${a.id}` };
export const requestIntro = async (id: string, _: S, data: FormData) => post(`/connections/${key(id)}/request`, read(data), toIntro);
export const offerIntro = async (id: string, _: S, data: FormData) => post(`/wanted/${key(id)}/offer`, read(data), toIntro);
export const acceptOffer = async (id: string) => post(`/intros/${key(id)}/accept-offer`);
export const acceptRequest = async (id: string) => post(`/intros/${key(id)}/accept`);
export const declineIntro = async (id: string) => post(`/intros/${key(id)}/decline`);
export const cancelIntro = async (id: string) => post(`/intros/${key(id)}/cancel`);
export const scheduleIntro = async (id: string, _: S, data: FormData) => post(`/intros/${key(id)}/schedule`, read(data));
export const markHeld = async (id: string) => post(`/intros/${key(id)}/held`);
export const confirmHeld = async (id: string) => post(`/intros/${key(id)}/confirm`);
export const disputeIntro = async (id: string, _: S, data: FormData) => post(`/intros/${key(id)}/dispute`, read(data));
export const resolveDispute = async (id: string, happened: boolean) => post(`/admin/disputes/${key(id)}`, { approve: happened });
export const reportDeal = async (id: string, _: S, data: FormData) => post(`/intros/${key(id)}/deals`, read(data));

/* GTM intelligence */
export const savePlan = async (_: S, data: FormData) =>
  change("PUT", "/plan", read(data, ["industries", "sizes", "regions"]), { to: "/app/leads" });
export const addAccount = async (_: S, data: FormData) => post("/accounts", read(data), { to: "/app/leads?view=accounts" });
export const updateAccount = async (id: string, _: S, data: FormData) => change("PUT", `/accounts/${key(id)}`, read(data), { ok: "Saved." });
export const researchAccount = async (id: string) => post(`/accounts/${key(id)}/research`);
export const deleteAccount = async (id: string) => change("DELETE", `/accounts/${key(id)}`, undefined, { to: "/app/leads?view=accounts" });
export async function importAccounts(_: S, data: FormData): Promise<S> {
  const file = data.get("file");
  if (!(file instanceof File) || !file.size) return { error: "Choose a CSV file." };
  if (file.size > 800_000) return { error: "The file is larger than 800 KB. Split it and import the parts." };
  return post("/accounts/import", { csv: await file.text() }, { ok: (a) => `Added ${a.added} ${a.added === 1 ? "account" : "accounts"}.` });
}
export const setLeadStatus = async (id: string, status: "new" | "working" | "won" | "dismissed") => post(`/leads/${key(id)}/status`, { status });

export const setLike = async (sourceId: string, liked: boolean) => post(`/prospects/${key(sourceId)}/like`, { liked });
export const setLinkedinStatus = async (id: string, status: "none" | "sent" | "connected") => post(`/accounts/${key(id)}/linkedin`, { status });
export const takeSuggestions = async (_: S, data: FormData) => post("/plan/suggestions", { keys: data.getAll("keys") }, { ok: "Your ideal customer is updated." });

/* Funding */
export const postFunding = async (_: S, data: FormData) => post("/funding", read(data), { to: (a) => `/app/funding/${a.id}` });
export const closeFunding = async (id: string) => post(`/funding/${key(id)}/close`);
export const showInterest = async (id: string, _: S, data: FormData) => post(`/funding/${key(id)}/interest`, read(data));
export const answerInterest = async (id: string, approve: boolean) => post(`/interests/${key(id)}/answer`, { approve });

/* Money, messages, notifications */
export const markSent = async (id: string) => post(`/charges/${key(id)}/sent`);
export const markReceived = async (id: string) => post(`/charges/${key(id)}/received`);
export const markMissing = async (id: string) => post(`/charges/${key(id)}/missing`);
export const postMessage = async (kind: ThreadKind, id: string, _: S, data: FormData) => post(`/threads/${kind}/${key(id)}`, read(data));
export const readAll = async () => post("/notifications/read");
