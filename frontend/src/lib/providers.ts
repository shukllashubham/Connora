import "server-only";
import { connection } from "next/server";
import type { Provider } from "@/components/social-buttons";

/** The sign-in buttons to show: only those whose keys are set, read when the page is opened. */
export async function signInProviders(): Promise<Provider[]> {
  await connection();
  return [...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET ? ["google" as const] : []), ...(process.env.LINKEDIN_CLIENT_ID && process.env.LINKEDIN_CLIENT_SECRET ? ["linkedin" as const] : [])];
}
