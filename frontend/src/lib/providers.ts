import "server-only";
import { connection } from "next/server";
import type { Provider } from "@/components/social-buttons";

/** The sign-in buttons to show: only those whose keys are set and that aren't hidden, read when the page is opened. */
export async function signInProviders(): Promise<Provider[]> {
  await connection();
  const { env } = process, hidden = (env.HIDDEN_SIGN_IN ?? "").split(",");
  const ready: Record<Provider, boolean> = { google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET), linkedin: Boolean(env.LINKEDIN_CLIENT_ID && env.LINKEDIN_CLIENT_SECRET) };
  return (["google", "linkedin"] as const).filter((p) => ready[p] && !hidden.includes(p));
}
