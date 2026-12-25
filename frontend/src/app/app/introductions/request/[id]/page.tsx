import type { ConnectionPage } from "@connora/backend/types";
import { percent, rupees } from "@connora/shared";
import type { Metadata } from "next";
import { requestIntro } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Area, Facts, PageHead, Person, Section } from "@/components/ui";
import { get } from "@/lib/api";
import { requireMe } from "@/lib/session";

export const metadata: Metadata = { title: "Ask to meet" };

export default async function RequestIntro({ params }: PageProps<"/app/introductions/request/[id]">) {
  await requireMe();
  const { id } = await params;
  const c = await get<ConnectionPage>(`/connections/${encodeURIComponent(id)}`);
  return (
    <>
      <PageHead title={`Meet the ${c.personTitle} at ${c.company}`}>Introduced by <Person {...c.introducer} /></PageHead>
      <Facts items={[
        ["Industry", c.industry], ["Company size", `${c.size} people`], ["Region", c.region],
        ["Per meeting", rupees(c.meetingFee)], ["If you close a deal", c.dealBps ? `${percent(c.dealBps)} of its value` : "Nothing more"],
      ]} />
      <Section title="How they know each other"><p className="prose-text">{c.relationship}</p></Section>
      <Section title="Your request" note="You owe the commission only after the meeting has happened and you've confirmed it.">
        <ActionForm action={requestIntro.bind(null, id)} submit="Ask for the introduction" className="max-w-2xl space-y-5">
          <Area label="Who are you, and why should they meet you?" name="pitch" required minLength={30} rows={6} hint="Your introducer will use this when they ask" />
        </ActionForm>
      </Section>
    </>
  );
}
