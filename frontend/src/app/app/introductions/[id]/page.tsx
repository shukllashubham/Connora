import type { IntroPage } from "@connora/backend/types";
import { percent, rupees, share, showTime } from "@connora/shared";
import type { Metadata } from "next";
import { acceptOffer, acceptRequest, cancelIntro, confirmHeld, declineIntro, disputeIntro, markHeld, reportDeal, scheduleIntro } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Thread } from "@/components/thread";
import { Area, Badge, Facts, Field, Outside, PageHead, Person, Section } from "@/components/ui";
import { get } from "@/lib/api";
import { requireMe } from "@/lib/session";
import { introBadge } from "@/lib/status";

export const metadata: Metadata = { title: "Introduction" };

const steps = ["Asked", "Contact agrees", "Meeting set", "Meeting confirmed"];
const reached = { offered: 0, requested: 0, accepted: 1, scheduled: 2, held: 3, disputed: 3, confirmed: 4, declined: -1, cancelled: -1 };

export default async function Intro({ params }: PageProps<"/app/introductions/[id]">) {
  await requireMe();
  const { id } = await params;
  const i = await get<IntroPage>(`/intros/${encodeURIComponent(id)}`);
  const introducer = i.role === "introducer";
  const requester = i.role === "requester";
  const s = i.status;
  const past = i.meetingAt !== null && new Date(i.meetingAt) <= new Date();
  const at = reached[s];
  const canCancel = (requester && ["requested", "accepted", "scheduled"].includes(s)) || (introducer && ["offered", "scheduled"].includes(s));

  return (
    <>
      <PageHead title={`${i.personName ? `${i.personName}, ` : ""}${i.personTitle} at ${i.company}`}>
        <Badge {...introBadge[s]} /> <Person {...i.introducer} /> introducing <Person {...i.requester} />
      </PageHead>
      {at >= 0 && (
        <ol className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {steps.map((label, n) => (
            <li key={label} aria-current={n === at ? "step" : undefined} className={`border-t-4 pt-2 font-medium ${n < at ? "border-brand" : n === at ? "border-amber" : "border-line text-soft"}`}>
              {label}{n < at && <span className="sr-only"> (done)</span>}
            </li>
          ))}
        </ol>
      )}

      <div className="panel space-y-4">
        {introducer && s === "requested" && <><p className="font-medium">{i.requester.name} is asking you for this introduction. Say yes if you&apos;re willing to ask your contact.</p>
          <div className="flex flex-wrap gap-3"><ActionForm action={acceptRequest.bind(null, id)} submit="Yes, I'll ask" /><ActionForm action={declineIntro.bind(null, id)} submit="Decline" quiet /></div></>}
        {requester && s === "requested" && <p className="font-medium">{i.introducer.name} has your request. We&apos;ll notify you when they answer.</p>}
        {requester && s === "offered" && <><p className="font-medium">{i.introducer.name} is offering this introduction for {rupees(i.meetingFee)}. How they know each other: {i.relationship}</p>
          <div className="flex flex-wrap gap-3"><ActionForm action={acceptOffer.bind(null, id)} submit="Accept offer" /><ActionForm action={declineIntro.bind(null, id)} submit="Decline" quiet /></div></>}
        {introducer && s === "offered" && <p className="font-medium">{i.requester.name} has your offer. We&apos;ll notify you when they answer.</p>}
        {requester && s === "accepted" && <p className="font-medium">{i.introducer.name} is asking their contact. The meeting time will show here.</p>}
        {(s === "scheduled" || s === "held") && i.meetingAt && <p className="text-lg font-medium">{showTime(i.meetingAt)}. <Outside href={i.meetingUrl!}>Join the meeting</Outside></p>}
        {introducer && s === "scheduled" && past && <ActionForm action={markHeld.bind(null, id)} submit="The meeting happened" />}
        {introducer && (s === "accepted" || (s === "scheduled")) && (
          <details open={s === "accepted"}>
            <summary className="link cursor-pointer">{s === "accepted" ? "Set the meeting" : "Change the time or link"}</summary>
            <ActionForm action={scheduleIntro.bind(null, id)} submit="Set meeting" className="mt-4 max-w-2xl space-y-5">
              <Field label="Date and time (India time)" name="meetingAt" type="datetime-local" required />
              <Field label="Meeting link" name="meetingUrl" type="url" required placeholder="https://" />
              <label className="flex items-start gap-3"><input type="checkbox" name="consent" value="yes" required className="mt-1 size-4 shrink-0 accent-brand" />
                {i.personName} agreed to this meeting and to sharing their name with {i.requester.name}.</label>
            </ActionForm>
          </details>
        )}
        {introducer && s === "accepted" && <ActionForm action={declineIntro.bind(null, id)} submit="My contact said no" quiet />}
        {introducer && s === "held" && <p className="font-medium">Waiting for {i.requester.name} to confirm. Your commission is then due.</p>}
        {requester && s === "held" && <><p className="font-medium">Did this meeting happen? Confirming makes {rupees(i.meetingFee)} due to {i.introducer.name}.</p>
          <ActionForm action={confirmHeld.bind(null, id)} submit="Yes, it happened" />
          <details><summary className="link cursor-pointer">Something went wrong</summary>
            <ActionForm action={disputeIntro.bind(null, id)} submit="Report problem" quiet className="mt-3 max-w-2xl space-y-3">
              <Area label="What went wrong?" name="problem" required minLength={10} rows={3} />
            </ActionForm></details></>}
        {s === "disputed" && <><p className="font-medium">Connora is reviewing this introduction. Nothing is owed until that&apos;s done.</p><p className="prose-text">{i.problem}</p></>}
        {s === "confirmed" && <p className="font-medium">This meeting happened. {rupees(i.meetingFee)} was added to Money.</p>}
        {(s === "declined" || s === "cancelled") && <p className="font-medium">This introduction didn&apos;t go ahead. Nothing is owed.</p>}
        {canCancel && <ActionForm action={cancelIntro.bind(null, id)} submit="Cancel introduction" quiet />}
      </div>

      <Section title="Terms">
        <Facts items={[
          ["Per meeting", rupees(i.meetingFee)], ["If a deal closes", i.dealBps ? `${percent(i.dealBps)} of its value` : "Nothing more"],
          ["Industry", i.industry], ["Company size", `${i.size} people`], ["Region", i.region],
        ]} />
      </Section>
      <Section title={`Why ${i.requester.name} wants to meet`}><p className="prose-text">{i.pitch}</p></Section>

      {s === "confirmed" && (i.deals.length > 0 || (requester && i.dealBps > 0)) && (
        <Section title="Deals from this introduction">
          {i.deals.length > 0 && <ul className="rows mb-5">{i.deals.map((d) => (
            <li key={d.id} className="py-3"><span className="font-medium">{rupees(d.value)}</span>, commission {rupees(share(d.value, i.dealBps))}{d.note && <span className="text-soft">. {d.note}</span>}</li>))}</ul>}
          {requester && i.dealBps > 0 && (
            <ActionForm action={reportDeal.bind(null, id)} submit="Report deal" className="max-w-2xl space-y-4">
              <Field label="Deal value in ₹" name="value" required inputMode="decimal" hint={`${i.introducer.name} earns ${percent(i.dealBps)} of this`} />
              <Field label="Note" name="note" maxLength={500} />
            </ActionForm>
          )}
        </Section>
      )}
      {(introducer || requester) && <Thread kind="intro" id={id} />}
    </>
  );
}
