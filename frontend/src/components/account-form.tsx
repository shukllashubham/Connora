import type { AccountPage } from "@connora/backend/types";
import { INDUSTRIES, REGIONS, SIZES } from "@connora/shared";
import type { ActionState } from "@/app/actions";
import { ActionForm } from "./action-form";
import { Area, Choice, Field } from "./ui";

export function AccountForm({ action, value }: { action: (s: ActionState, d: FormData) => Promise<ActionState>; value?: AccountPage }) {
  return (
    <ActionForm action={action} submit="Save account" className="max-w-2xl space-y-6">
      <div className="grid gap-6 sm:grid-cols-2">
        <Field label="Company" name="company" required defaultValue={value?.company} />
        <Field label="Website" name="website" type="url" defaultValue={value?.website ?? ""} />
        <Choice label="Industry" name="industry" options={INDUSTRIES} defaultValue={value?.industry} />
        <Choice label="People at the company" name="size" options={SIZES} defaultValue={value?.size} />
        <Choice label="Region" name="region" options={REGIONS} defaultValue={value?.region} />
        <Field label="Decision maker" name="contactName" defaultValue={value?.contactName} />
        <Field label="Their job title" name="contactTitle" defaultValue={value?.contactTitle} />
        <Field label="Their city" name="contactLocation" defaultValue={value?.contactLocation} />
        <Field label="Their LinkedIn profile" name="contactLinkedin" inputMode="url" placeholder="linkedin.com/in/name" defaultValue={value?.contactLinkedin ?? ""} />
      </div>
      <Area label="What you know about them" name="contactAbout" rows={3} defaultValue={value?.contactAbout} hint="Interests, past companies, school, what they post about. We compare this with your profile" />
      <Area label="Growth" name="growth" rows={3} defaultValue={value?.growth} hint="Funding, hiring, new markets, revenue signals" />
      <Area label="Mission" name="mission" rows={3} defaultValue={value?.mission} hint="What they say they exist to do" />
      <Area label="Strategy" name="strategy" rows={3} defaultValue={value?.strategy} hint="Where they're heading, and where you fit" />
    </ActionForm>
  );
}
