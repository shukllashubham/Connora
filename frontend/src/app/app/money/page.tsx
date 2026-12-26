import type { Money } from "@connora/backend/types";
import { rupees } from "@connora/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { markMissing, markReceived, markSent } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Badge, Empty, PageHead, Section } from "@/components/ui";
import { get } from "@/lib/api";
import { requireMe } from "@/lib/session";
import { chargeBadge } from "@/lib/status";

export const metadata: Metadata = { title: "Money" };

export default async function MoneyPage() {
  await requireMe();
  const { earning, paying } = await get<Money>("/charges");
  type Row = Money["earning"][number];
  const sum = (list: Row[]) => rupees(list.reduce((n, c) => n + c.amount, 0));
  const totals = [
    ["You've received", sum(earning.filter((c) => c.status === "settled"))],
    ["Coming to you", sum(earning.filter((c) => c.status !== "settled"))],
    ["You owe", sum(paying.filter((c) => c.status === "due"))],
  ];
  return (
    <>
      <PageHead title="Money">Connora doesn&apos;t handle payments yet. Pay each other directly, then record it here.</PageHead>
      <dl className="grid gap-6 border-y border-line py-6 sm:grid-cols-3">
        {totals.map(([k, v]) => <div key={k}><dt className="text-soft">{k}</dt><dd className="font-display text-3xl font-semibold tabular-nums">{v}</dd></div>)}
      </dl>
      <Section title="Earnings" note="Connora's share is recorded with each amount. We'll invoice it separately until payments run through Connora.">
        {earning.length ? <ul className="rows">{earning.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div className="min-w-0"><p className="wrap-anywhere"><span className="font-medium tabular-nums">{rupees(c.amount)}</span> for <Link className="link" href={c.href}>{c.label}</Link></p>
              <p className="text-soft">From {c.other}. Connora&apos;s share: {rupees(c.platformFee)}</p></div>
            {c.status === "sent" ? <div className="flex flex-wrap gap-3"><ActionForm action={markReceived.bind(null, c.id)} submit="I received it" /><ActionForm action={markMissing.bind(null, c.id)} submit="Not yet" quiet /></div>
              : <Badge {...(c.status === "due" ? { tone: "wait" as const, children: "Owed to you" } : chargeBadge.settled)} />}
          </li>))}</ul> : <Empty>Approved work and confirmed introductions show up here.</Empty>}
      </Section>
      <Section title="Payments">
        {paying.length ? <ul className="rows">{paying.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div className="min-w-0"><p className="wrap-anywhere"><span className="font-medium tabular-nums">{rupees(c.amount)}</span> for <Link className="link" href={c.href}>{c.label}</Link></p><p className="text-soft">To {c.other}</p></div>
            {c.status === "due" ? <ActionForm action={markSent.bind(null, c.id)} submit="I've paid this" /> : <Badge {...chargeBadge[c.status]} />}
          </li>))}</ul> : <Empty>You don&apos;t owe anyone anything.</Empty>}
      </Section>
    </>
  );
}
