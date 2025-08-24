-- Supabase schema for UniDate (run in Supabase SQL editor)
-- Safe to run multiple times (IF NOT EXISTS used where possible)

-- Extensions
create extension if not exists pgcrypto;

-- Types
do $$ begin
  if not exists (select 1 from pg_type where typname = 'swipe_direction') then
    create type swipe_direction as enum ('like', 'pass');
  end if;
end $$;

-- Profiles table (1-1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  university text,
  name text,
  bio text,
  gender text,
  pronouns text,
  grad_year integer,
  photos text[] not null default '{}',
  interests text[] not null default '{}',
  lat numeric(9,6),
  lng numeric(9,6),
  verified boolean not null default false,
  last_active timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Update updated_at automatically
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end; $$;

do $$ begin
  if not exists (
    select 1 from pg_trigger where tgname = 'profiles_set_updated_at'
  ) then
    create trigger profiles_set_updated_at
    before update on public.profiles
    for each row execute function public.set_updated_at();
  end if;
end $$;

-- Create a profile row on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public, auth as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end; $$;

do $$ begin
  if not exists (
    select 1 from pg_trigger where tgname = 'on_auth_user_created'
  ) then
    create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();
  end if;
end $$;

-- Preferences
create table if not exists public.preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  age_min integer not null default 18,
  age_max integer not null default 30,
  genders text[] not null default '{}',
  distance_km integer not null default 50,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$ begin
  if not exists (
    select 1 from pg_trigger where tgname = 'preferences_set_updated_at'
  ) then
    create trigger preferences_set_updated_at
    before update on public.preferences
    for each row execute function public.set_updated_at();
  end if;
end $$;

-- Blocks
create table if not exists public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);

-- Swipes
create table if not exists public.swipes (
  swiper_id uuid not null references public.profiles(id) on delete cascade,
  target_id uuid not null references public.profiles(id) on delete cascade,
  direction swipe_direction not null,
  created_at timestamptz not null default now(),
  primary key (swiper_id, target_id)
);

-- Matches
create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  user_a_id uuid not null references public.profiles(id) on delete cascade,
  user_b_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_message_at timestamptz
);

-- Unordered pair uniqueness
create unique index if not exists uniq_match_pair
on public.matches (
  least(user_a_id, user_b_id),
  greatest(user_a_id, user_b_id)
);

-- Messages
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

-- Reports
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null,
  details text,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

-- RLS enable
alter table public.profiles enable row level security;
alter table public.preferences enable row level security;
alter table public.blocks enable row level security;
alter table public.swipes enable row level security;
alter table public.matches enable row level security;
alter table public.messages enable row level security;
alter table public.reports enable row level security;

-- Profiles policies
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='profiles' and policyname='Profiles are viewable by authenticated users') then
    create policy "Profiles are viewable by authenticated users"
      on public.profiles for select
      to authenticated
      using (true);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='profiles' and policyname='Users can update their own profile') then
    create policy "Users can update their own profile"
      on public.profiles for update
      to authenticated
      using (id = auth.uid())
      with check (id = auth.uid());
  end if;
end $$;

-- Preferences policies
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='preferences' and policyname='Owners can manage preferences') then
    create policy "Owners can manage preferences"
      on public.preferences for all
      to authenticated
      using (user_id = auth.uid())
      with check (user_id = auth.uid());
  end if;
end $$;

-- Blocks policies
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='blocks' and policyname='Owners can manage blocks') then
    create policy "Owners can manage blocks"
      on public.blocks for all
      to authenticated
      using (blocker_id = auth.uid())
      with check (blocker_id = auth.uid());
  end if;
end $$;

-- Swipes policies
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='swipes' and policyname='Owner can view swipes they made') then
    create policy "Owner can view swipes they made"
      on public.swipes for select
      to authenticated
      using (swiper_id = auth.uid());
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='swipes' and policyname='Owner can create/update swipes they make') then
    create policy "Owner can create/update swipes they make"
      on public.swipes for insert
      to authenticated
      with check (swiper_id = auth.uid());
    create policy "Owner can update swipes they make"
      on public.swipes for update
      to authenticated
      using (swiper_id = auth.uid())
      with check (swiper_id = auth.uid());
  end if;
end $$;

-- Matches policies
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='matches' and policyname='Participants can view their matches') then
    create policy "Participants can view their matches"
      on public.matches for select
      to authenticated
      using (auth.uid() in (user_a_id, user_b_id));
  end if;
end $$;

-- Messages policies
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='messages' and policyname='Participants can view messages in their matches') then
    create policy "Participants can view messages in their matches"
      on public.messages for select
      to authenticated
      using (exists (
        select 1 from public.matches m
        where m.id = messages.match_id
          and auth.uid() in (m.user_a_id, m.user_b_id)
      ));
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='messages' and policyname='Participants can send messages') then
    create policy "Participants can send messages"
      on public.messages for insert
      to authenticated
      with check (
        sender_id = auth.uid() and exists (
          select 1 from public.matches m
          where m.id = messages.match_id
            and auth.uid() in (m.user_a_id, m.user_b_id)
        )
      );
  end if;
end $$;

-- Reports policies
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='reports' and policyname='Users can create and view their reports') then
    create policy "Users can create and view their reports"
      on public.reports for select
      to authenticated
      using (reporter_id = auth.uid());
    create policy "Users can create reports"
      on public.reports for insert
      to authenticated
      with check (reporter_id = auth.uid());
  end if;
end $$;

-- RPC: perform_swipe
create or replace function public.perform_swipe(target_user_id uuid, is_like boolean)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  current_user_id uuid := auth.uid();
  reciprocal_like boolean := false;
  new_match_id uuid;
begin
  if current_user_id is null then
    raise exception 'Not authenticated';
  end if;

  if target_user_id = current_user_id then
    return null; -- ignore self-swipe
  end if;

  -- Block checks (either direction)
  if exists (
    select 1 from public.blocks b
    where (b.blocker_id = current_user_id and b.blocked_id = target_user_id)
       or (b.blocker_id = target_user_id and b.blocked_id = current_user_id)
  ) then
    return null;
  end if;

  -- Upsert swipe
  insert into public.swipes (swiper_id, target_id, direction)
  values (current_user_id, target_user_id, case when is_like then 'like'::swipe_direction else 'pass'::swipe_direction end)
  on conflict (swiper_id, target_id)
  do update set direction = excluded.direction, created_at = now();

  if is_like then
    select exists (
      select 1 from public.swipes s
      where s.swiper_id = target_user_id
        and s.target_id = current_user_id
        and s.direction = 'like'
    ) into reciprocal_like;

    if reciprocal_like then
      -- Create match (unordered uniqueness)
      insert into public.matches (user_a_id, user_b_id)
      values (least(current_user_id, target_user_id), greatest(current_user_id, target_user_id))
      on conflict on constraint uniq_match_pair do nothing
      returning id into new_match_id;
      -- If already existed, fetch id
      if new_match_id is null then
        select id into new_match_id from public.matches
        where least(user_a_id, user_b_id) = least(current_user_id, target_user_id)
          and greatest(user_a_id, user_b_id) = greatest(current_user_id, target_user_id)
        limit 1;
      end if;
      return new_match_id;
    end if;
  end if;

  return null;
end;
$$;

grant execute on function public.perform_swipe(uuid, boolean) to authenticated;

-- RPC: get_candidates
create or replace function public.get_candidates(fetch_limit integer default 20)
returns setof public.profiles
language sql
security definer
set search_path = public, auth
as $$
  with me as (
    select p.*, pr.genders
    from public.profiles p
    left join public.preferences pr on pr.user_id = p.id
    where p.id = auth.uid()
  )
  select p.*
  from public.profiles p
  cross join me
  where p.id <> me.id
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = me.id and b.blocked_id = p.id)
         or (b.blocker_id = p.id and b.blocked_id = me.id)
    )
    and not exists (
      select 1 from public.swipes s
      where s.swiper_id = me.id and s.target_id = p.id
    )
    and (me.genders is null or cardinality(me.genders) = 0 or p.gender = any(me.genders))
  order by random()
  limit greatest(fetch_limit, 1);
$$;

grant execute on function public.get_candidates(integer) to authenticated;

-- Rate limiting and reporting helpers
-- 1) Unique daily report per reporter->target
do $$ begin
  if not exists (
    select 1 from pg_indexes where schemaname='public' and indexname='uniq_daily_report'
  ) then
    create unique index uniq_daily_report on public.reports (
      reporter_id, target_id, (date_trunc('day', created_at))
    );
  end if;
end $$;

-- 2) RPC: submit_report with simple per-day guard returning report id
create or replace function public.submit_report(target_user_id uuid, reason text, details text)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  rid uuid;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  -- Try insert; if violates daily unique, return existing
  insert into public.reports (reporter_id, target_id, reason, details)
  values (auth.uid(), target_user_id, reason, details)
  on conflict (reporter_id, target_id, date_trunc('day', created_at)) do update set details = excluded.details
  returning id into rid;

  if rid is null then
    select id into rid from public.reports
    where reporter_id = auth.uid()
      and target_id = target_user_id
      and date_trunc('day', created_at) = date_trunc('day', now())
    limit 1;
  end if;
  return rid;
end;
$$;

grant execute on function public.submit_report(uuid, text, text) to authenticated;

-- Admin roles and moderation helpers
-- Create an 'admin' role via Supabase dashboard and map existing emails if needed.
-- Mark admins in a small table for simplicity
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='admins' and policyname='Admins manage admins') then
    create policy "Admins manage admins" on public.admins for all to authenticated using (exists (select 1 from public.admins a where a.user_id = auth.uid())) with check (exists (select 1 from public.admins a where a.user_id = auth.uid()));
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='admins' and policyname='Admins can read admins') then
    create policy "Admins can read admins" on public.admins for select to authenticated using (exists (select 1 from public.admins a where a.user_id = auth.uid()));
  end if;
end $$;

-- Ban list
create table if not exists public.bans (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  reason text,
  created_at timestamptz not null default now()
);
alter table public.bans enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='bans' and policyname='Admins manage bans') then
    create policy "Admins manage bans" on public.bans for all to authenticated using (exists (select 1 from public.admins a where a.user_id = auth.uid())) with check (exists (select 1 from public.admins a where a.user_id = auth.uid()));
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='bans' and policyname='Admins read bans') then
    create policy "Admins read bans" on public.bans for select to authenticated using (exists (select 1 from public.admins a where a.user_id = auth.uid()));
  end if;
end $$;

-- Helper to check if requester is admin
create or replace function public.is_admin()
returns boolean language sql security definer set search_path = public, auth as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid());
$$;

-- Admin RPCs
create or replace function public.admin_list_reports()
returns table (
  id uuid,
  reporter_id uuid,
  target_id uuid,
  reason text,
  details text,
  status text,
  created_at timestamptz
)
language sql security definer set search_path = public, auth as $$
  select r.id, r.reporter_id, r.target_id, r.reason, r.details, r.status, r.created_at
  from public.reports r
  where public.is_admin();
$$;

create or replace function public.admin_update_report(report_id uuid, new_status text)
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then
    raise exception 'not admin';
  end if;
  update public.reports set status = new_status where id = report_id;
end;
$$;

create or replace function public.admin_ban_user(target_user_id uuid, reason text)
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then
    raise exception 'not admin';
  end if;
  insert into public.bans (user_id, reason) values (target_user_id, reason)
  on conflict (user_id) do update set reason = excluded.reason, created_at = now();
end;
$$;

grant execute on function public.is_admin() to authenticated;
grant execute on function public.admin_list_reports() to authenticated;
grant execute on function public.admin_update_report(uuid, text) to authenticated;
grant execute on function public.admin_ban_user(uuid, text) to authenticated;

