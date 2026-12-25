import { MONTHLY_PRICE, rupees, trialDaysLeft } from "@connora/shared";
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
  const days = trialDaysLeft(me.profile.trialEndsAt);
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="border-b border-line bg-wash lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between px-5 py-4 lg:py-6"><Brand href="/app" /></div>
        <Nav admin={me.profile.isAdmin} />
        <p className="mx-5 mb-3 text-sm text-soft lg:mt-6 lg:mb-0">
          {days > 0 ? `Free trial: ${days} ${days === 1 ? "day" : "days"} left` : "Your free trial has ended"}
          <span className="block">{days > 0 ? "Then " : "Connora costs "}{rupees(MONTHLY_PRICE)} a month</span>
        </p>
        <div className="flex flex-wrap px-3 pb-2 lg:mt-auto lg:flex-col lg:px-4 lg:pb-6">
          <Link href="/app/notifications" className="flex min-h-11 items-center gap-2 px-3 font-medium text-soft hover:text-ink">
            Notifications{unread > 0 && <span className="rounded-md bg-brand px-1.5 text-sm text-white">{unread}</span>}
          </Link>
          <Link href="/app/settings" className="flex min-h-11 items-center px-3 font-medium text-soft hover:text-ink">Profile</Link>
          <SignOut />
        </div>
      </aside>
      <main className="mx-auto w-full max-w-5xl min-w-0 px-5 py-8 sm:px-8 lg:py-12">{children}</main>
    </div>
  );
}
