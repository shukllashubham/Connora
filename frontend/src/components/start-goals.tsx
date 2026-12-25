"use client";

import { useEffect } from "react";
import { forgetSide, SIDES, startSide } from "@/lib/start";

/** Ticks the goals that match what someone answered on the home page. They can change them before saving. */
export function StartGoals() {
  useEffect(() => {
    const side = startSide();
    if (side && side in SIDES) for (const goal of SIDES[side as keyof typeof SIDES].goals) {
      const box = document.querySelector<HTMLInputElement>(`input[name="goals"][value="${goal}"]`);
      if (box) box.checked = true;
    }
    forgetSide();
  }, []);
  return null;
}
