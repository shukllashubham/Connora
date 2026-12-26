"use client";

import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { icons } from "./social-buttons";
import { Badge } from "./ui";

/** Connects someone's own LinkedIn account to their Connora login. */
export function LinkLinkedin() {
  const [linked, setLinked] = useState<boolean | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (new URLSearchParams(location.search).has("error")) setError("LinkedIn wasn't connected. It may already belong to another Connora account.");
    authClient.listAccounts().then(({ data }) => setLinked(data ? data.some((a) => a.providerId === "linkedin") : null), () => {});
  }, []);
  async function connect() {
    setError("");
    const answer = await authClient.linkSocial({ provider: "linkedin", callbackURL: "/app/settings", errorCallbackURL: "/app/settings" }).catch(() => ({ error: true }));
    if (answer.error) setError("We couldn't open LinkedIn. Try again in a moment.");
  }
  if (linked === null && !error) return null;
  return (
    <section className="panel mb-8 flex max-w-2xl flex-wrap items-center justify-between gap-4" aria-label="LinkedIn">
      <p className="min-w-0 flex-1 basis-64 text-soft">{linked ? "You can log in to Connora with LinkedIn." : "Connect LinkedIn to log in with one click."}</p>
      {linked ? <Badge tone="good">LinkedIn connected</Badge> : <button type="button" onClick={connect} className="btn-quiet inline-flex items-center gap-2.5">{icons.linkedin}Connect LinkedIn</button>}
      {error && <p role="alert" className="basis-full font-medium text-bad">{error}</p>}
    </section>
  );
}
