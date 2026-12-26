import type { ConnectionList, IntroList, MyConnections, WantedList } from "@connora/backend/types";
import { percent, rupees } from "@connora/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { closeWanted, offerIntro, setConnectionActive } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Badge, Empty, PageHead, Pager, Person, Search, Tabs } from "@/components/ui";
import { readList } from "@/lib/paging";
import { get, query } from "@/lib/api";
import { requireMe } from "@/lib/session";
import { introBadge } from "@/lib/status";

export const metadata: Metadata = { title: "Introductions" };

const about = {
  browse: "People that introducers on Connora can get you in front of. You pay when the meeting has happened.",
  wanted: "Who people want to meet. If you know someone who fits, offer an introduction.",
  mine: "Introductions you've asked for or are making.",
  connections: "People you can introduce. Their names stay private until they agree to a meeting.",
};
type View = keyof typeof about;

export default async function Introductions({ searchParams }: PageProps<"/app/introductions">) {
  await requireMe();
  const list = readList(await searchParams, "browse");
  const view: View = list.view in about ? (list.view as View) : "browse";
  return (
    <>
      <PageHead title="Introductions" action={
        <div className="flex flex-wrap gap-3">
          <Link href="/app/introductions/wanted" className="btn-quiet">Say who you want to meet</Link>
          <Link href="/app/introductions/connect" className="btn">Add a connection</Link>
        </div>}>{about[view]}</PageHead>
      <Tabs current={view} items={[
        { key: "browse", label: "Decision makers", href: "/app/introductions" },
        { key: "wanted", label: "Wanted", href: "/app/introductions?view=wanted" },
        { key: "mine", label: "My introductions", href: "/app/introductions?view=mine" },
        { key: "connections", label: "My connections", href: "/app/introductions?view=connections" },
      ]} />
      {view === "browse" ? <Browse {...list} /> : view === "wanted" ? <Wanted {...list} />
        : view === "mine" ? <Mine /> : <Connections />}
    </>
  );
}

type ListProps = { q?: string; page: number };

async function Browse({ q, page }: ListProps) {
  const { rows, more } = await get<ConnectionList>(`/connections${query({ q, page })}`);
  return (
    <>
      <Search value={q} label="Search by title, company, industry or region" />
      {rows.length ? (
        <ul className="rows">
          {rows.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-4 py-5">
              <div className="min-w-0 flex-1 basis-72">
                <h2 className="text-lg wrap-anywhere">{c.personTitle}, {c.company}</h2>
                <p className="text-soft">{c.industry}, {c.size} people, {c.region}</p>
                <p className="mt-1 text-soft">Introduced by <Person {...c.introducer} /></p>
              </div>
              <div className="sm:text-right">
                <p className="font-medium">{rupees(c.meetingFee)} per meeting</p>
                {c.dealBps > 0 && <p className="text-soft">plus {percent(c.dealBps)} of a deal you close</p>}
              </div>
              <Link href={`/app/introductions/request/${c.id}`} className="btn">Ask to meet</Link>
            </li>
          ))}
        </ul>
      ) : <Empty>{q ? "Nobody matches that search yet. " : "No connections are listed yet. "}
        <Link className="link" href="/app/introductions/wanted">Say who you want to meet</Link> and let introducers come to you.</Empty>}
      <Pager page={page} more={more} params={{ q }} />
    </>
  );
}

async function Wanted({ page }: ListProps) {
  const [{ rows, more }, mine] = await Promise.all([
    get<WantedList>(`/wanted${query({ page })}`), get<MyConnections>("/connections/mine").then((all) => all.filter((c) => c.active)),
  ]);
  if (!rows.length) return <Empty>Nobody has posted yet. <Link className="link" href="/app/introductions/wanted">Say who you want to meet</Link></Empty>;
  return (
    <>
      <ul className="rows">
        {rows.map((w) => (
          <li key={w.id} className="space-y-3 py-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0"><h2 className="text-lg wrap-anywhere">{w.target}</h2><p className="text-soft">{w.industry}, asked by <Person {...w.owner} /></p></div>
              <p className="font-medium">Up to {rupees(w.maxFee)}</p>
            </div>
            <p className="prose-text">{w.reason}</p>
            {w.mine ? <ActionForm action={closeWanted.bind(null, w.id)} submit="Take down" quiet /> : mine.length ? (
              <ActionForm action={offerIntro.bind(null, w.id)} submit="Offer introduction" className="flex flex-wrap items-center gap-3">
                <select name="connectionId" required aria-label="Which connection fits?" defaultValue="" className="input max-w-sm">
                  <option value="">Which connection fits?</option>
                  {mine.map((c) => <option key={c.id} value={c.id}>{c.personName}, {c.company} ({rupees(c.meetingFee)})</option>)}
                </select>
              </ActionForm>
            ) : <p className="text-soft"><Link className="link" href="/app/introductions/connect">Add a connection</Link> to offer an introduction.</p>}
          </li>
        ))}
      </ul>
      <Pager page={page} more={more} params={{ view: "wanted" }} />
    </>
  );
}

async function Mine() {
  const rows = await get<IntroList>("/intros");
  if (!rows.length) return <Empty>You don&apos;t have any introductions yet.</Empty>;
  return (
    <ul className="rows">
      {rows.map((i) => (
        <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div className="min-w-0">
            <Link href={`/app/introductions/${i.id}`} className="link wrap-anywhere">{i.personTitle}, {i.company}</Link>
            <p className="text-soft">{i.introducing ? `You're introducing ${i.other}` : `Through ${i.other}`}</p>
          </div>
          <Badge {...introBadge[i.status]} />
        </li>
      ))}
    </ul>
  );
}

async function Connections() {
  const rows = await get<MyConnections>("/connections/mine");
  if (!rows.length) return <Empty>You haven&apos;t listed anyone yet. <Link className="link" href="/app/introductions/connect">Add your first connection</Link></Empty>;
  return (
    <ul className="rows">
      {rows.map((c) => (
        <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div className="min-w-0"><p className="font-medium wrap-anywhere">{c.personName}</p><p className="text-soft">{c.personTitle}, {c.company}. {rupees(c.meetingFee)} per meeting{c.dealBps > 0 && `, ${percent(c.dealBps)} of deals`}</p></div>
          <ActionForm action={setConnectionActive.bind(null, c.id, !c.active)} submit={c.active ? "Stop listing" : "List again"} quiet />
        </li>
      ))}
    </ul>
  );
}
