import { MONTHLY_PRICE, rupees } from "@connora/shared";
import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { Brand } from "@/components/brand";
import { IntroScene } from "@/components/intro-scene";
import { home } from "@/content/home";
import { getMe } from "@/lib/session";

export default async function Home() {
  const me = await getMe();
  return (
    <>
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
        <Brand />
        <nav aria-label="Main" className="flex items-center gap-1 sm:gap-5">
          <a href="#platform" className="hidden min-h-11 items-center font-medium text-soft hover:text-ink md:flex">Platform</a>
          <a href="#how" className="hidden min-h-11 items-center font-medium text-soft hover:text-ink md:flex">How it works</a>
          {me ? <Link href="/app" className="btn">Open Connora</Link> : (
            <>
              <Link href="/sign-in" className="flex min-h-11 items-center px-3 font-medium">Log in</Link>
              <Link href="/trial" prefetch={false} className="btn">Start free trial</Link>
            </>
          )}
        </nav>
      </header>
      <main>
        <section className="bg-brand text-white">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-14 sm:px-8 lg:grid-cols-[1.35fr_1fr] lg:py-24">
            <div>
              <h1 className="text-[clamp(2.2rem,4.6vw,3.6rem)] leading-[1.06] tracking-[-0.03em]">{home.headline}</h1>
              <p className="mt-6 max-w-[54ch] text-lg text-white/90">{home.lede}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href={me ? "/app" : "/trial"} prefetch={false} className="inline-flex min-h-13 items-center rounded-[10px] bg-white px-6 font-medium text-ink hover:bg-wash">{me ? "Open Connora" : home.trial}</Link>
                <a href="#how" className="inline-flex min-h-13 items-center rounded-[10px] border border-white/60 px-6 font-medium hover:border-white">{home.how}</a>
              </div>
              {!me && <p className="mt-4 text-white/90">Then {rupees(MONTHLY_PRICE)} per user a month.</p>}
            </div>
            <div className="rounded-2xl bg-white p-6 text-ink sm:p-8">
              {me ? (
                <><h2 className="text-2xl">Welcome back, {me.name}</h2><p className="mt-2 mb-6 text-soft">Pick up where you left off.</p><Link href="/app" className="btn w-full">Open Connora</Link></>
              ) : <AuthForm mode="sign-in" heading="h2" />}
            </div>
          </div>
        </section>

        <section id="platform" className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-24">
          <h2 className="max-w-[30ch] text-3xl sm:text-4xl">{home.platformTitle}</h2>
          <ol className="mt-12">
            {home.platform.map((p) => (
              <li key={p.name} className="grid gap-x-12 gap-y-3 border-t border-line py-9 md:grid-cols-[1fr_1.5fr]">
                <h3 className="text-2xl">{p.name}<span className="mt-1 block text-lg font-medium text-brand">{p.promise}</span></h3>
                <div className="max-w-[65ch] space-y-3 text-lg text-soft">{p.text.map((t) => <p key={t}>{t}</p>)}</div>
              </li>
            ))}
          </ol>
        </section>

        <section id="how" className="bg-wash">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-20">
            <h2 className="text-3xl sm:text-4xl">{home.howTitle}</h2>
            <ol className="mt-10 grid gap-8 md:grid-cols-3">
              {home.steps.map(([t, d]) => <li key={t} className="border-t-4 border-brand pt-4"><h3 className="text-xl">{t}</h3><p className="mt-2 text-soft">{d}</p></li>)}
            </ol>
          </div>
        </section>

        <section className="overflow-hidden bg-ink text-white">
          <div className="mx-auto grid max-w-6xl items-end gap-x-12 px-5 sm:px-8 lg:grid-cols-[1.1fr_1fr]">
            <div className="py-16 lg:py-24">
              <h2 className="text-xl text-white/80">{home.visionTitle}</h2>
              <p className="mt-4 font-display text-3xl leading-tight font-semibold tracking-tight text-balance">{home.vision}</p>
              <p className="mt-12 text-xl">{home.closing}</p>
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
