import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";
import { signInProviders } from "@/lib/providers";

export const metadata: Metadata = { title: "Start your free trial" };

export default async function Page() {
  return <AuthForm mode="sign-up" providers={await signInProviders()} />;
}
