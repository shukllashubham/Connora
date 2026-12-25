"use client";

import { useRouter } from "next/navigation";
import { home } from "@/content/home";
import { START_EMAIL } from "@/lib/start-email";

/** The first step of the trial. The email goes along in this browser only, never in the address of the next page. */
export function TrialStart() {
  const router = useRouter();
  return (
    <form action="/sign-up" onSubmit={(e) => {
      e.preventDefault();
      sessionStorage.setItem(START_EMAIL, e.currentTarget.querySelector("input")!.value);
      router.push("/sign-up");
    }}>
      <h2><label htmlFor="start-email">{home.trialTitle}</label></h2>
      <div className="trial-row">
        <input id="start-email" type="email" autoComplete="email" placeholder="you@company.com" required className="input" />
        <button className="cta">{home.trial}</button>
      </div>
    </form>
  );
}
