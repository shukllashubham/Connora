import type { HomeItems } from "@connora/backend/types";
import { GOALS, type Goal } from "@connora/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHead, Section } from "@/components/ui";
import { get } from "@/lib/api";
import { requireMe } from "@/lib/session";

export const metadata: Metadata = { title: "Home" };

const starts: Record<Goal, { href: string; label: string; text: string }> = {
  gtm: { href: "/app/leads", label: "Find target accounts", text: "Describe your ideal customer and get up to ten matching prospects a day, with account notes." },
  sell: { href: "/app/introductions", label: "Meet a decision maker", text: "Browse the people introducers can reach, or say who you want to meet." },
  introduce: { href: "/app/introductions/connect", label: "Add a connection", text: "List someone you can introduce and set your commission." },
  hire: { href: "/app/projects/new", label: "Post a project", text: "Describe the deliverables, budget and deadline." },
  work: { href: "/app/projects", label: "Find a project", text: "Browse open work and send a proposal." },
  raise: { href: "/app/funding/new", label: "Post a funding request", text: "Show your product to approved investors." },
  invest: { href: "/app/funding", label: "Read funding requests", text: "Apply for access, then talk to founders directly." },
};

export default async function Home() {
  const me = await requireMe();
  const items = await get<HomeItems>("/home");
  const goals = (Object.keys(GOALS) as Goal[]).sort((a, b) => Number(me.profile.goals.includes(b)) - Number(me.profile.goals.includes(a)));
  return (
    <>
      <PageHead title={`Hello, ${me.name}`} />
      <Section title="Waiting on you">
        {items.length ? (
          <ul className="rows">
            {items.map((i) => (
              <li key={i.href + i.text}><Link href={i.href} className="flex min-h-14 items-center justify-between gap-4 py-3 font-medium hover:text-brand">
                <span className="min-w-0 wrap-anywhere">{i.text}</span><span aria-hidden="true">→</span></Link></li>
            ))}
          </ul>
        ) : <Empty>Nothing needs you right now.</Empty>}
      </Section>
      <Section title="Start something">
        <ul className="rows">
          {goals.map((g) => (
            <li key={g} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
              <p className="max-w-[55ch] min-w-0 text-soft">{starts[g].text}</p>
              <Link href={starts[g].href} className="btn-quiet">{starts[g].label}</Link>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}
