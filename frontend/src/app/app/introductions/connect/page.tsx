import { INDUSTRIES, percent, PLATFORM_BPS, REGIONS, SIZES } from "@connora/shared";
import type { Metadata } from "next";
import { addConnection } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Area, Choice, Field, PageHead } from "@/components/ui";
import { requireMe } from "@/lib/session";

export const metadata: Metadata = { title: "Add a connection" };

export default async function Connect() {
  await requireMe();
  return (
    <>
      <PageHead title="Add a connection">
        List someone you know well enough to ask for a meeting. Don&apos;t include their phone number or email. You&apos;ll ask for their permission before any meeting is set.
      </PageHead>
      <ActionForm action={addConnection} submit="List connection" className="max-w-2xl space-y-6">
        <Field label="Their name" name="personName" required maxLength={100} hint="Only you see this until they agree to a meeting" />
        <div className="grid gap-6 sm:grid-cols-2">
          <Field label="Job title" name="personTitle" required maxLength={100} />
          <Field label="Company" name="company" required maxLength={100} />
          <Choice label="Industry" name="industry" required options={INDUSTRIES} />
          <Choice label="People at the company" name="size" required options={SIZES} />
          <Choice label="Region" name="region" required options={REGIONS} />
        </div>
        <Area label="How do you know them?" name="relationship" required minLength={20} rows={3} hint="People asking for an introduction can read this" />
        <div className="grid items-end gap-6 sm:grid-cols-2">
          <Field label="Commission per meeting in ₹" name="meetingFee" required inputMode="decimal" hint={`Connora keeps ${percent(PLATFORM_BPS.meeting)}`} />
          <Field label="Commission on a closed deal in %" name="dealBps" type="number" min={0} max={30} step={0.5} defaultValue={0} required hint={`Up to 30%. Connora keeps ${percent(PLATFORM_BPS.deal)} of it`} />
        </div>
      </ActionForm>
    </>
  );
}
