import type { Metadata } from "next";
import Link from "next/link";
import { requestPricing } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Area, Field } from "@/components/ui";
import { getMe } from "@/lib/session";

export const metadata: Metadata = { title: "Request pricing" };

export default async function Pricing() {
  const me = await getMe();
  return (
    <>
      <h1 className="text-3xl">Request pricing</h1>
      <p className="mt-2 mb-5 text-soft">Leave your details and we&apos;ll email you.{!me && " You can still try Connora free for 14 days."}</p>
      <ActionForm action={requestPricing} submit="Request pricing" pendingText="Sending…" className="space-y-4">
        <Field label="Your name" name="name" required maxLength={100} autoComplete="name" defaultValue={me?.name} />
        <Field label="Email" name="email" type="email" required maxLength={254} autoComplete="email" defaultValue={me?.email} />
        <Area label="What would you like to use Connora for?" name="note" rows={3} maxLength={1000} />
        {/* Only programs that fill in every field see this one. */}
        <input name="trap" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      </ActionForm>
      <p className="mt-6 text-soft">{me ? <Link className="link" href="/app">Back to Connora</Link> : <Link className="link" href="/sign-up">Start your free trial</Link>}</p>
    </>
  );
}
