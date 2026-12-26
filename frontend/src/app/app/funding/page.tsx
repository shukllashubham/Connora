import type { FundingList } from "@connora/backend/types";
import { rupees } from "@connora/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { applyAsInvestor } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Area, Badge, Empty, PageHead, Pager, Section } from "@/components/ui";
import { readList } from "@/lib/paging";
import { get, query } from "@/lib/api";
import { requireMe } from "@/lib/session";
import { interestBadge } from "@/lib/status";

export const metadata: Metadata = { title: "Funding" };

type Row = FundingList["mine"][number];
const Item = ({ f, children }: { f: Row; children?: React.ReactNode }) => (
  <li className="flex flex-wrap items-start justify-between gap-3 py-5">
    <div className="min-w-0 flex-1 basis-72"><h3 className="text-lg wrap-anywhere"><Link href={`/app/funding/${f.id}`} className="hover:text-brand">{f.company}</Link></h3>
      <p className="wrap-anywhere">{f.oneLiner}</p><p className="text-soft">{f.sector}, {f.stage}</p></div>
    <p className="flex items-center gap-3 font-medium">Raising {rupees(f.amount)} {children}</p>
  </li>
);

export default async function Funding({ searchParams }: PageProps<"/app/funding">) {
  await requireMe();
  const { page } = readList(await searchParams, "");
  const { investorStatus: status, investorNote, mine, open, more } = await get<FundingList>(`/funding${query({ page })}`);
  const approved = status === "approved";
  return (
    <>
      <PageHead title="Funding" action={<Link href="/app/funding/new" className="btn">Post a funding request</Link>}>
        Founders show their product to investors Connora has approved. Any investment is agreed directly between the two of you, outside Connora.
      </PageHead>
      {mine.length > 0 && <Section title="Your requests"><ul className="rows">{mine.map((f) => <Item key={f.id} f={f}><Badge tone={f.open ? "active" : "plain"}>{f.open ? "Open" : "Closed"}</Badge></Item>)}</ul></Section>}
      {approved ? (
        <Section title="Companies raising now">
          {open.length ? <ul className="rows">{open.map((f) => <Item key={f.id} f={f}>{f.interest && <Badge {...interestBadge[f.interest]} />}</Item>)}</ul>
            : <Empty>No companies are raising right now.</Empty>}
          <Pager page={page} more={more} params={{}} />
        </Section>
      ) : (
        <Section title="Are you an investor?" note="Funding requests are only shown to investors we've approved.">
          {status === "pending" ? <Empty>We have your application and will notify you when it&apos;s reviewed.</Empty> : (
            <ActionForm action={applyAsInvestor} submit="Apply for access" className="max-w-2xl space-y-4">
              {status === "rejected" && <p className="font-medium">Your last application wasn&apos;t approved. You can add more detail and apply again.</p>}
              <Area label="Your background as an investor" name="investorNote" required minLength={30} rows={4} defaultValue={investorNote} hint="What you invest in, your usual cheque size, and past investments or your fund" />
            </ActionForm>
          )}
        </Section>
      )}
    </>
  );
}
