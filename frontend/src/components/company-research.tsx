import type { AccountPage } from "@connora/backend/types";
import { showDay, showTime } from "@connora/shared";
import { researchAccount } from "@/app/actions";
import { ActionForm } from "./action-form";
import { Badge, Facts, Outside } from "./ui";

/** What public sources say about an account, kept apart from the person's own notes. */
export function CompanyResearch({ account }: { account: AccountPage }) {
  const r = account.research;
  const f = r?.facts;
  const facts: [string, React.ReactNode][] = !f ? [] : ([
    ["Leaders", f.leaders.join(", ")], ["Based in", f.based], ["People", f.staff?.toLocaleString("en-IN")], ["Industry", f.industries.join(", ")],
    ["Founded", f.founded], ["Part of", f.parent],
  ] as [string, string | undefined][]).filter((x): x is [string, string] => Boolean(x[1]));
  return (
    <section className="panel space-y-6" aria-labelledby="research">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id="research" className="text-xl">Company research</h2>
          <p className="mt-1 max-w-[60ch] text-soft">
            {r ? `From public sources, checked ${showTime(r.checkedAt)}.` : "Look up the company's leaders, size, recent news and open roles in public sources."}
            {!account.website && " Add its website below to get company facts and open roles too."}
          </p>
        </div>
        <ActionForm action={researchAccount.bind(null, account.id)} submit={r ? "Check again" : "Research this company"} quiet={Boolean(r)} pendingText="Researching…" className="space-y-3" />
      </div>
      {r && (
        <>
          {r.missing.length > 0 && <p className="text-soft">We couldn&apos;t reach the source for {r.missing.join(" and ")}. Check again in a minute.</p>}
          {f && <div className="space-y-4">{f.about && <p className="first-letter:uppercase">{f.about}.</p>}<Facts items={facts} /></div>}
          {!f && account.website && !r.missing.includes("company facts") && <p className="text-soft">No public record matches this website. Smaller companies often don&apos;t have one.</p>}
          <div>
            <h3 className="text-lg">News from the last three months</h3>
            {r.news.length ? (
              <ul className="mt-2 divide-y divide-line">
                {r.news.map((n) => (
                  <li key={n.url} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-3">
                    {n.signal && <Badge tone="active">{n.signal}</Badge>}
                    <span className="min-w-0 flex-1 basis-72 wrap-anywhere"><Outside href={n.url}>{n.title}</Outside><span className="block text-sm text-soft">{n.source}, {showDay(n.day)}</span></span>
                  </li>
                ))}
              </ul>
            ) : !r.missing.includes("news") && <p className="mt-1 text-soft">No recent headlines name this company.</p>}
          </div>
          {r.jobs && (
            <div>
              <h3 className="text-lg">Hiring for {r.jobs.total} {r.jobs.total === 1 ? "role" : "roles"}</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5">{r.jobs.roles.map((t, i) => <li key={i}>{t}</li>)}</ul>
              <p className="mt-2"><Outside href={r.jobs.url}>See all open roles</Outside></p>
            </div>
          )}
          <p className="text-sm text-soft">
            Sources: {f && <><Outside href={f.url}>Wikidata</Outside>, </>}<Outside href="https://www.gdeltproject.org/">The GDELT Project</Outside>{r.jobs && ", Greenhouse"}. Check anything important before you use it.
          </p>
        </>
      )}
    </section>
  );
}
