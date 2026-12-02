import Link from "next/link";
import { redirect } from "next/navigation";
import Logo from "@/components/Logo";
import PayButton from "@/components/PayButton";
import PromoRedeem from "@/components/PromoRedeem";
import { startCheckout } from "@/app/actions";
import { currentFee } from "@/lib/config";
import { money, priceFor, type Sponsorship } from "@/lib/pricing";
import { requireStudent } from "@/lib/session";

const STEPS = ["Build your profile", "Complete payment", "Find your team"] as const;

// Registration step 2. Students see the rest of the site only after this.
export default async function PayPage({ searchParams }: { searchParams: Promise<{ paid?: string; sponsor?: string }> }) {
  const sp = await searchParams;
  const { supabase, profile } = await requireStudent({ allowUnpaid: true });
  if (profile.paid_at || profile.is_admin) redirect(sp.paid ? "/dashboard?welcome=1" : "/dashboard");

  const fee = currentFee();
  const { data } = await supabase.rpc("my_sponsorship");
  const sponsorship = data as Sponsorship | null;
  const quote = priceFor(fee.cents, sponsorship?.subsidy_pct ?? 0);
  const covered = quote.subsidyCents > 0;
  const free = quote.dueCents === 0;

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-5 py-6 sm:px-10">
      {/* Back from Stripe before the webhook lands: check again every few seconds. */}
      {sp.paid && <meta httpEquiv="refresh" content="3" />}
      <div className="flex items-center justify-between gap-3">
        <Logo />
        <form action="/auth/signout" method="post" className="flex items-center gap-2 text-sm text-muted">
          <span className="hidden sm:inline">Signed in as {profile.email}</span>
          <button className="link-draw min-h-11 hover:text-ink">Sign out</button>
        </form>
      </div>

      <ol className="mt-8 flex gap-2" aria-label="Registration progress">
        {STEPS.map((s, i) => (
          <li key={s} className="flex-1" aria-current={i === 1 ? "step" : undefined}>
            <span className={`block h-1.5 rounded-full ${i <= 1 ? "bg-ink" : "bg-line"}`} />
            <span className={`mt-2 block text-[13px] font-medium ${i === 1 ? "text-ink" : "text-muted"}`}>{i + 1}. {s}</span>
          </li>
        ))}
      </ol>

      <main className="rise pt-10">
        {sp.paid ? (
          <div role="status">
            <h1 className="font-heading text-4xl font-bold">Confirming your payment…</h1>
            <p className="mt-3 text-[15px] text-muted">Stripe received it. This page moves on by itself in a few seconds.</p>
          </div>
        ) : (<>
          <h1 className="font-heading text-4xl font-bold sm:text-[2.75rem]">Complete payment</h1>
          <p className="mt-2 text-[15px] text-muted">Paying reserves your spot. You don&apos;t need a team: after this you can find one or get matched.</p>
          {sp.sponsor === "changed" && (
            <p role="status" className="mt-6 rounded-lg border border-warn/40 bg-warn/10 px-4 py-3 text-[15px]">Your school&apos;s discount changed, so we couldn&apos;t apply it. The price below is up to date.</p>
          )}

          <section className="mt-8 rounded-2xl border-2 border-ink bg-card p-6 sm:p-8" aria-labelledby="fee-h">
            <p className="eyebrow text-muted">Registration fee</p>
            <h2 id="fee-h" className="mt-1 font-heading text-3xl font-bold">
              {free ? "Your school covers your registration" : covered ? <>{money(quote.dueCents)} <span className="text-lg font-medium text-muted line-through">{money(quote.baseCents)}</span></> : money(quote.dueCents)}
            </h2>
            <p className="mt-1 text-[15px] text-muted">
              {covered
                ? <>{sponsorship?.label ? `${sponsorship.label}: ` : ""}your school covers {money(quote.subsidyCents)}{free ? ", so you pay nothing." : "."}</>
                : <>Non-refundable. Card payment through Stripe.</>}
            </p>
            <form action={startCheckout} className="mt-5"><PayButton label={free ? "Claim your free spot" : `Pay ${money(quote.dueCents)}`} pendingLabel={free ? "Claiming…" : undefined} /></form>
            {!covered && <p className="mt-3 text-[13px] text-muted">*School-level discount applied automatically if your school covers it.</p>}
            {!free && <PromoRedeem />}
          </section>

          <p className="mt-6 text-sm text-muted"><Link href="/onboarding" className="link-draw text-ink">Edit your profile</Link></p>
        </>)}
      </main>
    </div>
  );
}
