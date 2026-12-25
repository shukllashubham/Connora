"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { home } from "@/content/home";
import { Art } from "./art";
import { Brand } from "./brand";

const WIDE = "(min-width: 1100px)";

/** The six points across the top. Each opens a panel on hover, click or keyboard. On a phone they sit behind Menu. */
export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const pinned = useRef(false); // opened with a click, so moving the mouse away doesn't close it
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const root = useRef<HTMLElement>(null);

  function show(id: string | null, pin = false) {
    clearTimeout(timer.current);
    pinned.current = pin;
    setOpen(id);
  }
  function closeAll() { show(null); setMenu(false); }

  useEffect(() => {
    const outside = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) { setOpen(null); setMenu(false); } };
    const wide = window.matchMedia(WIDE);
    const reset = () => { setOpen(null); setMenu(false); };
    document.addEventListener("pointerdown", outside);
    wide.addEventListener("change", reset);
    return () => { document.removeEventListener("pointerdown", outside); wide.removeEventListener("change", reset); clearTimeout(timer.current); };
  }, []);

  const mouseOnWide = (e: React.PointerEvent) => e.pointerType === "mouse" && window.matchMedia(WIDE).matches;

  return (
    <header ref={root} className="sticky top-0 z-10 border-b border-line bg-white"
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        if (open) { root.current?.querySelector<HTMLElement>(`[aria-controls="panel-${open}"]`)?.focus(); show(null); }
        else setMenu(false);
      }}>
      <div className="mx-auto flex min-h-19 max-w-6xl items-center gap-2 px-5 sm:px-8">
        <Brand />
        <nav aria-label="What Connora does" className={`${menu ? "block" : "hidden"} absolute inset-x-0 top-full max-h-[calc(100dvh-76px)] overflow-y-auto border-b border-line bg-white min-[1100px]:static min-[1100px]:mx-auto min-[1100px]:block min-[1100px]:overflow-visible min-[1100px]:border-0`}>
          <ul className="divide-y divide-line min-[1100px]:flex min-[1100px]:divide-y-0">
            {home.points.map((p) => (
              <li key={p.id}
                onPointerEnter={(e) => {
                  if (!mouseOnWide(e)) return;
                  clearTimeout(timer.current);
                  if (open !== p.id) timer.current = setTimeout(() => show(p.id), 130);
                }}
                onPointerLeave={(e) => {
                  if (!mouseOnWide(e)) return;
                  clearTimeout(timer.current);
                  if (!pinned.current) timer.current = setTimeout(() => show(null), 220);
                }}>
                <button type="button" aria-expanded={open === p.id} aria-controls={`panel-${p.id}`}
                  onClick={() => (open === p.id && (pinned.current || !window.matchMedia(WIDE).matches) ? show(null) : show(p.id, true))}
                  className="flex w-full items-center justify-between px-5 py-4 text-left text-lg font-semibold after:text-brand after:content-['+'] aria-expanded:after:content-['−'] min-[1100px]:h-19 min-[1100px]:px-2.5 min-[1100px]:py-0 min-[1100px]:text-[15px] min-[1100px]:font-medium min-[1100px]:whitespace-nowrap min-[1100px]:text-soft min-[1100px]:after:content-none min-[1100px]:hover:text-ink min-[1100px]:aria-expanded:text-ink min-[1100px]:aria-expanded:shadow-[inset_0_-4px_0_var(--color-brand)] min-[1100px]:aria-expanded:after:content-none">
                  {p.nav}
                </button>
                <div id={`panel-${p.id}`} hidden={open !== p.id} className="bg-ink text-white min-[1100px]:absolute min-[1100px]:inset-x-0 min-[1100px]:top-full min-[1100px]:max-h-[calc(100dvh-76px)] min-[1100px]:overflow-y-auto min-[1100px]:shadow-xl">
                  <div className="mx-auto grid max-w-6xl items-center gap-x-16 gap-y-6 px-5 py-8 sm:px-8 min-[1100px]:min-h-95 min-[1100px]:grid-cols-[1.1fr_0.9fr]">
                    <div>
                      <p className="font-medium text-[#8fc3de]">{p.name}</p>
                      <h2 className="mt-2 max-w-[30ch] text-2xl sm:text-3xl">{p.promise}</h2>
                      {p.text.map((t) => <p key={t} className="mt-4 max-w-[62ch] text-white/80">{t}</p>)}
                      <Link href={signedIn ? "/app" : "/trial"} prefetch={false} onClick={closeAll} className="mt-6 inline-flex min-h-11 items-center rounded-[10px] bg-white px-5 font-medium text-ink hover:bg-wash">
                        {signedIn ? "Open Connora" : home.trial}
                      </Link>
                    </div>
                    {open === p.id && <Art name={p.id} className="art-dark order-first max-w-64 min-[1100px]:order-none min-[1100px]:max-w-none" />}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-1 sm:gap-2 min-[1100px]:ml-0">
          <button type="button" aria-expanded={menu} onClick={() => { if (menu) show(null); setMenu(!menu); }} className="min-h-11 px-2 font-medium min-[1100px]:hidden">{menu ? "Close" : "Menu"}</button>
          {signedIn ? <Link href="/app" className="btn px-4">Open Connora</Link> : (
            <>
              <Link href="/sign-in" className="flex min-h-11 items-center px-2 font-medium whitespace-nowrap">Log in</Link>
              <Link href="/trial" prefetch={false} className="btn hidden px-4 whitespace-nowrap sm:inline-flex">Start free trial</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
