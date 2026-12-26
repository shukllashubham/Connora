import type { Notifications } from "@connora/backend/types";
import { showTime } from "@connora/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { readAll } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Empty, PageHead } from "@/components/ui";
import { get } from "@/lib/api";
import { requireMe } from "@/lib/session";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  await requireMe();
  const rows = await get<Notifications>("/notifications");
  return (
    <>
      <PageHead title="Notifications" action={rows.some((n) => !n.read) && <ActionForm action={readAll} submit="Mark all as read" quiet />} />
      {rows.length ? <ul className="rows">{rows.map((n) => (
        <li key={n.id}><Link href={n.href} className="block py-4 hover:text-brand">
          <span className={n.read ? "" : "font-semibold"}>{n.text}</span>{!n.read && <span className="sr-only"> (unread)</span>}<span className="block text-sm text-soft">{showTime(n.createdAt)}</span></Link></li>))}</ul>
        : <Empty>You&apos;re all caught up.</Empty>}
    </>
  );
}
