import { MONTHLY_PRICE, rupees } from "@connora/shared";
import Link from "next/link";
import { Art } from "@/components/art";
import { HomeAuth } from "@/components/auth-form";
import { Brand } from "@/components/brand";
import { demos } from "@/components/home-demos";
import { HomeStage } from "@/components/home-stage";
import { SiteHeader } from "@/components/site-header";
import { home } from "@/content/home";
import { signInProviders } from "@/lib/providers";
import { getMe } from "@/lib/session";
import "./home.css";

type Part = { label: string; promise: string; text: readonly string[]; cta: "trial" | "free" | "none"; signedIn: boolean; children?: React.ReactNode };
const Copy = ({ label, promise, text, cta, signedIn, children }: Part) => (
  <div className="page-copy">
    {children}
    <p className="label">{label}</p>
    <h2>{promise}</h2>
    {text.map((t) => <p key={t}>{t}</p>)}
    {cta !== "none" && (signedIn ? <Link className="cta page-cta" href="/app">Open Connora</Link> : <a className="cta page-cta" href="#trial">{cta === "free" ? home.getFree : home.trial}</a>)}
  </div>
);

export default async function Home() {
  const me = await getMe();
  const signedIn = Boolean(me);
  return (
    <>
      <SiteHeader signedIn={signedIn} brand={<Brand />} />
      <HomeStage>
        <section className="hero" data-theme="ink">
          <canvas className="scene" aria-hidden="true" />
          <div className="wrap hero-inner">
            <div className="hero-lead">
              <p className="eyebrow">{home.eyebrow}</p>
              <h1>{home.headline}</h1>
              <p className="lede">{home.lede}</p>
              <a className="text-link inline-flex min-h-11 items-center underline" href="#how">{home.how}</a>
            </div>
            <div id="trial" className="trial">
              {me ? (
                <><h2 className="text-2xl text-ink">Welcome back, {me.name}</h2><p className="mt-2 mb-6 text-soft">Pick up where you left off.</p><Link href="/app" className="btn w-full">Open Connora</Link></>
              ) : (
                <>
                  <HomeAuth providers={await signInProviders()} />
                  <p className="trial-free mt-4"><strong>Free access</strong> {home.free}</p>
                </>
              )}
            </div>
          </div>
        </section>

        <nav className="ribbon" aria-label="Explore Connora">
          <div className="wrap"><p className="platform-intro">{home.platform}</p></div>
          <ul>
            {home.points.map((p) => <li key={p.id} data-theme={p.theme}><a href={`#${p.id}`}><Art name={p.id} /><span>{"tile" in p ? p.tile : p.name}</span></a></li>)}
          </ul>
        </nav>

        {home.points.map((p, i) => {
          const main = { label: `${i + 1}. ${p.name}`, promise: p.promise, text: p.text, cta: p.cta, signedIn };
          return (
            <section key={p.id} id={p.id} data-theme={p.theme} className="page">
              {"also" in p ? (
                <div className="wrap page-pair">
                  <Copy {...main}>{demos[p.id]}</Copy>
                  <Copy label={p.also.name} promise={p.also.promise} text={[p.also.text]} cta={p.cta} signedIn={signedIn}>{demos.independent}</Copy>
                </div>
              ) : <div className="wrap page-inner"><Copy {...main} />{demos[p.id]}</div>}
            </section>
          );
        })}

        <section id="how" className="wrap py-16 lg:py-24">
          <h2 className="text-3xl sm:text-4xl">{home.howTitle}</h2>
          <ol className="steps mt-10">
            {home.steps.map(([t, d]) => <li key={t}><h3 className="text-xl">{t}</h3><p className="mt-2 text-soft">{d}</p></li>)}
          </ol>
        </section>

        <section className="closing" data-theme="ink">
          <svg className="big-ring" viewBox="0 0 200 200" aria-hidden="true"><path d="M172.02 83A74 74 0 1 0 172.02 117L136.21 117A40 40 0 1 1 136.21 83Z" /><rect x="136.21" y="83" width="35.81" height="34" /></svg>
          <div className="wrap">
            <h2>{home.closing}</h2>
            <p>{home.closingText} Then {rupees(MONTHLY_PRICE)} per user a month.</p>
            <Link href={me ? "/app" : "/trial"} prefetch={false} className="cta coral-cta">{me ? "Open Connora" : home.trial}</Link>
          </div>
        </section>
      </HomeStage>
      <footer className="mx-auto flex max-w-310 flex-wrap items-center justify-between gap-4 px-5 py-10 text-soft sm:px-8">
        <Brand /><p className="max-w-[60ch]">{home.footer}</p>
      </footer>
    </>
  );
}
