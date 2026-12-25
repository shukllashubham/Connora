import { INDUSTRIES, STAGES } from "@connora/shared";
import type { Metadata } from "next";
import { postFunding } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Area, Choice, Field, PageHead } from "@/components/ui";
import { requireMe } from "@/lib/session";

export const metadata: Metadata = { title: "Post a funding request" };

export default async function NewFunding() {
  await requireMe();
  return (
    <>
      <PageHead title="Post a funding request">Only approved investors can read this. You choose who to talk to.</PageHead>
      <ActionForm action={postFunding} submit="Post request" className="max-w-2xl space-y-6">
        <Field label="Company" name="company" required maxLength={100} />
        <Field label="What it does, in one line" name="oneLiner" required minLength={10} maxLength={160} />
        <div className="grid gap-6 sm:grid-cols-2">
          <Choice label="Sector" name="sector" required options={INDUSTRIES} />
          <Choice label="Stage" name="stage" required options={STAGES} />
        </div>
        <Field label="How much are you raising, in ₹?" name="amount" required inputMode="decimal" />
        <Area label="The product" name="product" required minLength={30} rows={6} />
        <Area label="Traction so far" name="traction" required minLength={10} />
        <Area label="What will you use the money for?" name="useOfFunds" required minLength={10} />
        <Field label="Link to the product" name="productUrl" type="url" placeholder="https://" />
        <Field label="Link to your deck" name="deckUrl" type="url" placeholder="https://" />
      </ActionForm>
    </>
  );
}
