-- Organizers can add other organizers by email from /admin/organizers.
-- An added email may sign up even if it isn't a Michigan school address, and gets organizer access
-- as soon as its account exists (right away if it already has one).

create table public.organizer_invites (
  email      text primary key check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  added_by   uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.organizer_invites enable row level security;
revoke all on public.organizer_invites from public, anon, authenticated;

-- Used by the sign-in page before it sends a code (like judge_invited).
create or replace function public.organizer_invited(p_email text)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.organizer_invites where email = lower(trim(p_email))); $$;
revoke all on function public.organizer_invited(text) from public;
grant execute on function public.organizer_invited(text) to anon, authenticated;

-- Sign-up: Michigan school emails, invited judges, and added organizers. Organizers start with access.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
declare v_school int; v_count int; v_org boolean;
begin
  v_org := exists (select 1 from public.organizer_invites where email = lower(new.email));
  if not public.is_michigan_email(new.email)
     and not exists (select 1 from public.judges where email = lower(new.email))
     and not v_org then
    raise exception 'Only Michigan college and university emails can sign up.';
  end if;
  select count(*), min(id) into v_count, v_school from public.schools_for_email(new.email);
  insert into public.profiles (id, email, school_id, is_admin)
  values (new.id, new.email, case when v_count = 1 then v_school end, v_org);
  return new;
end $$;

-- ---------- Organizer functions ----------
create or replace function public.admin_organizers()
returns jsonb language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.require_admin();
  return jsonb_build_object(
    'me', auth.uid(),
    'active', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'email', email, 'name', full_name) order by email)
                        from public.profiles where is_admin), '[]'::jsonb),
    'pending', coalesce((select jsonb_agg(jsonb_build_object('email', i.email, 'created_at', i.created_at) order by i.created_at desc)
                         from public.organizer_invites i
                         where not exists (select 1 from public.profiles p where lower(p.email) = i.email)), '[]'::jsonb));
end $$;

create or replace function public.admin_add_organizer(p_email text)
returns text language plpgsql security definer set search_path = public
as $$
declare v_email text := lower(trim(coalesce(p_email, ''))); v_found boolean;
begin
  perform public.require_admin();
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Enter a full email address.'; end if;
  insert into public.organizer_invites (email, added_by) values (v_email, auth.uid()) on conflict (email) do nothing;
  update public.profiles set is_admin = true where lower(email) = v_email;
  v_found := found;
  perform public.log_admin('add_organizer', jsonb_build_object('email', v_email));
  return case when v_found then 'active' else 'pending' end;
end $$;

create or replace function public.admin_remove_organizer(p_email text)
returns void language plpgsql security definer set search_path = public
as $$
declare v_email text := lower(trim(coalesce(p_email, '')));
begin
  perform public.require_admin();
  if v_email = (select lower(email) from public.profiles where id = auth.uid()) then
    raise exception 'You can''t remove yourself. Ask another organizer.';
  end if;
  delete from public.organizer_invites where email = v_email;
  update public.profiles set is_admin = false where lower(email) = v_email;
  perform public.log_admin('remove_organizer', jsonb_build_object('email', v_email));
end $$;

do $$
declare f text;
begin
  foreach f in array array['admin_organizers()', 'admin_add_organizer(text)', 'admin_remove_organizer(text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
