import type { Metadata } from "next";
import Link from "next/link";
import { ProfileForm } from "@/components/profile-form";
import { LinkLinkedin } from "@/components/link-linkedin";
import { PageHead } from "@/components/ui";
import { signInProviders } from "@/lib/providers";
import { requireMe } from "@/lib/session";

export const metadata: Metadata = { title: "Profile" };

export default async function Settings() {
  const me = await requireMe();
  const canLink = (await signInProviders()).includes("linkedin");
  return (
    <>
      <PageHead title="Your profile"><Link className="link" href={`/app/people/${me.id}`}>See what others see</Link></PageHead>
      {canLink && <LinkLinkedin />}
      <ProfileForm value={me.profile} />
    </>
  );
}
