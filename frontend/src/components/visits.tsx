"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

/** Counts public pages only. Anything after ? or # is dropped, because /reset carries a secret there. */
export function countVisit(event: BeforeSendEvent): BeforeSendEvent | null {
  const { origin, pathname } = new URL(event.url);
  return /^\/app(\/|$)/.test(pathname) ? null : { ...event, url: origin + pathname };
}

export const Visits = () => <Analytics beforeSend={countVisit} />;
