import type { ProjectList, ProposalList } from "@connora/backend/types";
import { rupees, showDay } from "@connora/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Empty, PageHead, Pager, Search, Tabs } from "@/components/ui";
import { readList } from "@/lib/paging";
import { get, query } from "@/lib/api";
import { requireMe } from "@/lib/session";
import { projectBadge, proposalBadge } from "@/lib/status";

export const metadata: Metadata = { title: "Projects" };

export default async function Projects({ searchParams }: PageProps<"/app/projects">) {
  await requireMe();
  const { q, page, view } = readList(await searchParams, "open");
  const { rows, more } = view === "proposals" ? { rows: [], more: false } : await get<ProjectList>(`/projects${query({ q, page, view })}`);
  const sent = view === "proposals" ? await get<ProposalList>("/proposals") : [];
  return (
    <>
      <PageHead title="Projects" action={<Link href="/app/projects/new" className="btn">Post a project</Link>}>
        Work with clear deliverables, a budget and a deadline, paid per project or by the hour.
      </PageHead>
      <Tabs current={view} items={[
        { key: "open", label: "Open projects", href: "/app/projects" },
        { key: "mine", label: "Posted by me", href: "/app/projects?view=mine" },
        { key: "proposals", label: "My proposals", href: "/app/projects?view=proposals" },
      ]} />
      {view === "open" && <Search value={q} label="Search by skill or keyword" />}
      {view === "proposals" ? (
        sent.length ? <ul className="rows">{sent.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
            <Link href={`/app/projects/${s.projectId}`} className="link min-w-0 wrap-anywhere">{s.title}</Link>
            <Badge {...proposalBadge[s.status]} />
          </li>))}</ul> : <Empty>You haven&apos;t sent any proposals yet.</Empty>
      ) : rows.length ? (
        <ul className="rows">
          {rows.map((p) => (
            <li key={p.id} className="py-5">
              <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1">
                <h2 className="min-w-0 text-lg wrap-anywhere"><Link href={`/app/projects/${p.id}`} className="hover:text-brand">{p.title}</Link></h2>
                <p className="font-medium">{rupees(p.budgetMin)} to {rupees(p.budgetMax)}{p.pricing === "hourly" && " an hour"}</p>
              </div>
              <p className="mt-1 line-clamp-2 max-w-[75ch] text-soft wrap-anywhere">{p.description}</p>
              <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-soft">
                <span>Due {showDay(p.deadline)}</span><span className="wrap-anywhere">{p.skills.join(", ")}</span>
                {view === "mine" && <Badge {...projectBadge[p.status]} />}
              </p>
            </li>
          ))}
        </ul>
      ) : <Empty>{q ? "No open projects match that search." : view === "mine" ? "You haven't posted a project yet." : "There are no open projects right now. Post the first one."}</Empty>}
      <Pager page={page} more={more} params={{ q, view }} />
    </>
  );
}
