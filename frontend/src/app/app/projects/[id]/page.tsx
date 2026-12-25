import type { ProjectPage } from "@connora/backend/types";
import { percent, PLATFORM_BPS, rupees, showDay } from "@connora/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { acceptProposal, closeProject, declineProposal, sendProposal, withdrawProposal } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Area, Badge, Empty, Facts, Field, PageHead, Person, Section } from "@/components/ui";
import { get } from "@/lib/api";
import { requireMe } from "@/lib/session";
import { projectBadge, proposalBadge } from "@/lib/status";

export const metadata: Metadata = { title: "Project" };

export default async function Project({ params }: PageProps<"/app/projects/[id]">) {
  await requireMe();
  const { id } = await params;
  const p = await get<ProjectPage>(`/projects/${encodeURIComponent(id)}`);
  const { mine } = p;
  const myProposal = mine ? undefined : p.proposals[0];
  const hourly = p.pricing === "hourly";
  const total = (amounts: number[]) => amounts.reduce((a, b) => a + b, 0);
  const canPropose = !mine && p.status === "open" && (!myProposal || myProposal.status === "submitted" || myProposal.status === "withdrawn");

  return (
    <>
      <PageHead title={p.title} action={mine && p.status === "open"
        ? <ActionForm action={closeProject.bind(null, id)} submit="Close project" quiet /> : p.jobId ? <Link className="btn" href={`/app/work/${p.jobId}`}>Open the job</Link> : undefined}>
        <Badge {...projectBadge[p.status]} /> Posted by <Person {...p.owner} />
      </PageHead>
      <Facts items={[
        ["Budget", `${rupees(p.budgetMin)} to ${rupees(p.budgetMax)}${hourly ? " an hour" : ""}`],
        ["Payment", hourly ? "By the hour" : "Per deliverable"], ["Deadline", showDay(p.deadline)],
        ...(p.skills.length ? [["Skills", p.skills.join(", ")] as [string, string]] : []),
      ]} />
      <Section title="What's needed"><p className="prose-text">{p.description}</p></Section>
      <Section title="Deliverables"><ul className="list-disc space-y-1 pl-5">{p.deliverables.map((d, i) => <li key={i} className="wrap-anywhere">{d}</li>)}</ul></Section>

      {mine && (
        <Section title="Proposals">
          {p.proposals.length > 0 ? (
            <ul className="rows">
              {p.proposals.map((x) => (
                <li key={x.id} className="space-y-3 py-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0"><Person {...x.freelancer} /><p className="text-soft">{x.freelancer.headline}</p></div>
                    <p className="font-medium">{rupees(total(x.amounts))}{hourly && " an hour"}, {x.days} {x.days === 1 ? "day" : "days"}</p>
                  </div>
                  <p className="prose-text">{x.note}</p>
                  {!hourly && x.amounts.length > 1 && <ul className="text-soft">{p.deliverables.map((d, i) => <li key={i} className="wrap-anywhere">{d}: {rupees(x.amounts[i]!)}</li>)}</ul>}
                  {p.status === "open" && x.status === "submitted" ? (
                    <div className="flex flex-wrap gap-3">
                      <ActionForm action={acceptProposal.bind(null, x.id)} submit={`Hire ${x.freelancer.name}`} />
                      <ActionForm action={declineProposal.bind(null, x.id)} submit="Decline" quiet />
                    </div>
                  ) : <Badge {...proposalBadge[x.status]} />}
                </li>
              ))}
            </ul>
          ) : <Empty>No proposals yet. We&apos;ll notify you when one arrives.</Empty>}
        </Section>
      )}

      {myProposal && (
        <Section title="Your proposal">
          <p className="mb-3"><Badge {...proposalBadge[myProposal.status]} /> {rupees(total(myProposal.amounts))}{hourly && " an hour"}, {myProposal.days} {myProposal.days === 1 ? "day" : "days"}</p>
          {myProposal.status === "submitted" && <ActionForm action={withdrawProposal.bind(null, myProposal.id)} submit="Withdraw proposal" quiet />}
        </Section>
      )}
      {canPropose && (
        <Section title={myProposal ? "Update your proposal" : "Send a proposal"}
          note={`Connora keeps ${percent(hourly ? PLATFORM_BPS.time : PLATFORM_BPS.milestone)} of what the client pays, so include it in your price.`}>
          <ActionForm action={sendProposal.bind(null, id)} submit={myProposal ? "Save changes" : "Send proposal"} className="max-w-2xl space-y-6">
            <Area label="Why you're right for this" name="note" required minLength={30} rows={6} defaultValue={myProposal?.note} />
            {(hourly ? ["Your hourly rate in ₹"] : p.deliverables.map((d) => `${d}, in ₹`)).map((label, i) => (
              <label key={i} className="block font-medium wrap-anywhere">{label}
                <input name="amounts" required inputMode="decimal" className="input mt-1.5 font-normal" defaultValue={myProposal ? myProposal.amounts[i]! / 100 : ""} />
              </label>
            ))}
            <Field label="Days you need" name="days" type="number" min={1} max={730} required defaultValue={myProposal?.days} />
          </ActionForm>
        </Section>
      )}
    </>
  );
}
