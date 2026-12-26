import type { AdminOverview } from "@connora/backend/types";
import { rupees, showTime } from "@connora/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { deletePerson, recordPayment, resolveDispute, reviewInvestor } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Empty, Facts, Field, Outside, PageHead, Person, Section } from "@/components/ui";
import { get } from "@/lib/api";
import { requireMe } from "@/lib/session";

export const metadata: Metadata = { title: "Admin" };

export default async function Admin() {
  await requireMe();
  const a = await get<AdminOverview>("/admin"); // answers "not found" to anyone who isn't an admin
  const { investors, disputes } = a;
  return (
    <>
      <PageHead title="Admin" />
      <Facts items={[["People", a.members], ["Projects posted", a.projects], ["Meetings confirmed", a.meetings], ["Connora's share so far", rupees(a.fees)]]} />
      <Section title="Record a payment" note="Adds one month, counted from the end of their trial or their last paid month.">
        <ActionForm action={recordPayment} submit="Record one month" className="flex max-w-xl flex-wrap items-end gap-3">
          <label className="min-w-0 grow basis-60"><span className="label">Email they signed up with</span><input className="input" type="email" name="email" required /></label>
        </ActionForm>
      </Section>
      <Section title="Investors to review">
        {investors.length ? <ul className="rows">{investors.map((p) => (
          <li key={p.id} className="space-y-3 py-5">
            <p><Person id={p.id} name={p.name} /> <span className="text-soft">{p.email}. {p.headline}</span> {p.linkedin && <Outside href={p.linkedin}>LinkedIn</Outside>}</p>
            <p className="prose-text">{p.note}</p>
            <div className="flex gap-3"><ActionForm action={reviewInvestor.bind(null, p.id, true)} submit="Approve" /><ActionForm action={reviewInvestor.bind(null, p.id, false)} submit="Reject" quiet /></div>
          </li>))}</ul> : <Empty>No applications are waiting.</Empty>}
      </Section>
      <Section title="Introductions under review">
        {disputes.length ? <ul className="rows">{disputes.map((i) => (
          <li key={i.id} className="space-y-3 py-5">
            <p><Link className="link" href={`/app/introductions/${i.id}`}>{i.personTitle}, {i.company}</Link>, {rupees(i.meetingFee)}. {i.introducer} introduced {i.requester}.</p>
            <p className="prose-text">{i.problem}</p>
            <div className="flex flex-wrap gap-3"><ActionForm action={resolveDispute.bind(null, i.id, true)} submit="It happened, commission is due" /><ActionForm action={resolveDispute.bind(null, i.id, false)} submit="Cancel it, nothing is owed" quiet /></div>
          </li>))}</ul> : <Empty>No problems have been reported.</Empty>}
      </Section>
      <Section title="Pricing requests" note="People who asked what Connora costs. Reply to them by email.">
        {a.pricing.length ? <ul className="rows">{a.pricing.map((r) => (
          <li key={r.email} className="py-3"><span className="font-medium wrap-anywhere">{r.name}, {r.email}</span><span className="block text-soft">{showTime(r.askedAt)}</span>{r.note && <p className="prose-text">{r.note}</p>}</li>
        ))}</ul> : <Empty>Nobody yet.</Empty>}
      </Section>
      <Section title="Asked before the app opened" note="People who requested a trial or early access on the old website. Their 14 days start when they sign up.">
        {a.requests.length ? <ul className="rows">{a.requests.map((r) => (
          <li key={r.id} className="py-3"><span className="font-medium wrap-anywhere">{r.email}</span><span className="block text-soft">Asked for {r.kind === "trial" ? "a trial" : r.kind} as {r.side}, {showTime(r.askedAt)}</span></li>
        ))}</ul> : <Empty>Nobody yet.</Empty>}
      </Section>
      <Section title="Personal data requests" note="When someone writes in for a copy of their data, or to have it deleted. Check first that the request really comes from them.">
        <div className="grid max-w-3xl gap-8 md:grid-cols-2">
          <form action="/app/admin/export" method="post" className="space-y-4">
            <Field label="Email of the person" name="email" type="email" required />
            <button className="btn-quiet">Download their data</button>
          </form>
          <ActionForm action={deletePerson} submit="Delete their account" pendingText="Deleting…" quiet className="space-y-4">
            <Field label="Email to delete" name="email" type="email" required />
            <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="sure" value="yes" className="size-4 accent-brand" />Delete this for good. It can&apos;t be undone.</label>
          </ActionForm>
        </div>
      </Section>
    </>
  );
}
