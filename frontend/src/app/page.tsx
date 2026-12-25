import { MONTHLY_PRICE, rupees } from "@connora/shared";
import Link from "next/link";
import { Art } from "@/components/art";
import { AuthForm } from "@/components/auth-form";
import { Brand } from "@/components/brand";
import { IntroScene } from "@/components/intro-scene";
import { SiteHeader } from "@/components/site-header";
import { home } from "@/content/home";
import { getMe } from "@/lib/session";

const platform = home.points.filter((p) => p.id !== "vision");
const vision = home.points.find((p) => p.id === "vision")!;

export default async function Home() {
  const me = await getMe();
  return (
    <>
      <SiteHeader signedIn={Boolean(me)} />
      <main>
        <section className="bg-[#edf3f8]">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-12 sm:px-8 lg:grid-cols-[1.35fr_1fr] lg:pt-20">
            <div>
              <h1 className="text-[clamp(2.2rem,4.6vw,3.5rem)] leading-[1.06] tracking-[-0.03em]">{home.headline}</h1>
              <p className="mt-6 max-w-[54ch] text-lg text-soft">{home.lede}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href={me ? "/app" : "/trial"} prefetch={false} className="btn min-h-13 px-6">{me ? "Open Connora" : home.trial}</Link>
                <a href="#how" className="btn-quiet min-h-13 px-6">{home.how}</a>
              </div>
              {!me && <p className="mt-4 text-soft">Then {rupees(MONTHLY_PRICE)} per user a month. {home.free}</p>}
            </div>
            <div className="rounded-2xl border border-line bg-white p-6 sm:p-8">
              {me ? (
                <><h2 className="text-2xl">Welcome back, {me.name}</h2><p className="mt-2 mb-6 text-soft">Pick up where you left off.</p><Link href="/app" className="btn w-full">Open Connora</Link></>
              ) : <AuthForm mode="sign-in" heading="h2" />}
            </div>
          </div>
          <ul className="mx-auto grid max-w-6xl grid-cols-2 gap-3 px-5 py-12 sm:grid-cols-3 sm:px-8 lg:grid-cols-6 lg:py-16">
            {home.points.map((p, i) => (
              <li key={p.id}>
                <a href={`#${p.id}`} className="group block h-full rounded-[14px] border border-line bg-white p-3.5 text-sm font-semibold transition-colors hover:bg-ink hover:text-white">
                  <Art name={p.id} className="mb-3" />
                  <span className="mr-2 text-brand group-hover:text-[#8fc3de]">{i + 1}</span>{p.name}
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-24">
          <h2 className="max-w-[30ch] text-3xl sm:text-4xl">{home.platformTitle}</h2>
          <ol className="mt-12">
            {platform.map((p) => (
              <li key={p.id} id={p.id} className="grid scroll-mt-20 gap-x-12 gap-y-3 border-t border-line py-9 md:grid-cols-[1fr_1.5fr]">
                <h3 className="text-2xl">{p.name}<span className="mt-1 block text-lg font-medium text-brand">{p.promise}</span></h3>
                <div className="max-w-[65ch] space-y-3 text-lg text-soft">{p.text.map((t) => <p key={t}>{t}</p>)}</div>
              </li>
            ))}
          </ol>
        </section>

        <section id="how" className="scroll-mt-19 bg-wash">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-20">
            <h2 className="text-3xl sm:text-4xl">{home.howTitle}</h2>
            <ol className="mt-10 grid gap-8 md:grid-cols-3">
              {home.steps.map(([t, d]) => <li key={t} className="border-t-4 border-brand pt-4"><h3 className="text-xl">{t}</h3><p className="mt-2 text-soft">{d}</p></li>)}
            </ol>
          </div>
        </section>

        <section id="vision" className="scroll-mt-19 overflow-hidden bg-ink text-white">
          <div className="mx-auto grid max-w-6xl items-end gap-x-12 px-5 sm:px-8 lg:grid-cols-[1.1fr_1fr]">
            <div className="py-16 lg:py-24">
              <h2 className="text-xl text-white/80">{vision.name}</h2>
              <p className="mt-4 font-display text-3xl leading-tight font-semibold tracking-tight text-balance">{vision.promise}</p>
              <p className="mt-4 text-white/80">{vision.text[0]}</p>
              <p className="mt-10 text-xl">{home.closing}</p>
              <Link href={me ? "/app" : "/trial"} prefetch={false} className="mt-5 inline-flex min-h-13 items-center rounded-[10px] bg-white px-6 font-medium text-ink hover:bg-wash">{me ? "Open Connora" : home.trial}</Link>
            </div>
            <IntroScene className="mx-auto block w-full max-w-lg" />
          </div>
        </section>
      </main>
      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-10 text-soft sm:px-8">
        <Brand /><p className="max-w-[60ch]">{home.footer}</p>
      </footer>
    </>
  );
}
