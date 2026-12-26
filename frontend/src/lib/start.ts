import type { Goal } from "@connora/shared";

/**
 * What someone answered on the home page, kept in their own browser until sign-up and the first profile use it.
 * The email lasts only for this tab. The answer is kept longer, because the confirmation link opens a new tab.
 */
const EMAIL = "connora:email", SIDE = "connora:side";

/** Each answer on the home page, and the goals it ticks on the first profile. */
export const SIDES = {
  business: { text: "I'm building or growing a business", goals: ["gtm", "hire"] },
  sales: { text: "I'm an account executive or in sales", goals: ["gtm", "sell"] },
  introducer: { text: "I can make introductions", goals: ["introduce"] },
  talent: { text: "I'm looking for project work", goals: ["work"] },
  investor: { text: "I invest", goals: ["invest"] },
  both: { text: "More than one", goals: [] },
} as const satisfies Record<string, { text: string; goals: readonly Goal[] }>;

// Browsers can block storage. Then people just type these again.
const quietly = <T>(run: () => T) => { try { return run(); } catch { return null; } };

export const isFree = (side: string | null) => side === "talent" || side === "introducer";
export const saveStart = (email: string, side: string) => quietly(() => { sessionStorage.setItem(EMAIL, email); localStorage.setItem(SIDE, side); });
export const startSide = () => quietly(() => localStorage.getItem(SIDE));
export const takeEmail = () => quietly(() => { const email = sessionStorage.getItem(EMAIL); sessionStorage.removeItem(EMAIL); return email; }) ?? "";
export const forgetSide = () => quietly(() => localStorage.removeItem(SIDE));
