-- A partial discount must hold a seat before Checkout is opened. Otherwise two
-- people can both be quoted the final discounted ticket before either webhook
-- records a payment.
create table public.sponsorship_reservations (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  school_id     int not null references public.schools(id) on delete cascade,
  tier          text not null references public.pricing_tiers(code),
  subsidy_pct   int not null check (subsidy_pct between 1 and 99),
  base_cents    int not null check (base_cents > 0),
  subsidy_cents int not null check (subsidy_cents > 0),
  expires_at    timestamptz not null,
  claimed_at    timestamptz
);
create unique index sponsorship_reservations_one_active_user
  on public.sponsorship_reservations (user_id) where claimed_at is null;
create index sponsorship_reservations_active_school
  on public.sponsorship_reservations (school_id, expires_at) where claimed_at is null;
alter table public.sponsorship_reservations enable row level security;
revoke all on public.sponsorship_reservations from public, anon, authenticated;

-- Active Checkout reservations consume capacity exactly as paid registrations do.
create or replace function public._sponsorship_for(p_user uuid)
returns table (school_id int, tier text, label text, pct int, seat_cap int, seats_used int, seats_left int)
language sql stable security definer set search_path = public
as $$
  select p.school_id, s.tier, t.label,
         case when s.school_id is null then 0
              when s.seat_cap is not null and u.n >= s.seat_cap then 0
              else t.subsidy_pct end,
         s.seat_cap, coalesce(u.n, 0),
         case when s.seat_cap is null then null else greatest(s.seat_cap - coalesce(u.n, 0), 0) end
  from public.profiles p
  left join public.school_sponsorship s on s.school_id = p.school_id
  left join public.pricing_tiers t on t.code = s.tier
  left join lateral (
    select (
      (select count(*)::int from public.payments x
       where x.school_id = p.school_id and coalesce(x.subsidy_pct, 0) > 0 and x.status = 'paid')
      +
      (select count(*)::int from public.sponsorship_reservations r
       where r.school_id = p.school_id and r.claimed_at is null and r.expires_at > now())
    )::int n
  ) u on true
  where p.id = p_user;
$$;

-- Service-role only: reserve a partial-discount seat for the Checkout session.
create or replace function public.reserve_partial_sponsorship(p_user uuid, p_base_cents int)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare p public.profiles; q record; r public.sponsorship_reservations;
        v_due int; v_subsidy int;
begin
  if p_base_cents is null or p_base_cents <= 0 then raise exception 'Bad price.'; end if;
  select * into p from public.profiles where id = p_user for update;
  if p.id is null then raise exception 'Student not found.'; end if;
  if p.paid_at is not null then raise exception 'Already registered.'; end if;
  if p.school_id is null then return jsonb_build_object('subsidy_pct', 0); end if;

  perform pg_advisory_xact_lock(hashtext('sponsor-seat-' || p.school_id));
  delete from public.sponsorship_reservations
   where user_id = p_user and claimed_at is null and expires_at <= now();
  select * into r from public.sponsorship_reservations
   where user_id = p_user and claimed_at is null and expires_at > now()
   order by expires_at desc limit 1;
  if r.id is not null then
    return jsonb_build_object('school_id', r.school_id, 'tier', r.tier, 'subsidy_pct', r.subsidy_pct,
      'reservation_id', r.id, 'base_cents', r.base_cents, 'subsidy_cents', r.subsidy_cents);
  end if;

  select * into q from public._sponsorship_for(p_user);
  if coalesce(q.pct, 0) not between 1 and 99 then
    return jsonb_build_object('school_id', q.school_id, 'tier', q.tier, 'subsidy_pct', coalesce(q.pct, 0));
  end if;
  v_due := p_base_cents - round((p_base_cents * q.pct) / 100.0);
  if v_due > 0 and v_due < 50 then v_due := least(p_base_cents, 50); end if;
  v_subsidy := p_base_cents - v_due;
  insert into public.sponsorship_reservations (user_id, school_id, tier, subsidy_pct, base_cents, subsidy_cents, expires_at)
  values (p_user, q.school_id, q.tier, q.pct, p_base_cents, v_subsidy, now() + interval '35 minutes')
  returning * into r;
  return jsonb_build_object('school_id', r.school_id, 'tier', r.tier, 'subsidy_pct', r.subsidy_pct,
    'reservation_id', r.id, 'base_cents', r.base_cents, 'subsidy_cents', r.subsidy_cents);
end $$;

-- Consume the hold and record a Stripe payment together, so the accounting row
-- always matches the discounted Checkout session that was issued.
create or replace function public.claim_partial_sponsored_payment(
  p_user uuid, p_payment_intent text, p_session_id text, p_amount_cents int, p_reservation_id uuid
)
returns boolean language plpgsql security definer set search_path = public
as $$
declare r public.sponsorship_reservations;
begin
  if exists (select 1 from public.payments where payment_intent = p_payment_intent) then return false; end if;
  select * into r from public.sponsorship_reservations where id = p_reservation_id for update;
  if r.id is null or r.user_id <> p_user then raise exception 'Sponsorship reservation not found.'; end if;
  if r.claimed_at is not null then raise exception 'Sponsorship reservation was already used.'; end if;
  if r.expires_at <= now() then raise exception 'Sponsorship reservation expired.'; end if;
  insert into public.payments (user_id, payment_intent, stripe_session_id, amount_cents, base_cents, subsidy_pct, subsidy_cents, school_id, tier)
  values (p_user, p_payment_intent, coalesce(p_session_id, p_payment_intent), p_amount_cents,
          r.base_cents, r.subsidy_pct, r.subsidy_cents, r.school_id, r.tier);
  update public.sponsorship_reservations set claimed_at = now() where id = r.id;
  update public.profiles set paid_at = now() where id = p_user and paid_at is null;
  return true;
end $$;

revoke all on function public.reserve_partial_sponsorship(uuid, int) from public, anon, authenticated;
revoke all on function public.claim_partial_sponsored_payment(uuid, text, text, int, uuid) from public, anon, authenticated;
grant execute on function public.reserve_partial_sponsorship(uuid, int) to service_role;
grant execute on function public.claim_partial_sponsored_payment(uuid, text, text, int, uuid) to service_role;
