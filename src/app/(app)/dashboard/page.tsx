import Link from "next/link";
import Avatar from "@/components/Avatar";
import Countdown from "@/components/Countdown";
import PayButton from "@/components/PayButton";
import Banners from "@/components/Banners";
import PlacementNotice from "@/components/PlacementNotice";
import PromoRedeem from "@/components/PromoRedeem";
import { SeatPips } from "@/components/Seats";
import { chooseTeamPath, startCheckout } from "@/app/actions";
import { EVENT, LOCK_DEADLINE_LABEL, currentFee } from "@/lib/config";
import { money, priceFor, type Sponsorship } from "@/lib/pricing";
import { requireStudent } from "@/lib/session";
import type { Student } from "@/lib/types";

function Step({ n, done, current, title, last, children }: { n: number; done: boolean; current: boolean; title: string; last?: boolean; children?: React.ReactNode }) {
  return (
    <li className="relative flex gap-5 pb-8 last:pb-0">
      {!last && <span aria-hidden className={`absolute left-[15px] top-9 h-[calc(100%-2.25rem)] w-px ${done ? "bg-accent" : "bg-line"}`} />}
      <span aria-hidden className={`relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold transition-all ${done ? "bg-ink text-card" : current ? "bg-accent text-hero ring-4 ring-accent/25" : "border border-line bg-card text-muted"}`}>
        {done ? <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="m4.5 10.5 3.5 3.5 7.5-8" /></svg> : n}
      </span>
      <div className="min-w-0 flex-1 pt-1">
        <p className={`font-heading text-lg font-semibold ${!done && !current ? "text-muted" : ""}`}>{title}<span className="sr-only">{done ? " (done)" : current ? " (next)" : " (later)"}</span></p>
        {children && <div className="mt-1.5 text-[15px] leading-relaxed text-muted">{children}</div>}
      </div>
    </li>
  );
}

function TeamPathChoice({ current }: { current: "place_me" | "own_team" | "have" | null }) {
  const options = [["place_me", "Automated team matching"], ["own_team", "I'll find my own"], ["have", "I already have teammates"]] as const;
  return (
    <div className="mt-5 border-t border-line pt-5">
      <h3 className="font-heading text-lg font-semibold">How would you like to find a team?</h3>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {options.map(([v, label]) => (
          <form key={v} action={chooseTeamPath.bind(null, v)}>
            <button aria-pressed={current === v} className={`${current === v ? "btn-primary" : "btn-secondary"} h-full w-full text-left`}>{current === v && <span aria-hidden>✓ </span>}{label}</button>
          </form>
        ))}
      </div>
      <p className="mt-2 text-[13px] text-muted">With automated matching you can still browse and join a team yourself until matching runs.</p>
    </div>
  );
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ paid?: string; welcome?: string; claimed?: string; sponsor?: string }> }) {
  const sp = await searchParams;
  const { supabase, profile } = await requireStudent();
  const [{ data: membership }, { data: settings }] = await Promise.all([
    supabase.from("team_members").select("team_id, teams(name, locked_at)").eq("user_id", profile.id).maybeSingle(),
    supabase.from("app_settings").select("lock_deadline, require_payment").single(),
  ]);
  const { data: judgeMe } = await supabase.rpc("judge_me");
  const { data: pts } = await supabase.rpc("my_points");
  const { data: recent } = await supabase.from("point_ledger").select("id, label, points").eq("user_id", profile.id).order("created_at", { ascending: false }).limit(3);
  const team = membership?.teams as unknown as { name: string; locked_at: string | null } | null;
  let members: Student[] = [];
  if (membership) {
    const { data } = await supabase.from("student_directory").select("*").eq("team_id", membership.team_id);
    members = (data ?? []) as Student[];
  }
  const teamSize = members.length;
  const paid = !!profile.paid_at;
  const fee = currentFee();
  // What this student's school covers (worked out in the database from their verified school).
  const { data: sponsorData } = paid ? { data: null } : await supabase.rpc("my_sponsorship");
  const quote = priceFor(fee.cents, ((sponsorData as Sponsorship | null)?.subsidy_pct) ?? 0);
  const sponsorship = sponsorData as Sponsorship | null;
  const covered = quote.subsidyCents > 0;
  const free = quote.dueCents === 0;
  const payLabel = free ? "Claim your free spot" : `Pay ${money(quote.dueCents)}`;
  const pass = paid ? (
    <div className="panel rise" style={{ "--i": 1 } as React.CSSProperties}>
      <p className="eyebrow text-muted">Event check-in</p>
      {profile.checked_in_at
        ? <p className="mt-2 font-heading text-lg font-semibold">Checked in</p>
        : <>
            <p className="mt-2 text-[15px]">Scan the QR code at the venue to check in.</p>
            <Link href="/checkin" className="link-draw mt-2 inline-block text-sm font-medium text-ink">How check-in works</Link>
          </>}
    </div>
  ) : null;
  const pointsCard = (
    <div className="panel rise" style={{ "--i": 2 } as React.CSSProperties}>
      <p className="eyebrow text-muted">Workshop points</p>
      <p className="mt-2 font-heading text-4xl font-bold tabular-nums">{(pts as number | null) ?? 0}</p>
      {(recent ?? []).length > 0
        ? <ul className="mt-2 space-y-0.5 text-sm text-muted">{(recent ?? []).map((r) => <li key={r.id} className="flex justify-between gap-2"><span className="truncate">{r.label}</span><span className="font-mono">+{r.points}</span></li>)}</ul>
        : <p className="mt-2 text-sm text-muted">Scan the QR codes at workshops to earn points.</p>}
      <Link href="/points" className="link-draw mt-2 inline-block text-sm font-medium text-ink">History and prizes</Link>
    </div>
  );
  const first = profile.full_name?.split(" ")[0] ?? "there";
  const teamComplete = !!team?.locked_at;
  const flags = [true, paid, teamComplete];
  const current = flags.findIndex((f) => !f);

  return (
    <div>
      {(profile.is_admin || judgeMe) && (
        <div className="mb-8 flex flex-wrap gap-3">
          {profile.is_admin && <Link href="/admin" className="btn-primary px-6 py-3">Organizer dashboard</Link>}
          {judgeMe && <Link href="/judge" className="btn-primary px-6 py-3">Judge dashboard</Link>}
        </div>
      )}
      <div className="rise mb-10 flex flex-wrap items-end justify-between gap-6">
        <div className="flex items-center gap-5">
          <div>
            <h1 className="mt-1 font-heading text-4xl font-bold sm:text-5xl">{sp.welcome ? `Welcome, ${first}.` : `Hi, ${first}.`}</h1>
          </div>
        </div>
        <Link href="/onboarding" aria-label="Edit your profile" className="rounded-full transition-transform hover:scale-105">
          <Avatar url={profile.avatar_url} name={profile.full_name} size={88} />
        </Link>
      </div>

      <Banners />

      {sp.paid && !paid && (
        <p role="status" className="mb-6 rounded-lg border border-accent/40 bg-accent/10 px-4 py-3 text-[15px]">
          Payment received. It can take a few seconds to show up here, so refresh in a moment.
        </p>
      )}

      {sp.claimed && paid && (
        <p role="status" className="mb-6 rounded-lg border border-accent/40 bg-accent/10 px-4 py-3 text-[15px]">You&apos;re registered. Your fee is taken care of.</p>
      )}
      {sp.sponsor === "changed" && !paid && (
        <p role="status" className="mb-6 rounded-lg border border-warn/40 bg-warn/10 px-4 py-3 text-[15px]">Your school&apos;s sponsorship changed, so we couldn&apos;t apply it. The price below is up to date.</p>
      )}

      {paid && !team && profile.placement_pref === "place_me" && <div className="mb-6"><PlacementNotice /></div>}

      {pass && <div className="mb-6 lg:hidden">{pass}</div>}

      <section className="rise mb-6 rounded-2xl border-2 border-ink bg-card p-6 sm:p-8" aria-labelledby="next-h">
        {current === 1 && (<>
          {covered ? (<>
            <p className="eyebrow text-muted">School sponsorship</p>
            <h2 id="next-h" className="mt-1 font-heading text-2xl font-bold">{free ? "Your school covers your registration" : `Your school covers ${money(quote.subsidyCents)} of your registration`}</h2>
            <p className="mt-1 text-[15px] text-muted">{sponsorship?.label ? `${sponsorship.label}: ` : ""}{free ? <>The {money(quote.baseCents)} fee is paid for. You don&apos;t owe anything.</> : <>The fee is {money(quote.baseCents)}. You pay {money(quote.dueCents)}.</>}</p>
          </>) : (
            <>
              <h2 id="next-h" className="mt-1 font-heading text-2xl font-bold">Complete payment</h2>
              <p className="mt-1 text-[15px] text-muted">Your {fee.label} registration fee reserves your spot. No team needed.</p>
            </>
          )}
          <form action={startCheckout} className="mt-4"><PayButton label={payLabel} pendingLabel={free ? "Claiming…" : undefined} /></form>
          {!covered && <p className="mt-3 text-[13px] text-muted">*School-level discount applied automatically if your school covers it.</p>}
          {!free && <PromoRedeem />}
        </>)}
        {current === 2 && (<>
          <h2 id="next-h" className="mt-1 font-heading text-2xl font-bold">{team ? "Finish your team" : "Find your team"}</h2>
          {team ? <>
            <p className="mt-1 text-[15px] text-muted">{teamSize} of 4 teammates are on {team.name}. Add the remaining people, then lock in your team.</p>
            <div className="mt-4"><Link href="/team" className="btn-primary">My team</Link></div>
          </> : <>
            <p className="mt-1 text-[15px] text-muted">Browse teams and people, or choose how you&apos;d like to get matched.</p>
            <div className="mt-4 flex flex-wrap gap-2"><Link href="/teams" className="btn-primary">Teams</Link><Link href="/people" className="btn-secondary">Find teammates</Link></div>
            <TeamPathChoice current={profile.placement_pref ?? (profile.looking_for_team ? null : "have")} />
          </>}
        </>)}
        {current === -1 && (<>
          <h2 id="next-h" className="mt-1 font-heading text-2xl font-bold">You&apos;re all set</h2>
          {!team?.locked_at && <p className="mt-1 text-[15px] text-muted">Lock in your team by {settings?.lock_deadline ? new Date(settings.lock_deadline).toLocaleDateString(undefined, { month: "long", day: "numeric" }) : LOCK_DEADLINE_LABEL.toLowerCase()}.</p>}
          <div className="mt-4 flex flex-wrap gap-2"><Link href="/team" className="btn-primary">My team</Link><Link href="/messages" className="btn-secondary">Team chat</Link></div>
        </>)}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <section className="panel rise p-6 sm:p-8" style={{ "--i": 2 } as React.CSSProperties}>
          <h2 className="mb-7 font-heading text-xl font-semibold">Checklist</h2>
          <ol>
            <Step n={1} done current={false} title="Build your profile">
              Profile complete. <Link href="/onboarding" className="link-draw text-ink">Edit profile</Link>
            </Step>
            <Step n={2} done={paid} current={current === 1} title={paid ? "Payment complete" : free ? "Complete payment — your spot is free" : "Complete payment"}>
              {paid ? <>Paid {new Date(profile.paid_at!).toLocaleDateString()}.</> : covered ? <>School sponsorship covers {money(quote.subsidyCents)}.</> : <>Your registration fee is {fee.label}.</>}
            </Step>
            <Step n={3} done={teamComplete} current={current === 2} last title={teamComplete ? `Team ${team?.name} locked in` : team ? `Finish team ${team.name}` : "Find your team"}>
              {team && (
                <div className="mt-1 space-y-3">
                  <ul className="flex flex-wrap gap-2">
                    {members.map((m) => (
                      <li key={m.id}><Link href={`/people/${m.id}`} className="flex min-h-11 items-center gap-2 rounded-full border border-line bg-card py-1 pl-1 pr-3 text-ink transition-all hover:-translate-y-0.5 hover:border-ink hover:text-primary active:scale-95">
                        <Avatar url={m.avatar_url} name={m.full_name} size={32} /><span className="text-sm font-medium">{m.full_name}</span><span aria-hidden className="text-primary">›</span></Link></li>
                    ))}
                  </ul>
                  <div className="flex flex-wrap items-center gap-4"><SeatPips filled={teamSize} /><Link href="/team" className="link-draw font-medium text-ink">My team</Link></div>
                </div>
              )}
            </Step>
          </ol>
        </section>

        <aside className="space-y-6">
          <div className="hero-panel rise p-6 sm:p-7" style={{ "--i": 3 } as React.CSSProperties}>
            <p className="font-heading text-lg font-semibold">The hackathon starts in</p>
            <div className="mt-5"><Countdown to={EVENT.startsAt} size="md" /></div>
            <p className="mt-6 border-t border-on-hero/15 pt-4 text-sm text-on-hero/65">{EVENT.dateLabel} · {EVENT.place}</p>
          </div>
          {pass && <div className="hidden lg:block">{pass}</div>}
          {paid && pointsCard}
        </aside>
      </div>
    </div>
  );
}
