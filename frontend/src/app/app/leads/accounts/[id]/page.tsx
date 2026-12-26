import type { AccountPage } from "@connora/backend/types";
import type { Metadata } from "next";
import { deleteAccount, updateAccount } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { AccountForm } from "@/components/account-form";
import { PageHead } from "@/components/ui";
import { Prospect } from "@/components/prospect";
import { CompanyResearch } from "@/components/company-research";
import { get } from "@/lib/api";
import { requireMe } from "@/lib/session";

export const metadata: Metadata = { title: "Account" };

export default async function Account({ params }: PageProps<"/app/leads/accounts/[id]">) {
  await requireMe();
  const { id } = await params;
  const account = await get<AccountPage>(`/accounts/${encodeURIComponent(id)}`);
  return (
    <>
      <PageHead title={account.company}>Only you can see this account and your notes.</PageHead>
      <Prospect account={account} />
      <CompanyResearch account={account} />
      <h2 className="mt-12 mb-5 text-xl">Your notes</h2>
      <AccountForm action={updateAccount.bind(null, id)} value={account} />
      <details className="mt-10"><summary className="link cursor-pointer">Delete this account</summary>
        <ActionForm action={deleteAccount.bind(null, id)} submit="Delete account and notes" quiet className="mt-3" />
      </details>
    </>
  );
}
