import { today } from "@connora/shared";
import type { Metadata } from "next";
import { createProject } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Area, Field, PageHead } from "@/components/ui";
import { requireMe } from "@/lib/session";

export const metadata: Metadata = { title: "Post a project" };

export default async function NewProject() {
  await requireMe();
  return (
    <>
      <PageHead title="Post a project">Freelancers price each deliverable, so be specific about what you expect to receive.</PageHead>
      <ActionForm action={createProject} submit="Post project" className="max-w-2xl space-y-6">
        <Field label="Title" name="title" required maxLength={120} />
        <Area label="Description" name="description" required minLength={30} rows={6} hint="The goal, the background and anything they should know" />
        <Area label="Deliverables" name="deliverables" required hint="One on each line, up to 12" />
        <Field label="Skills" name="skills" hint="Separate them with commas" />
        <fieldset>
          <legend className="font-medium">How will you pay?</legend>
          <div className="mt-1.5 flex flex-wrap gap-x-6">
            <label className="flex min-h-11 items-center gap-2"><input type="radio" name="pricing" value="fixed" defaultChecked className="size-4 accent-brand" />Fixed price per deliverable</label>
            <label className="flex min-h-11 items-center gap-2"><input type="radio" name="pricing" value="hourly" className="size-4 accent-brand" />By the hour</label>
          </div>
        </fieldset>
        <div className="grid gap-6 sm:grid-cols-2">
          <Field label="Lowest budget in ₹" name="budgetMin" required inputMode="decimal" hint="The total, or the hourly rate" />
          <Field label="Highest budget in ₹" name="budgetMax" required inputMode="decimal" hint="The total, or the hourly rate" />
        </div>
        <Field label="Deadline" name="deadline" type="date" min={today()} required />
      </ActionForm>
    </>
  );
}
