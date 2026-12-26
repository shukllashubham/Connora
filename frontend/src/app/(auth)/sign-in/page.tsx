import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";
import { signInProviders } from "@/lib/providers";

export const metadata: Metadata = { title: "Log in" };

export default async function Page({ searchParams }: PageProps<"/sign-in">) {
  const { error } = await searchParams; // set when Google or LinkedIn sends someone back without signing in
  return <AuthForm mode="sign-in" providers={await signInProviders()} problem={typeof error === "string" ? error : undefined} />;
}
