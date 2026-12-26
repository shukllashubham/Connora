import { MONTHLY_PRICE, rupees } from "@connora/shared";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { demos } from "@/components/home-demos";
import { HomeStage } from "@/components/home-stage";
import { SiteHeader } from "@/components/site-header";
import { TrialStart } from "@/components/trial-start";
import { home } from "@/content/home";
import { getMe } from "@/lib/session";
import "./home.css";

type Part = { label: string; promise: string; text: readonly string[]; cta: "trial" | "free" | "none"; signedIn: boolean; children?: React.ReactNode };
const Copy = ({ label, promise, text, cta, signedIn, children }: Part) => (
  <div className="page-copy">
    {children}
    <p className="label">{label}</p>
    <h2>{promise}</h2>
    {text.map((t) => <p key={t}>{t}</p>)}
    {cta !== "none" && <Link className="cta page-cta" href={signedIn ? "/app" : "/sign-up"}>{signedIn ? "Open Connora" : cta === "free" ? home.getFree : home.trial}</Link>}
  </div>
);

export default async function Home() {
  const me = await getMe();
  const signedIn = Boolean(me);
  return (
    <>
      <SiteHeader signedIn={signedIn} brand={<Brand />} />
      <HomeStage>
        <section className="hero">
          <div className="wrap hero-inner">
            <h1>{home.headline}</h1>
            <div className="trial">
              {me ? <><h2>Welcome back, {me.name}</h2><Link href="/app" className="cta">Open Connora</Link></> : (
                <>
                  <h2>{home.trialTitle}</h2>
                  <TrialStart />
                  <p className="trial-free"><strong>Always free</strong> {home.free}</p>
                </>
              )}
            </div>
            <div className="pitch">
              <div className="pitch-top">
                <svg className="mark" viewBox="26 26 148 148" aria-hidden="true">
                  <g className="mark-turn">
                    <path d="M172.02 83A74 74 0 1 0 172.02 117L136.21 117A40 40 0 1 1 136.21 83Z" />
                    <rect className="mark-block" x="136.21" y="83" width="35.81" height="34" />
                  </g>
                </svg>
                <p className="pitch-line">{home.pitch}</p>
              </div>
              <p className="pitch-for">{home.pitchFor}</p>
              <ul className="reasons">{home.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
            </div>
          </div>
        </section>

        {home.points.map((p, i) => {
          const main = { label: `${i + 1} · ${p.name}`, promise: p.promise, text: p.text, cta: p.cta, signedIn };
          return (
            <section key={p.id} id={p.id} className="page">
              {"also" in p ? (
                <div className="wrap page-pair">
                  <Copy {...main}>{demos[p.id]}</Copy>
                  <Copy label={p.also.name} promise={p.also.promise} text={[p.also.text]} cta={p.cta} signedIn={signedIn}>{demos.independent}</Copy>
                </div>
              ) : <div className="wrap page-inner"><Copy {...main} />{demos[p.id]}</div>}
            </section>
          );
        })}

        <section className="section">
          <div className="wrap">
            <h2>{home.howTitle}</h2>
            <ol className="steps">
              {home.steps.map(([t, d], i) => <li key={t}><b>{`0${i + 1}`}</b><h3 className="text-xl">{t}</h3><p className="mt-2">{d}</p></li>)}
            </ol>
          </div>
        </section>

        <section className="closing" data-theme="ink">
          <svg className="big-ring" viewBox="0 0 200 200" aria-hidden="true"><path d="M172.02 83A74 74 0 1 0 172.02 117L136.21 117A40 40 0 1 1 136.21 83Z" /><rect x="136.21" y="83" width="35.81" height="34" /></svg>
          <div className="wrap">
            <h2>{home.closing}</h2>
            <p>{home.closingText} Then {rupees(MONTHLY_PRICE)} per user a month.</p>
            <Link href={me ? "/app" : "/sign-up"} className="cta closing-cta">{me ? "Open Connora" : home.trial}</Link>
          </div>
        </section>
      </HomeStage>
      <footer className="border-t border-line"><div className="mx-auto flex max-w-310 flex-wrap items-center justify-between gap-4 px-5 py-10 text-soft sm:px-8">
        <Brand /><p className="max-w-[60ch]">{home.footer}</p></div>
      </footer>
    </>
  );
}
