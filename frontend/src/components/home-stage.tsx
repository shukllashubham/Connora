"use client";

import { useEffect, useRef } from "react";
import { play } from "./home-play";

/** Holds the home page and brings its examples to life once it is on screen. */
export function HomeStage({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const home = root.current!;
    home.classList.add("is-live"); // sections slide in only when there is script to bring them in
    const stop = play(home);
    return () => { stop(); home.classList.remove("is-live"); };
  }, []);
  return <main ref={root} className="home" data-theme="white">{children}</main>;
}
