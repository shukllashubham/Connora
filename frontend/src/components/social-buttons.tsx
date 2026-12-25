"use client";

import "@fontsource/google-sans/latin-500.css";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export type Provider = "google" | "linkedin";

// The providers' own marks. Their brand rules don't allow changing the colours or shapes.
export const icons: Record<Provider, React.ReactNode> = {
  google: (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  ),
  linkedin: (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      <path fill="#0A66C2" d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
    </svg>
  ),
};
const names: Record<Provider, string> = { google: "Google", linkedin: "LinkedIn" };

/** One click goes straight to the provider. The same buttons log people in and create new accounts. */
export function SocialButtons({ providers, onError }: { providers: Provider[]; onError: (message: string) => void }) {
  const [busy, setBusy] = useState<Provider | null>(null);
  if (!providers.length) return null;
  async function go(provider: Provider) {
    setBusy(provider);
    const { error } = await authClient.signIn.social({ provider, callbackURL: "/app", errorCallbackURL: "/sign-in" }).catch(() => ({ error: true }));
    if (error) { setBusy(null); onError(`We couldn't open ${names[provider]}. Try again in a moment.`); }
  }
  return (
    <>
      <div className="mt-6 grid gap-3">
        {providers.map((p) => (
          <button key={p} type="button" onClick={() => go(p)} disabled={busy !== null}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2.5 rounded-[10px] border border-[#747775] bg-white px-3 font-['Google_Sans',sans-serif] text-sm font-medium text-[#1f1f1f] transition-colors hover:bg-[#f2f2f2] disabled:opacity-60">
            {icons[p]}{busy === p ? `Opening ${names[p]}…` : `Continue with ${names[p]}`}
          </button>
        ))}
      </div>
      <p className="mt-5 flex items-center gap-3 text-sm text-soft before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">or use your email</p>
    </>
  );
}

/** Why a trip to Google or LinkedIn didn't end in an account. */
export const signInProblem = (code: string) =>
  code === "access_denied" || code === "user_cancelled_login" || code === "user_cancelled_authorize" ? "You cancelled before finishing. Try again, or use your email."
  : code === "unable_to_link_account" || code === "account_not_linked" ? "You already have an account with that email. Log in with your password, or use Forgot your password."
  : code === "email_not_found" ? "That account didn't share an email address. Use your email and a password instead."
  : "That sign-in didn't finish. Try again, or use your email.";
