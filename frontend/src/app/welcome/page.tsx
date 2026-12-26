import type { Me } from "@connora/backend/types";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { ProfileForm } from "@/components/profile-form";
import { StartGoals } from "@/components/start-goals";
import { get } from "@/lib/api";

export const metadata: Metadata = { title: "Set up your profile" };

export default async function Welcome() {
  const me = await get<Me>("/me");
  if (me.profile) redirect("/app");
  return (
    <main className="mx-auto max-w-2xl px-5 py-8">
      <Brand />
      <h1 className="mt-12 text-3xl">Welcome, {me.name}</h1>
      <p className="mt-2 mb-8 text-soft">Your free trial has started. Set up your profile so people know who they&apos;re dealing with.</p>
      <ProfileForm />
      <StartGoals />
    </main>
  );
}
