"use client";
import { authClient } from "@/lib/auth-client";

export function SignOut() {
  return (
    <button className="min-h-11 px-3 text-left font-medium text-soft hover:text-ink"
      onClick={async () => { await authClient.signOut(); window.location.assign("/"); }}>
      Log out
    </button>
  );
}
