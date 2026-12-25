import type { Metadata } from "next";
import Link from "next/link";
import { ProfileForm } from "@/components/profile-form";
import { PageHead } from "@/components/ui";
import { requireMe } from "@/lib/session";

export const metadata: Metadata = { title: "Profile" };

export default async function Settings() {
  const me = await requireMe();
  return <><PageHead title="Your profile"><Link className="link" href={`/app/people/${me.id}`}>See what others see</Link></PageHead><ProfileForm value={me.profile} /></>;
}
