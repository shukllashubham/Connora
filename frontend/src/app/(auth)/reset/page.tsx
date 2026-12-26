import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Choose a new password", referrer: "no-referrer" };

export default async function Page({ searchParams }: PageProps<"/reset">) {
  const { token } = await searchParams;
  if (typeof token !== "string") {
    return <p className="text-lg">This link has expired or was already used. <Link className="link" href="/forgot">Ask for a new one</Link></p>;
  }
  return <AuthForm mode="reset" token={token} />;
}
