import { MONTHLY_PRICE, rupees } from "@connora/shared";
import Link from "next/link";
import { Art } from "@/components/art";
import { HomeAuth } from "@/components/auth-form";
import { Brand } from "@/components/brand";
import { SiteHeader } from "@/components/site-header";
import { home } from "@/content/home";
import { signInProviders } from "@/lib/providers";
import { getMe } from "@/lib/session";

type Part = { label: string; promise: string; text: readonly string[]; small?: boolean };
const Copy = ({ label, promise, text, small }: Part) => (
  <>
    <p className="font-medium text-(--mark)">{label}</p>
    <h2 className={`mt-2 leading-[1.12] ${small ? "max-w-[26ch] text-[clamp(1.5rem,3.2vw,2.25rem)]" : "max-w-[18ch] text-[clamp(1.75rem,4.6vw,3.1rem)]"}`}>{promise}</h2>
    {text.map((t) => <p key={t} className="mt-4 max-w-[58ch]">{t}</p>)}
  </>
);

export default async function Home() {
  const me = await getMe();
  return (
    <>
      <SiteHeader signedIn={Boolean(me)} brand={<Brand />} />
      <main>
        <section className="is-in mx-auto max-w-6xl px-5 py-10 sm:px-8 lg:py-14">
          <div className="grid items-center gap-10 lg:grid-cols-[1.25fr_1fr] lg:gap-14">
            <div>
              <h1 className="text-[clamp(1.9rem,4.4vw,3.1rem)] leading-[1.08] tracking-[-0.03em]">{home.headline}</h1>
              <p className="mt-5 max-w-[50ch] text-lg text-soft">{home.lede}</p>
              <a href="#how" className="link mt-5 inline-flex min-h-11 items-center">{home.how}</a>
            </div>
            <div id="trial" className="scroll-mt-6 rounded-2xl border border-line p-6 shadow-[0_18px_44px_rgb(33_85_114/.13)] sm:p-8">
              {me ? (
                <><h2 className="text-2xl">Welcome back, {me.name}</h2><p className="mt-2 mb-6 text-soft">Pick up where you left off.</p><Link href="/app" className="btn w-full">Open Connora</Link></>
              ) : (
                <>
                  <HomeAuth providers={await signInProviders()} />
                  <p className="mt-4 border-t border-line pt-4 text-sm text-soft"><strong className="text-ink">Free access</strong> {home.free}</p>
                </>
              )}
            </div>
          </div>
          <p className="mt-14 max-w-[62ch] font-medium">{home.platform}</p>
          <ul className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-5">
            {home.points.map((p, i) => (
              <li key={p.id} className="last:max-md:col-span-2">
                <a href={`#${p.id}`} className="group block h-full rounded-[14px] border border-line bg-white p-3.5 text-sm font-semibold transition-colors hover:bg-ink hover:text-white">
                  <Art name={p.id} className="mx-auto mb-3 max-md:max-w-40" />
                  <span className="mr-2 text-brand group-hover:text-[#8fc3de]">{i + 1}</span>{"tile" in p ? p.tile : p.name}
                </a>
              </li>
            ))}
          </ul>
        </section>

        {home.points.map((p, i) => {
          const main = { label: `${i + 1}. ${p.name}`, promise: p.promise, text: p.text };
          return (
            <section key={p.id} id={p.id} data-theme={p.theme} className="theme-page grid min-h-[calc(100svh-76px)] items-center py-12">
              {"also" in p ? (
                <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 sm:px-8 md:grid-cols-2 md:gap-0 md:divide-x md:divide-(--rule)">
                  <div className="md:pr-12"><Art name={p.id} className="mb-6 max-w-50 md:max-w-68" /><Copy {...main} small /></div>
                  <div className="md:pl-12"><Art name="independent" className="mb-6 max-w-50 md:max-w-68" /><Copy label={p.also.name} promise={p.also.promise} text={[p.also.text]} small /></div>
                </div>
              ) : (
                <div className="mx-auto grid w-full max-w-6xl items-center gap-8 px-5 sm:px-8 md:grid-cols-2 md:gap-16">
                  <Art name={p.id} className={`max-w-70 md:max-w-none ${p.id === "gtm" ? "" : "md:order-1"}`} />
                  <div><Copy {...main} small={p.id === "vision"} /></div>
                </div>
              )}
            </section>
          );
        })}

        <section id="how" className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-24">
          <h2 className="text-3xl sm:text-4xl">{home.howTitle}</h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {home.steps.map(([t, d]) => <li key={t} className="border-t-4 border-brand pt-4"><h3 className="text-xl">{t}</h3><p className="mt-2 text-soft">{d}</p></li>)}
          </ol>
        </section>

        <section data-theme="ink">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-24">
            <h2 className="text-3xl text-white sm:text-4xl">{home.closing}</h2>
            <p className="mt-3 text-lg">{home.closingText} Then {rupees(MONTHLY_PRICE)} per user a month.</p>
            <Link href={me ? "/app" : "/trial"} prefetch={false} className="mt-6 inline-flex min-h-13 items-center rounded-[10px] bg-white px-6 font-medium text-ink hover:bg-wash">{me ? "Open Connora" : home.trial}</Link>
          </div>
        </section>
      </main>
      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-10 text-soft sm:px-8">
        <Brand /><p className="max-w-[60ch]">{home.footer}</p>
      </footer>
    </>
  );
}
