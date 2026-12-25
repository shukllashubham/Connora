import type { Person } from "@connora/backend/types";
import { rupees } from "@connora/shared";
import type { Metadata } from "next";
import { Facts, Outside, PageHead, Section } from "@/components/ui";
import { get } from "@/lib/api";
import { requireMe } from "@/lib/session";

export const metadata: Metadata = { title: "Profile" };

export default async function PersonPage({ params }: PageProps<"/app/people/[id]">) {
  await requireMe();
  const { id } = await params;
  const p = await get<Person>(`/people/${encodeURIComponent(id)}`);
  const facts: [string, React.ReactNode][] = [["Jobs finished", p.jobs], ["Introductions made", p.intros]];
  if (p.role && p.role !== "Something else") facts.unshift(["Works as", p.role]);
  if (p.company) facts.push(["Company", p.company]);
  if (p.location) facts.push(["City", p.location]);
  if (p.hourlyRate) facts.push(["Hourly rate", rupees(p.hourlyRate)]);
  if (p.website) facts.push(["Website", <Outside key="w" href={p.website}>Visit</Outside>]);
  if (p.linkedin) facts.push(["LinkedIn", <Outside key="l" href={p.linkedin}>View</Outside>]);
  return (
    <>
      <PageHead title={p.name}>{p.headline}</PageHead>
      <Facts items={facts} />
      {p.bio && <Section title="About"><p className="prose-text">{p.bio}</p></Section>}
      {p.skills.length > 0 && <Section title="Skills"><p className="wrap-anywhere">{p.skills.join(", ")}</p></Section>}
    </>
  );
}
