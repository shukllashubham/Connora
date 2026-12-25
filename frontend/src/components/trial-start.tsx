"use client";

import { useRouter } from "next/navigation";
import { home } from "@/content/home";
import { START_EMAIL } from "@/lib/start-email";

/** The first step of the trial. The email goes along in this browser only, never in the address of the next page. */
export function TrialStart() {
  const router = useRouter();
  return (
    <form action="/sign-up" className="trial-form" onSubmit={(e) => {
      e.preventDefault();
      sessionStorage.setItem(START_EMAIL, e.currentTarget.querySelector("input")!.value);
      router.push("/sign-up");
    }}>
      <label htmlFor="start-email">Email</label>
      <input id="start-email" type="email" autoComplete="email" placeholder="you@company.com" />
      <button className="cta start-cta">{home.trial}</button>
    </form>
  );
}
