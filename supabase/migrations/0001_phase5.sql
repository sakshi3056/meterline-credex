-- Meterline Phase 5: leads, durable quotas (rate limits + daily LLM spend cap).
-- Run once in the Supabase SQL editor. All access is server-side with the
-- service-role key; RLS is enabled with no policies, so anon/authenticated
-- keys can read and write nothing.

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(email) and char_length(email) <= 254),
  company text check (char_length(company) <= 100),
  role text check (char_length(role) <= 40),
  spend_band text check (char_length(spend_band) <= 20),
  intent text not null check (intent in ('report', 'price_alert')),
  wants_call boolean not null default false,
  workload jsonb not null,
  savings_monthly_micro bigint,
  as_of date not null,
  unsubscribe_token uuid not null default gen_random_uuid() unique,
  unsubscribed_at timestamptz,
  email_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (email, intent)
);
alter table public.leads enable row level security;
revoke all on public.leads from anon, authenticated;

create table if not exists public.usage_counters (
  key text not null,
  bucket text not null,
  used bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (key, bucket)
);
alter table public.usage_counters enable row level security;
revoke all on public.usage_counters from anon, authenticated;

-- Atomically add p_amount to a counter if the total stays within p_limit.
-- Returns false (and changes nothing) when it would exceed the limit.
create or replace function public.consume_quota(
  p_key text, p_bucket text, p_limit bigint, p_amount bigint default 1
) returns boolean
language plpgsql security definer set search_path = public as $$
declare v bigint;
begin
  if p_amount < 0 or p_amount > p_limit then return false; end if;
  insert into usage_counters as c (key, bucket, used)
  values (p_key, p_bucket, p_amount)
  on conflict (key, bucket) do update
    set used = c.used + p_amount, updated_at = now()
    where c.used + p_amount <= p_limit
  returning used into v;
  return v is not null;
end $$;
revoke all on function public.consume_quota(text, text, bigint, bigint) from public, anon, authenticated;
grant execute on function public.consume_quota(text, text, bigint, bigint) to service_role;
