"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { safeNext } from "@/lib/safe-next";
import { claimSignupSource } from "@/lib/claim-source";

export default function LoginForm() {
  const supabase = createClient();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next")) ?? "/dashboard";
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [error, setError] = useState<string | null>(
    params.get("error") === "link" ? "That sign-in link expired or was opened in a different browser. Enter your email to get a new one." : null,
  );
  const [busy, setBusy] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [dest, setDest] = useState(next);

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const clean = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean)) return setError("Enter a full email address, like you@school.edu.");
    setBusy(true);
    const { data: schools, error: lookupError } = await supabase.rpc("schools_for_email", { p_email: clean });
    if (lookupError) {
      console.error("School lookup failed:", lookupError); // shows the real cause in the browser console
      setBusy(false);
      return setError("We couldn't check your email right now. Try again in a minute.");
    }
    // Judges added by an organizer may use a non-school email and land in the judge area.
    let to = next;
    let judge = false;
    let organizer = false;
    if (!schools?.length) {
      const [{ data: isJudge }, { data: isOrganizer }] = await Promise.all([
        supabase.rpc("judge_invited", { p_email: clean }),
        supabase.rpc("organizer_invited", { p_email: clean }),
      ]);
      judge = !!isJudge;
      organizer = !!isOrganizer;
      if (judge && !params.get("next")) to = "/judge";
      if (organizer && !params.get("next")) to = "/admin";
    }
    setDest(to);
    if (!schools?.length && !judge && !organizer) {
      setBusy(false);
      return setError(`@${clean.split("@")[1]} isn't on our list of Michigan schools. Use your school email. If your school is missing, email aihackathonumich@gmail.com.`);
    }
    const { error: otpError } = await supabase.auth.signInWithOtp({
      email: clean,
      options: { shouldCreateUser: true, emailRedirectTo: `${window.location.origin}/auth/confirm?next=${encodeURIComponent(to)}` },
    });
    setBusy(false);
    if (otpError) console.error("Sending code failed:", otpError);
    if (otpError) {
      const wait = otpError.message.match(/after (\d+) seconds/)?.[1];
      return setError(
        otpError.status !== 429
          ? "We couldn't send the email. Try again in a minute."
          : wait
            ? `We just sent you an email. Check your inbox and spam, or request a new one in ${wait} seconds.`
            : "We've hit our limit on sign-in emails for the moment. Check your inbox and spam for an earlier email, or try again later.",
      );
    }
    setEmail(clean);
    setStep("code");
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const { error: verifyError } = await supabase.auth.verifyOtp({ email, token: code.trim(), type: "email" });
    setBusy(false);
    if (verifyError) return setError("That code didn't work. Check the latest email we sent, or request a new code.");
    await claimSignupSource(supabase);
    router.replace(dest);
    router.refresh();
  }

  return step === "email" ? (
    <form onSubmit={sendCode} className="mt-8" noValidate>
      <label htmlFor="email" className="label">School email</label>
      <input id="email" type="email" autoComplete="email" required className="input" placeholder="you@school.edu"
        value={email} onChange={(e) => setEmail(e.target.value)} aria-describedby={error ? "err" : undefined} />
      {error && <p id="err" role="alert" className="mt-2 text-sm text-danger">{error}</p>}
      <button className="btn-primary mt-5 w-full py-3" disabled={busy}>{busy ? "Sending…" : "Email me a link"}</button>
      <p className="mt-3 text-[13px] text-muted">No password to remember or reset. New here? This same step creates your account.</p>
    </form>
  ) : (
    <div className="mt-8">
      <div className="panel">
        <p className="text-[16px] font-semibold">Check your email</p>
        <p className="mt-1 text-[15px] text-muted"><strong className="text-ink">{email}</strong></p>
      </div>
      {!showCode ? (
        <button type="button" className="btn mt-4 px-0 text-primary hover:underline" onClick={() => setShowCode(true)}>
          Enter a code instead
        </button>
      ) : (
        <form onSubmit={verify} className="mt-4">
          <label htmlFor="code" className="label">6-digit code</label>
          <input id="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required className="input text-center font-heading text-2xl tracking-[0.4em]"
            value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} autoFocus />
          {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
          <button className="btn-primary mt-4 w-full py-3" disabled={busy || code.length < 6}>{busy ? "Checking…" : "Sign in"}</button>
        </form>
      )}
      <button type="button" className="btn mt-2 w-full text-muted hover:text-ink" onClick={() => { setStep("email"); setCode(""); setError(null); setShowCode(false); }}>
        Different email
      </button>
    </div>
  );
}
