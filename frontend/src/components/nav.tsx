"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  ["/app", "Home"], ["/app/introductions", "Introductions"], ["/app/projects", "Projects"], ["/app/work", "My work"],
  ["/app/leads", "GTM intelligence"], ["/app/funding", "Funding"], ["/app/money", "Money"],
] as const;

export function Nav({ admin }: { admin: boolean }) {
  const path = usePathname();
  const all = admin ? [...items, ["/app/admin", "Admin"] as const] : items;
  return (
    <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-3 pb-2 lg:flex-col lg:px-4 lg:pb-0">
      {all.map(([href, label]) => {
        const on = href === "/app" ? path === href : path.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={on ? "page" : undefined}
            className="flex min-h-11 shrink-0 items-center rounded-[10px] px-3 font-medium text-soft hover:text-ink aria-[current=page]:bg-white aria-[current=page]:text-ink">
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
