import type { FundingPage } from "@connora/backend/types";
import { rupees } from "@connora/shared";
import type { Metadata } from "next";
import { answerInterest, closeFunding, showInterest } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Thread } from "@/components/thread";
import { Area, Badge, Empty, Facts, Outside, PageHead, Person, Section } from "@/components/ui";
import { get } from "@/lib/api";
import { requireMe } from "@/lib/session";
import { interestBadge } from "@/lib/status";

export const metadata: Metadata = { title: "Funding request" };

export default async function FundingRequest({ params }: PageProps<"/app/funding/[id]">) {
  await requireMe();
  const { id } = await params;
  const f = await get<FundingPage>(`/funding/${encodeURIComponent(id)}`);
  const { mine } = f;
  const answer = mine ? undefined : f.interests[0];
  return (
    <>
      <PageHead title={f.company} action={mine && f.open && <ActionForm action={closeFunding.bind(null, id)} submit="Close request" quiet />}>
        {f.oneLiner} <span className="block">Posted by <Person {...f.founder} />{!f.open && ". This request is closed."}</span>
      </PageHead>
      <Facts items={[["Raising", rupees(f.amount)], ["Stage", f.stage], ["Sector", f.sector],
        ...(f.productUrl ? [["Product", <Outside key="p" href={f.productUrl}>Try it</Outside>] as [string, React.ReactNode]] : []),
        ...(f.deckUrl ? [["Deck", <Outside key="d" href={f.deckUrl}>Read it</Outside>] as [string, React.ReactNode]] : [])]} />
      <Section title="The product"><p className="prose-text">{f.product}</p></Section>
      <Section title="Traction"><p className="prose-text">{f.traction}</p></Section>
      <Section title="Use of funds"><p className="prose-text">{f.useOfFunds}</p></Section>
      {mine ? (
        <Section title="Interested investors">
          {f.interests.length ? <ul className="rows">{f.interests.map((i) => (
            <li key={i.id} className="space-y-3 py-5">
              <p><Person {...i.investor} /> <span className="text-soft">{i.investor.headline}</span></p>
              <p className="prose-text">{i.note}</p>
              {i.status === "sent" ? <div className="flex flex-wrap gap-3"><ActionForm action={answerInterest.bind(null, i.id, true)} submit="Start talking" /><ActionForm action={answerInterest.bind(null, i.id, false)} submit="Pass" quiet /></div>
                : i.status === "declined" ? <Badge>You passed</Badge> : <Thread kind="interest" id={i.id} />}
            </li>))}</ul> : <Empty>No investors yet. We&apos;ll notify you when someone is interested.</Empty>}
        </Section>
      ) : answer ? (
        <><Section title="Your interest"><p className="mb-2"><Badge {...interestBadge[answer.status]} /></p><p className="prose-text">{answer.note}</p></Section>
          {answer.status === "accepted" && <Thread kind="interest" id={answer.id} />}</>
      ) : (
        <Section title="Interested?" note="If the founder wants to talk, you can message each other here.">
          <ActionForm action={showInterest.bind(null, id)} submit="Tell the founder" className="max-w-2xl space-y-4">
            <Area label="Introduce yourself" name="note" required minLength={20} />
          </ActionForm>
        </Section>
      )}
    </>
  );
}
