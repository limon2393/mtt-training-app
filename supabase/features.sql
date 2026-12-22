-- =====================================================================
-- MTT Trainer: per-user feature access (RYE Course, Learn, Tournament simulator)
-- Paste into Supabase -> SQL Editor -> New query -> Run. Safe to run again.
-- =====================================================================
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
