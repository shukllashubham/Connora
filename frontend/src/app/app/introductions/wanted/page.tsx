import { INDUSTRIES } from "@connora/shared";
import type { Metadata } from "next";
import { postWanted } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Area, Choice, Field, PageHead } from "@/components/ui";
import { requireMe } from "@/lib/session";

export const metadata: Metadata = { title: "Say who you want to meet" };

export default async function PostWanted() {
  await requireMe();
  return (
    <>
      <PageHead title="Say who you want to meet">Introducers who know the right person can offer to bring you together.</PageHead>
      <ActionForm action={postWanted} submit="Post" className="max-w-2xl space-y-6">
        <Field label="Who do you want to meet?" name="target" required maxLength={120} hint="For example: Head of procurement at a hospital chain" />
        <Choice label="Industry" name="industry" required options={INDUSTRIES} />
        <Area label="Why would they want to meet you?" name="reason" required minLength={30} rows={5} />
        <Field label="Most you'd pay for the meeting in ₹" name="maxFee" required inputMode="decimal" />
      </ActionForm>
    </>
  );
}
