-- =====================================================================
-- MTT Trainer: accounts, progress sync, activity and the admin dashboard
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- Safe to run again (it replaces functions and skips what already exists).
-- =====================================================================

-- ---------- profiles: one row per user ----------
create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  email        text,
  name         text,
  avatar_url   text,
  provider     text,
  created_at   timestamptz not null default now(),
  last_seen    timestamptz,
  progress     jsonb not null default '{}'::jsonb,
  progress_at  timestamptz,
  solved       integer not null default 0,
  avg_score    integer not null default 0,
  units_passed integer not null default 0
);
create index if not exists profiles_last_seen_idx on public.profiles (last_seen desc);
create index if not exists profiles_created_idx on public.profiles (created_at desc);

-- ---------- activity: minutes and spots per user per day ----------
create table if not exists public.activity (
  user_id uuid not null references auth.users(id) on delete cascade,
  day     date not null,
  minutes integer not null default 0,
  spots   integer not null default 0,
  primary key (user_id, day)
);
create index if not exists activity_day_idx on public.activity (day);

-- ---------- admins: emails allowed to open the dashboard ----------
create table if not exists public.admins (email text primary key);

-- ---------- row level security ----------
alter table public.profiles enable row level security;
alter table public.activity enable row level security;
alter table public.admins   enable row level security;

drop policy if exists "read own profile"   on public.profiles;
drop policy if exists "update own profile" on public.profiles;
create policy "read own profile"   on public.profiles for select to authenticated using (auth.uid() = id);
create policy "update own profile" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
-- users may only change these columns of their own row
revoke update on public.profiles from authenticated, anon;
grant  update (name, progress, progress_at, solved, avg_score, units_passed) on public.profiles to authenticated;
-- activity and admins have no policies: only the functions below (security definer) touch them

-- ---------- helpers ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins a where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;

-- the app's "day" follows Bangladesh time
create or replace function public.app_today() returns date
language sql stable as $$ select (now() at time zone 'Asia/Dhaka')::date $$;

-- ---------- new sign-ups get a profile automatically ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, name, avatar_url, provider)
  values (
    new.id, new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url',
    coalesce(new.raw_app_meta_data ->> 'provider', 'email'))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- profiles for anyone who signed up before this script ran
insert into public.profiles (id, email, name, avatar_url, provider, created_at)
select u.id, u.email,
       coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', split_part(u.email, '@', 1)),
       u.raw_user_meta_data ->> 'avatar_url', coalesce(u.raw_app_meta_data ->> 'provider', 'email'), u.created_at
from auth.users u on conflict (id) do nothing;

-- ---------- heartbeat: the app calls this every minute while it is open ----------
create or replace function public.heartbeat(p_spots integer default 0) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return; end if;
  update public.profiles set last_seen = now() where id = uid;
  insert into public.activity (user_id, day, minutes, spots)
  values (uid, public.app_today(), 1, greatest(0, least(coalesce(p_spots, 0), 500)))
  on conflict (user_id, day) do update
    set minutes = public.activity.minutes + 1,
        spots   = public.activity.spots + excluded.spots;
end $$;

-- ---------- admin: headline numbers + 30-day series ----------
create or replace function public.admin_stats() returns json
language plpgsql stable security definer set search_path = public as $$
declare t date := public.app_today(); r json;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  select json_build_object(
    'total',        (select count(*) from public.profiles),
    'online',       (select count(*) from public.profiles where last_seen > now() - interval '2 minutes'),
    'active_today', (select count(*) from public.activity where day = t),
    'active_7d',    (select count(distinct user_id) from public.activity where day > t - 7),
    'active_30d',   (select count(distinct user_id) from public.activity where day > t - 30),
    'new_today',    (select count(*) from public.profiles where (created_at at time zone 'Asia/Dhaka')::date = t),
    'new_7d',       (select count(*) from public.profiles where (created_at at time zone 'Asia/Dhaka')::date > t - 7),
    'spots_today',  (select coalesce(sum(spots), 0) from public.activity where day = t),
    'minutes_today',(select coalesce(sum(minutes), 0) from public.activity where day = t),
    'spots_total',  (select coalesce(sum(solved), 0) from public.profiles),
    'signups', (select json_agg(json_build_object('d', d, 'n', n) order by d) from (
                  select g::date as d, (select count(*) from public.profiles p where (p.created_at at time zone 'Asia/Dhaka')::date = g::date) as n
                  from generate_series(t - 29, t, interval '1 day') g) s),
    'dau',     (select json_agg(json_build_object('d', d, 'n', n) order by d) from (
                  select g::date as d, (select count(*) from public.activity a where a.day = g::date) as n
                  from generate_series(t - 29, t, interval '1 day') g) s)
  ) into r;
  return r;
end $$;

-- ---------- admin: user list ----------
create or replace function public.admin_users(p_search text default null, p_limit integer default 50, p_offset integer default 0, p_online_only boolean default false)
returns table (id uuid, email text, name text, provider text, created_at timestamptz, last_seen timestamptz,
               solved integer, avg_score integer, units_passed integer, online boolean, minutes_7d bigint, total_count bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return query
  select p.id, p.email, p.name, p.provider, p.created_at, p.last_seen, p.solved, p.avg_score, p.units_passed,
         coalesce(p.last_seen > now() - interval '2 minutes', false) as online,
         coalesce((select sum(a.minutes) from public.activity a where a.user_id = p.id and a.day > public.app_today() - 7), 0)::bigint as minutes_7d,
         count(*) over ()::bigint as total_count
  from public.profiles p
  where (p_search is null or p_search = '' or p.email ilike '%' || p_search || '%' or p.name ilike '%' || p_search || '%')
    and (not p_online_only or p.last_seen > now() - interval '2 minutes')
  order by p.last_seen desc nulls last, p.created_at desc
  limit least(greatest(p_limit, 1), 500) offset greatest(p_offset, 0);
end $$;

-- ---------- who may call what ----------
revoke all on function public.heartbeat(integer)   from public, anon;
revoke all on function public.admin_stats()         from public, anon;
revoke all on function public.admin_users(text, integer, integer, boolean) from public, anon;
grant execute on function public.heartbeat(integer)   to authenticated;
grant execute on function public.admin_stats()         to authenticated;
grant execute on function public.admin_users(text, integer, integer, boolean) to authenticated;
grant execute on function public.is_admin()            to authenticated;

-- ---------- YOUR ADMIN EMAIL: change it, then run this line ----------
insert into public.admins (email) values ('limon2393@gmail.com') on conflict do nothing;
alter table public.profiles add column if not exists features jsonb not null default '{}'::jsonb;
-- users can READ their own features (existing "read own profile" policy) but not change them:
-- the column is not in the update grant, so only the admin function below writes it.

create or replace function public.admin_user_features(p_ids uuid[])
returns table (id uuid, features jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return query select p.id, p.features from public.profiles p where p.id = any(p_ids);
end $$;

create or replace function public.admin_set_features(p_user uuid, p_features jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  update public.profiles set features = coalesce(p_features, '{}'::jsonb) where id = p_user returning features into r;
  return r;
end $$;

revoke all on function public.admin_user_features(uuid[]) from public, anon;
revoke all on function public.admin_set_features(uuid, jsonb) from public, anon;
grant execute on function public.admin_user_features(uuid[]) to authenticated;
grant execute on function public.admin_set_features(uuid, jsonb) to authenticated;
