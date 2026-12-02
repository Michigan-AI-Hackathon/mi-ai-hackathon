"use client";

import { useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { claimSignupSource } from "@/lib/claim-source";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/client";

export default function PasswordLoginForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next")) ?? "/dashboard";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { submitter } = event.nativeEvent as SubmitEvent;
    const fields = new FormData(event.currentTarget, submitter);
    const credentials = {
      email: String(fields.get("email")).trim().toLowerCase(),
      password: String(fields.get("password")),
    };

    setError(null);
    setBusy(true);
    try {
      const supabase = createClient();
      const { data, error } = fields.get("intent") === "signup"
        ? await supabase.auth.signUp(credentials)
        : await supabase.auth.signInWithPassword(credentials);

      if (error) {
        // The database refuses sign-ups from non-Michigan emails; say that instead of a generic error.
        setError(error.message.includes("Database error") ? "Use your Michigan college or university email." : error.message);
        return;
      }
      if (!data.session) {
        setError("Check your email for a confirmation link before signing in.");
        return;
      }

      // The preview cookie takes precedence over real sessions on the server.
      document.cookie = "dev_preview=; Max-Age=0; path=/";
      await claimSignupSource(supabase);
      router.replace(next);
      router.refresh();
    } catch {
      setError("Could not sign in. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form method="post" onSubmit={submit} className="mt-8">
      <label htmlFor="email" className="label">School email</label>
      <input id="email" name="email" type="email" autoComplete="email" className="input" placeholder="you@school.edu" required />
      <label htmlFor="password" className="label mt-3">Password</label>
      <input id="password" name="password" type="password" autoComplete="current-password" minLength={6} className="input" required />
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
      <button type="submit" className="btn-primary mt-5 w-full py-3" disabled={busy}>{busy ? "Working…" : "Sign in"}</button>
      <button type="submit" name="intent" value="signup" className="btn mt-2 w-full" disabled={busy}>Create account</button>
    </form>
  );
}
