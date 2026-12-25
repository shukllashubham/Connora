import type { AccountList, LeadList, PlanAnswer } from "@connora/backend/types";
import { isActive, MONTHLY_PRICE, rupees } from "@connora/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { importAccounts, setLeadStatus } from "@/app/actions";
import { IcpSuggestions } from "@/components/icp-suggestions";
import { LikeButtons } from "@/components/like-buttons";
import { ActionForm } from "@/components/action-form";
import { Badge, Empty, Facts, Outside, PageHead, Section, Tabs } from "@/components/ui";
import { readList } from "@/lib/paging";
import { get, query } from "@/lib/api";
import { requireMe } from "@/lib/session";

export const metadata: Metadata = { title: "GTM intelligence" };

export default async function Leads({ searchParams }: PageProps<"/app/leads">) {
  await requireMe();
  const { view } = readList(await searchParams, "today");
  const { plan } = await get<PlanAnswer>("/plan");
  return (
    <>
      <PageHead title="GTM intelligence" action={<Link href="/app/leads/accounts/new" className="btn-quiet">Add an account</Link>}>
        Up to ten new leads a day that fit your ideal customer, from the people introducers can reach and your own accounts.
      </PageHead>
      <Tabs current={view} items={[
        { key: "today", label: "Today", href: "/app/leads" }, { key: "working", label: "Working on", href: "/app/leads?view=working" },
        { key: "accounts", label: "My accounts", href: "/app/leads?view=accounts" }, { key: "plan", label: "Go-to-market plan", href: "/app/leads?view=plan" },
      ]} />
      {view === "accounts" ? <Accounts />
        : !plan ? <Empty><p>Tell us what you sell and who buys it, and we&apos;ll match leads to it.</p><Link href="/app/leads/plan" className="btn mt-4">Write your plan</Link></Empty>
        : view === "plan" ? <Plan value={plan} /> : <>{view === "today" && <IcpSuggestions plan={plan} />}<List view={view} /></>}
    </>
  );
}

async function List({ view }: { view: string }) {
  const working = view === "working";
  const rows = await get<LeadList>(`/leads${query({ view })}`);
  const paused = !isActive((await requireMe()).profile);
  if (!rows.length) return <Empty>{working ? "Leads you start working on are kept here." : paused ? `New leads stop when the free trial ends. They cost ${rupees(MONTHLY_PRICE)} a month, along with hiring and asking for introductions.` : "You've seen every lead that fits your plan today. Add accounts, or widen your plan to match more."}</Empty>;
  return (
    <ul className="rows">
      {rows.map((l) => (
        <li key={l.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 py-5">
          <p className="w-20 font-display text-2xl font-semibold tabular-nums">{l.score}%<span className="block font-sans text-sm font-normal text-soft">fit</span></p>
          <div className="min-w-0 flex-1 basis-64">
            <h2 className="text-lg wrap-anywhere">{l.connection ? `${l.connection.personTitle}, ${l.connection.company}` : l.account!.company}</h2>
            <p className="text-soft">Matches {l.reasons.join(", ")}</p>
            {l.connection ? <p className="text-soft">An introducer can arrange this for {rupees(l.connection.meetingFee)}</p>
              : <p className="text-soft">From your accounts{l.account!.contactName && `. Talk to ${l.account!.contactName}`}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {l.connection ? <Link className="btn" href={`/app/introductions/request/${l.connection.id}`}>Ask to meet</Link> : <Link className="btn" href={`/app/leads/accounts/${l.account!.id}`}>Open account</Link>}
            {l.status === "new" && <><ActionForm action={setLeadStatus.bind(null, l.id, "working")} submit="Work on it" quiet /><LikeButtons id={l.sourceId} liked={l.liked || null} /></>}
            {l.status === "working" && <><ActionForm action={setLeadStatus.bind(null, l.id, "won")} submit="Won" quiet /><ActionForm action={setLeadStatus.bind(null, l.id, "dismissed")} submit="Drop" quiet /></>}
            {l.status === "won" && <Badge tone="good">Won</Badge>}
          </div>
        </li>
      ))}
    </ul>
  );
}

async function Accounts() {
  const rows = await get<AccountList>("/accounts");
  return (
    <>
      {rows.length ? (
        <ul className="rows">
          {rows.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div className="min-w-0"><Link href={`/app/leads/accounts/${t.id}`} className="link wrap-anywhere">{t.company}</Link>
                <p className="text-soft">{[t.industry, t.size && `${t.size} people`, t.region].filter(Boolean).join(", ")} {t.website && <Outside href={t.website}>Website</Outside>}</p></div>
              {t.fit !== null && <p className="font-medium tabular-nums">{t.fit}% fit</p>}
            </li>
          ))}
        </ul>
      ) : <Empty>Add the companies you want to win. With a plan in place, they&apos;re ranked by fit.</Empty>}
      <Section title="Import a list" note={"A CSV file whose first row names the columns: company, website, industry, size, region, contact name, contact title, contact city, contact linkedin. Only company is required."}>
        <ActionForm action={importAccounts} submit="Import" className="flex max-w-2xl flex-wrap items-center gap-3">
          <input type="file" name="file" accept=".csv,text/csv" required aria-label="CSV file" className="input max-w-sm" />
        </ActionForm>
      </Section>
    </>
  );
}

function Plan({ value: p }: { value: NonNullable<PlanAnswer["plan"]> }) {
  const any = (v: string[]) => v.join(", ") || "Any";
  return (
    <>
      <IcpSuggestions plan={p} />
      <Facts items={[["Industries", any(p.industries)], ["Company size", any(p.sizes)], ["Regions", any(p.regions)], ["Decision makers", any(p.titles)]]} />
      {([["What you sell", p.offer], ["The problem you solve", p.problem], ["Proof", p.proof], ["How you'll reach them", p.channels]] as const)
        .filter(([, v]) => v).map(([k, v]) => <Section key={k} title={k}><p className="prose-text">{v}</p></Section>)}
      <Link href="/app/leads/plan" className="btn mt-8">Edit plan</Link>
    </>
  );
}
