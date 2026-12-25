import type { PlanAnswer } from "@connora/backend/types";
import { INDUSTRIES, REGIONS, SIZES } from "@connora/shared";
import type { Metadata } from "next";
import { savePlan } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Area, Checks, Field, PageHead } from "@/components/ui";
import { get } from "@/lib/api";
import { requireMe } from "@/lib/session";

export const metadata: Metadata = { title: "Go-to-market plan" };

export default async function EditPlan() {
  await requireMe();
  const { plan: p } = await get<PlanAnswer>("/plan");
  return (
    <>
      <PageHead title="Your go-to-market plan">Be clear about who you&apos;re for. Your daily leads are matched to the ideal customer you describe here.</PageHead>
      <ActionForm action={savePlan} submit="Save plan" className="max-w-3xl space-y-8">
        <Area label="What do you sell?" name="offer" required minLength={10} rows={3} defaultValue={p?.offer} />
        <Area label="What problem does it solve?" name="problem" required minLength={10} rows={3} defaultValue={p?.problem} />
        <Area label="What proves it works?" name="proof" rows={3} defaultValue={p?.proof} />
        <Area label="How will you reach buyers?" name="channels" rows={3} defaultValue={p?.channels} />
        <Checks label="Industries" name="industries" options={INDUSTRIES} selected={p?.industries} />
        <Checks label="Company size, in people" name="sizes" options={SIZES} selected={p?.sizes} />
        <Checks label="Regions" name="regions" options={REGIONS} selected={p?.regions} />
        <Field label="Job titles of the people who decide" name="titles" defaultValue={p?.titles.join(", ")} hint="Separate them with commas. For example: CTO, Head of Engineering" />
      </ActionForm>
    </>
  );
}
