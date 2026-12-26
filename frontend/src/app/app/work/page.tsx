import type { JobList } from "@connora/backend/types";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Empty, PageHead } from "@/components/ui";
import { get } from "@/lib/api";
import { requireMe } from "@/lib/session";
import { workBadge } from "@/lib/status";

export const metadata: Metadata = { title: "My work" };

export default async function Work() {
  await requireMe();
  const jobs = await get<JobList>("/jobs");
  return (
    <>
      <PageHead title="My work">Jobs you&apos;re delivering and jobs you&apos;ve hired for.</PageHead>
      {jobs.length ? (
        <ul className="rows">
          {jobs.map((j) => (
            <li key={j.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div className="min-w-0">
                <Link href={`/app/work/${j.id}`} className="link wrap-anywhere">{j.title}</Link>
                <p className="text-soft">{j.hiring ? `Delivered by ${j.other}` : `For ${j.other}`}</p>
              </div>
              <Badge {...workBadge[j.status]} />
            </li>
          ))}
        </ul>
      ) : <Empty>A job appears here once a proposal is accepted. <Link href="/app/projects" className="link">Browse projects</Link></Empty>}
    </>
  );
}
