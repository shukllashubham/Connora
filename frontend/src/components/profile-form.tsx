import type { Me } from "@connora/backend/types";
import { GOALS, ROLES } from "@connora/shared";
import { saveProfile } from "@/app/actions";
import { ActionForm } from "./action-form";
import { Area, Checks, Choice, Field } from "./ui";

export function ProfileForm({ value }: { value?: NonNullable<Me["profile"]> }) {
  return (
    <ActionForm action={saveProfile.bind(null, !value)} submit={value ? "Save profile" : "Start using Connora"} className="max-w-2xl space-y-6">
      <Choice label="Which describes you best?" name="role" required options={ROLES} defaultValue={value?.role} />
      <Checks label="What do you want to do on Connora?" name="goals" options={Object.entries(GOALS)} selected={value?.goals} />
      <Field label="Headline" name="headline" required maxLength={120} defaultValue={value?.headline} hint="What you do, in one line. For example: Channel partner for B2B software in South India" />
      <div className="grid gap-6 sm:grid-cols-2">
        <Field label="Company" name="company" defaultValue={value?.company} />
        <Field label="City" name="location" defaultValue={value?.location} />
      </div>
          <Area label="About you" name="bio" defaultValue={value?.bio} rows={5} />
          <Field label="Skills" name="skills" defaultValue={value?.skills.join(", ")} hint="Separate them with commas" />
          <Field label="Interests" name="interests" defaultValue={value?.interests.join(", ")} hint="Hobbies, causes, communities, your school. Connora uses these to find what you share with a prospect" />
          <Field label="Hourly rate in ₹" name="hourlyRate" inputMode="decimal" defaultValue={value?.hourlyRate ? value.hourlyRate / 100 : ""} />
          <div className="grid gap-6 sm:grid-cols-2">
            <Field label="Website" name="website" type="url" defaultValue={value?.website ?? ""} />
            <Field label="Your LinkedIn profile" name="linkedin" type="url" defaultValue={value?.linkedin ?? ""} />
          </div>
    </ActionForm>
  );
}
