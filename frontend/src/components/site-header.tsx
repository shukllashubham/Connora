"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { home } from "@/content/home";

/** Follows the page: it highlights the section on screen and takes its colours. The links work without this too. */
export function SiteHeader({ signedIn, brand }: { signedIn: boolean; brand: React.ReactNode }) {
  const [current, setCurrent] = useState<{ id: string; theme: string }>({ id: "", theme: "white" });
  const [menu, setMenu] = useState(false);
  const root = useRef<HTMLElement>(null);
  const here = home.points.find((p) => p.id === current.id);

  useEffect(() => {
    let queued = 0;
    const update = () => {
      queued = 0;
      const sections = [...document.querySelectorAll<HTMLElement>("main > section")];
      let now = sections[0];
      for (const s of sections) {
        const box = s.getBoundingClientRect();
        if (box.top <= innerHeight * 0.4) now = s;
        if (box.top < innerHeight * 0.7 && box.bottom > 0) s.classList.add("is-in");
      }
      const [id, theme] = [now?.id ?? "", now?.dataset.theme ?? "white"];
      setCurrent((c) => (c.id === id && c.theme === theme ? c : { id, theme }));
    };
    const queue = () => { queued ||= requestAnimationFrame(update); };
    const outside = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setMenu(false); };
    update();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    document.addEventListener("pointerdown", outside);
    return () => {
      cancelAnimationFrame(queued);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      document.removeEventListener("pointerdown", outside);
    };
  }, []);

  const action = "inline-flex min-h-11 items-center rounded-[10px] px-3 font-medium whitespace-nowrap transition-colors sm:px-4";
  const solid = current.theme === "ink" ? "bg-white text-ink" : "bg-ink text-white hover:bg-brand";
  return (
    <header ref={root} data-theme={current.theme} className="sticky top-0 z-10 border-b border-(--rule)"
      onKeyDown={(e) => { if (e.key === "Escape") setMenu(false); }}>
      <div className="mx-auto flex min-h-19 max-w-310 items-center gap-2 px-5 text-(--fg) sm:px-8">
        <div className={here ? "max-sm:hidden" : ""}>{brand}</div>
        {here && <span aria-hidden="true" className="min-w-0 truncate font-display font-semibold sm:hidden">{here.nav}</span>}
        <nav id="points" aria-label="What Connora does"
          className={`${menu ? "block" : "hidden"} absolute inset-x-0 top-full max-h-[calc(100dvh-76px)] overflow-y-auto border-b border-(--rule) bg-(--bg) lg:static lg:mx-auto lg:block lg:overflow-visible lg:border-0 lg:bg-transparent`}>
          <ul className="divide-y divide-(--rule) lg:flex lg:divide-y-0">
            {home.points.map((p) => (
              <li key={p.id}>
                <a href={`#${p.id}`} aria-current={p.id === current.id ? "true" : undefined} onClick={() => setMenu(false)}
                  className="block px-5 py-4 text-lg font-semibold aria-[current]:shadow-[inset_4px_0_0_var(--mark)] lg:flex lg:h-19 lg:items-center lg:px-3 lg:py-0 lg:text-[15px] lg:font-medium lg:whitespace-nowrap lg:text-(--text) lg:hover:text-(--fg) lg:aria-[current]:text-(--fg) lg:aria-[current]:shadow-[inset_0_-3px_0_var(--mark)]">
                  {p.nav}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-1 lg:ml-0">
          <button type="button" aria-expanded={menu} aria-controls="points" onClick={() => setMenu(!menu)} className="min-h-11 px-2 font-medium lg:hidden">{menu ? "Close" : "Menu"}</button>
          {signedIn ? <Link href="/app" className={`${action} ${solid}`}>Open Connora</Link> : (
            <>
              <Link href="/sign-in" className="flex min-h-11 items-center rounded-[10px] px-2 font-semibold whitespace-nowrap underline-offset-4 hover:underline sm:px-4">Login</Link>
              <Link href="/sign-up" className={`${action} ${solid}`}>Free trial</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
