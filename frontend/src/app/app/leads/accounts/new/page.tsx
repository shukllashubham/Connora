import type { Metadata } from "next";
import { addAccount } from "@/app/actions";
import { AccountForm } from "@/components/account-form";
import { PageHead } from "@/components/ui";
import { requireMe } from "@/lib/session";

export const metadata: Metadata = { title: "Add an account" };

export default async function NewAccount() {
  await requireMe();
  return <><PageHead title="Add an account">A company you want to win. Keep what you learn about it here, so your pitch lands.</PageHead><AccountForm action={addAccount} /></>;
}
