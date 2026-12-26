import { isActive, showTime, trialDaysLeft, usesOnlyFree } from "@connora/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { Nav } from "@/components/nav";
import { SignOut } from "@/components/sign-out";
import { requireMe } from "@/lib/session";

export const metadata: Metadata = { robots: { index: false } };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await requireMe();
  const { unread } = me;
  const { isAdmin, trialEndsAt, paidUntil, goals } = me.profile;
  const free = usesOnlyFree(goals);
  const days = trialDaysLeft(trialEndsAt);
  const paid = paidUntil && new Date(paidUntil) > new Date();
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="border-b border-line bg-wash lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between px-5 py-4 lg:py-6"><Brand href="/app" /></div>
        <Nav admin={me.profile.isAdmin} />
        {!isAdmin && <p className="mx-5 mb-3 text-sm text-soft lg:mt-6 lg:mb-0">
          {paid ? `Paid until ${showTime(paidUntil)}` : free ? "Free for freelancers and introducers" : days > 0 ? `Free trial: ${days} ${days === 1 ? "day" : "days"} left` : "Your free trial has ended"}
          {!paid && !free && <Link href="/pricing" className="link block w-fit py-1">Request pricing</Link>}
        </p>}
        <div className="flex flex-wrap px-3 pb-2 lg:mt-auto lg:flex-col lg:px-4 lg:pb-6">
          <Link href="/app/notifications" className="flex min-h-11 items-center gap-2 px-3 font-medium text-soft hover:text-ink">
            Notifications{unread > 0 && <span className="rounded-md bg-brand px-1.5 text-sm text-white">{unread}</span>}
          </Link>
          <Link href="/app/settings" className="flex min-h-11 items-center px-3 font-medium text-soft hover:text-ink">Profile</Link>
          <SignOut />
        </div>
      </aside>
      <main className="mx-auto w-full max-w-5xl min-w-0 px-5 py-8 sm:px-8 lg:py-12">
        {!isActive(me.profile) && !free && (
          <section className="panel mb-8" aria-label="Your account is paused">
            <p className="font-medium">{paidUntil ? "Your paid month has ended, so new activity is paused." : "Your free trial has ended, so new activity is paused."}</p>
            <p className="mt-1 max-w-[65ch] text-soft">
              You can still see everything, finish agreed work, send messages and settle money. Taking on projects and introducing people are free. To hire, ask for introductions, get new leads or use funding again, request pricing.
            </p>
            <Link href="/pricing" className="btn mt-4">Request pricing</Link>
          </section>
        )}
        {children}
      </main>
    </div>
  );
}
