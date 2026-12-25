import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Start your free trial" };

export default function Page() {
  return <AuthForm mode="sign-up" />;
}
