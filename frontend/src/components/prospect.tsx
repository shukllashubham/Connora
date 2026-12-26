import type { AccountPage } from "@connora/backend/types";
import Link from "next/link";
import { LikeButtons } from "./like-buttons";
import { LinkedinStep } from "./linkedin-step";

/** The person to win at this account: what you share, who can introduce you, and the LinkedIn request. */
export function Prospect({ account: a }: { account: AccountPage }) {
  const search = `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent([a.contactName || a.contactTitle, a.company].filter(Boolean).join(" "))}`;
  return (
    <section className="panel mb-8 space-y-6" aria-labelledby="prospect">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id="prospect" className="text-xl wrap-anywhere">{a.contactName || a.contactTitle || "The person to reach"}</h2>
          <p className="mt-1 text-soft">{a.contactName || a.contactTitle ? [a.contactName && a.contactTitle, a.contactLocation].filter(Boolean).join(", ") : "Add the decision maker's name in your notes below."}</p>
        </div>
        <LikeButtons key={String(a.liked)} id={a.id} liked={a.liked} />
      </div>
      <div>
        <h3 className="text-lg">What you have in common</h3>
        {a.common.length || a.introducers.length ? (
          <ul className="mt-2 space-y-2">
            {a.common.map((p) => <li key={p.text}><span className="font-medium">{p.text}</span><span className="block text-sm text-soft">From {p.source}</span></li>)}
            {a.introducers.map((i) => (
              <li key={i.id}><Link className="link" href={`/app/introductions/request/${i.id}`}>{i.introducer.name} can introduce you to their {i.personTitle}</Link><span className="block text-sm text-soft">From introductions on Connora</span></li>
            ))}
          </ul>
        ) : <p className="mt-1 max-w-[65ch] text-soft">Nothing yet. Add your interests to <Link className="link" href="/app/settings">your profile</Link>, and what you know about this person to your notes below.</p>}
      </div>
      <div>
        <h3 className="mb-2 text-lg">Connect on LinkedIn</h3>
        <LinkedinStep key={`${a.linkedinStatus}${a.note}`} id={a.id} note={a.note} url={a.contactLinkedin ?? search} found={Boolean(a.contactLinkedin)} status={a.linkedinStatus} />
      </div>
    </section>
  );
}
