"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { home } from "@/content/home";
import { isFree, saveStart, SIDES } from "@/lib/start";

/** The first step of the trial. The answers go along in this browser only, never in the address of the next page. */
export function TrialStart() {
  const router = useRouter();
  const [side, setSide] = useState("");
  return (
    <form action="/sign-up" className="trial-form" onSubmit={(e) => {
      e.preventDefault();
      saveStart(e.currentTarget.querySelector("input")!.value.trim(), side);
      router.push("/sign-up");
    }}>
      <div className="field">
        <label htmlFor="start-email">Email</label>
        <input id="start-email" type="email" autoComplete="email" placeholder="you@company.com" required />
      </div>
      <div className="field">
        <label htmlFor="start-side">What brings you to Connora?</label>
        <select id="start-side" required value={side} onChange={(e) => setSide(e.target.value)}>
          <option value="" disabled>Choose one</option>
          {Object.entries(SIDES).map(([value, { text }]) => <option key={value} value={value}>{text}</option>)}
        </select>
      </div>
      <button className="cta start-cta">{isFree(side) ? home.getFree : home.trialStart}</button>
      <p className="trial-next">{home.trialNext}</p>
    </form>
  );
}
