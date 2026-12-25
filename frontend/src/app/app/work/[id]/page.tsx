import type { JobPage } from "@connora/backend/types";
import { rupees, showDay, today } from "@connora/shared";
import type { Metadata } from "next";
import { approveWork, askForChanges, finishWork, logTime, reviewTime, submitWork } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Thread } from "@/components/thread";
import { Area, Badge, Empty, Field, Outside, PageHead, Person, Section } from "@/components/ui";
import { get } from "@/lib/api";
import { requireMe } from "@/lib/session";
import { milestoneBadge, timeBadge, workBadge } from "@/lib/status";

export const metadata: Metadata = { title: "Job" };

export default async function Job({ params }: PageProps<"/app/work/[id]">) {
  await requireMe();
  const { id } = await params;
  const job = await get<JobPage>(`/jobs/${encodeURIComponent(id)}`);
  const client = job.hiring;
  const active = job.status === "active";
  const canFinish = client && active && job.milestones.every((m) => m.status === "approved") && job.time.every((t) => t.status !== "submitted");
  const approved = job.time.filter((t) => t.status === "approved").reduce((n, t) => n + t.minutes, 0);
  return (
    <>
      <PageHead title={job.title} action={canFinish && <ActionForm action={finishWork.bind(null, id)} submit="Finish job" />}>
        <Badge {...workBadge[job.status]} /> {client
          ? <>Delivered by <Person {...job.freelancer} /></>
          : <>For <Person {...job.client} /></>}, due {showDay(job.deadline)}
      </PageHead>
      {job.pricing === "fixed" ? (
        <Section title="Deliverables">
          <ol className="rows">
            {job.milestones.map((m) => (
              <li key={m.id} className="space-y-3 py-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <h3 className="min-w-0 text-lg wrap-anywhere">{m.title}</h3>
                  <p className="flex items-center gap-3 font-medium">{rupees(m.amount)} <Badge {...milestoneBadge[m.status]} /></p>
                </div>
                {m.note && <p className="prose-text">{m.note}</p>}
                {m.url && <p><Outside href={m.url}>Open the work</Outside></p>}
                {m.feedback && <p className="prose-text"><strong>Feedback:</strong> {m.feedback}</p>}
                {active && client && m.status === "submitted" && (
                  <div className="space-y-4">
                    <ActionForm action={approveWork.bind(null, m.id)} submit={`Approve, ${rupees(m.amount)} becomes due`} />
                    <details><summary className="link cursor-pointer">Ask for changes</summary>
                      <ActionForm action={askForChanges.bind(null, m.id)} submit="Send feedback" quiet className="mt-3 max-w-2xl space-y-3">
                        <label className="block font-medium">What needs to change<textarea name="feedback" required rows={3} className="input mt-1.5 font-normal" /></label>
                      </ActionForm>
                    </details>
                  </div>
                )}
                {active && !client && m.status !== "approved" && (
                  <details open={m.status === "changes"}><summary className="link cursor-pointer">{m.status === "submitted" ? "Replace what you sent" : "Send for review"}</summary>
                    <ActionForm action={submitWork.bind(null, m.id)} submit="Send for review" className="mt-3 max-w-2xl space-y-3">
                      <label className="block font-medium">What you did<textarea name="note" required rows={3} defaultValue={m.note} className="input mt-1.5 font-normal" /></label>
                      <label className="block font-medium">Link to the work <span className="font-normal text-soft">(optional)</span><input name="url" type="url" defaultValue={m.url ?? ""} className="input mt-1.5 font-normal" /></label>
                    </ActionForm>
                  </details>
                )}
              </li>
            ))}
          </ol>
        </Section>
      ) : (
        <>
          <Section title="Hours" note={`${rupees(job.hourlyRate)} an hour. ${approved / 60} hours approved so far.`}>
            {job.time.length ? (
              <ul className="rows">
                {job.time.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                    <div className="min-w-0"><p className="font-medium">{t.minutes / 60} {t.minutes === 60 ? "hour" : "hours"} on {showDay(t.day)}</p><p className="text-soft wrap-anywhere">{t.note}</p></div>
                    {active && client && t.status === "submitted" ? (
                      <div className="flex gap-3">
                        <ActionForm action={reviewTime.bind(null, t.id, true)} submit="Approve" />
                        <ActionForm action={reviewTime.bind(null, t.id, false)} submit="Reject" quiet />
                      </div>
                    ) : <Badge {...timeBadge[t.status]} />}
                  </li>
                ))}
              </ul>
            ) : <Empty>No hours logged yet.</Empty>}
          </Section>
          {active && !client && (
            <Section title="Log your time">
              <ActionForm action={logTime.bind(null, id)} submit="Log time" className="max-w-2xl space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Day" name="day" type="date" max={today()} defaultValue={today()} required />
                  <Field label="Hours" name="minutes" type="number" min={0.25} max={24} step={0.25} required />
                </div>
                <Area label="What you did" name="note" required rows={2} />
              </ActionForm>
            </Section>
          )}
        </>
      )}
      <Thread kind="work" id={id} />
    </>
  );
}
