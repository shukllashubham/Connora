"use client";

import { MONTHLY_PRICE, rupees } from "@connora/shared";
import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { signInProblem, SocialButtons, type Provider } from "./social-buttons";

type Mode = "sign-in" | "sign-up" | "forgot" | "reset";
const copy = {
  "sign-in": { title: "Welcome back.", text: "Pick up where you left off.", button: "Log in" },
  "sign-up": { title: "Try Connora free for 14 days", text: `Create your account, then set up your profile. After the trial, Connora costs ${rupees(MONTHLY_PRICE)} per user a month. Taking on projects and introducing people stay free.`, button: "Create account" },
  forgot: { title: "Reset your password", text: "We'll email you a link to choose a new one.", button: "Send me a link" },
  reset: { title: "Choose a new password", text: "You'll be logged out everywhere else.", button: "Save password" },
};

/** Sign-up and login in one card, for the home page. Sign-up comes first. */
export function HomeAuth({ providers }: { providers: Provider[] }) {
  const [mode, setMode] = useState<Mode>("sign-up");
  return <AuthForm key={mode} mode={mode} heading="h2" onSwitch={setMode} providers={providers} />;
}

export function AuthForm({ mode, token, heading: Heading = "h1", onSwitch, providers = [], problem }: {
  providers?: Provider[]; problem?: string; mode: Mode; token?: string; heading?: "h1" | "h2"; onSwitch?: (mode: Mode) => void;
}) {
  const to = (target: "sign-in" | "sign-up", text: string) => onSwitch
    ? <button type="button" className="link" onClick={() => onSwitch(target)}>{text}</button>
    : <Link className="link" href={`/${target}`}>{text}</Link>;
  const [error, setError] = useState(problem ? signInProblem(problem) : "");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const get = (k: string) => String(data.get(k) ?? "").trim();
    const email = get("email"), password = String(data.get("password") ?? "");
    setBusy(true);
    setError("");
    try {
      const { data: result, error: failed } =
        mode === "sign-in" ? await authClient.signIn.email({ email, password, callbackURL: "/app" })
        : mode === "sign-up" ? await authClient.signUp.email({ name: get("name"), email, password, callbackURL: "/app" })
        : mode === "forgot" ? await authClient.requestPasswordReset({ email, redirectTo: "/reset" })
        : await authClient.resetPassword({ newPassword: password, token: token ?? "" });
      if (failed?.code === "EMAIL_NOT_VERIFIED") setDone("Confirm your email first. We've just sent you a new link.");
      else if (failed) setError(failed.message ?? "That didn't work. Try again.");
      else if (mode === "forgot") setDone("If that email has an account, a link is on its way.");
      else if (mode === "reset") setDone("Your password is saved. You can log in now.");
      else if (mode === "sign-up" && !(result as { token?: string | null })?.token) setDone("Check your email and open the link to confirm your account.");
      else return window.location.assign("/app");
    } catch {
      setError("We couldn't reach Connora. Check your connection and try again.");
    }
    setBusy(false);
  }

  return (
    <>
      <Heading className={Heading === "h1" ? "text-3xl" : "text-2xl"}>{copy[mode].title}</Heading>
      {!done && <p className="mt-2 text-soft">{copy[mode].text}</p>}
      {!done && <SocialButtons providers={providers} onError={setError} />}
      {done ? <p role="status" className="mt-4 text-lg">{done}</p> : (
        <form onSubmit={submit} className="mt-5 space-y-4">
          {mode === "sign-up" && <Input label="Your name" name="name" autoComplete="name" maxLength={100} />}
          {mode !== "reset" && <Input label="Email" name="email" type="email" autoComplete="email" />}
          {mode !== "forgot" && (
            <Input label="Password" name="password" type="password" minLength={mode === "sign-in" ? undefined : 10} maxLength={128}
              hint={mode === "sign-in" ? undefined : "At least 10 characters"}
              autoComplete={mode === "sign-in" ? "current-password" : "new-password"} />
          )}
          {error && <p role="alert" className="font-medium text-bad">{error}</p>}
          <button className="btn w-full" disabled={busy}>{busy ? "One moment…" : copy[mode].button}</button>
        </form>
      )}
      <p className="mt-6 text-soft">
        {mode === "sign-in" && <>New to Connora? {to("sign-up", "Start your free trial")}<br /><Link className="link" href="/forgot">Forgot your password?</Link></>}
        {mode === "sign-up" && <>Already have an account? {to("sign-in", "Log in")}</>}
        {(mode === "forgot" || mode === "reset") && <Link className="link" href="/sign-in">Back to log in</Link>}
      </p>
    </>
  );
}

function Input({ label, name, hint, ...rest }: { label: string; name: string; hint?: string } & React.ComponentProps<"input">) {
  return (
    <div>
      <label htmlFor={name} className="font-medium">{label}</label>
      <input id={name} name={name} required {...rest} className="input mt-1.5" aria-describedby={hint ? `${name}-hint` : undefined} />
      {hint && <p id={`${name}-hint`} className="mt-1 text-sm text-soft">{hint}</p>}
    </div>
  );
}
