-- Meterline Phase 6: public, unlisted shareable reports.
-- A report holds ONLY public-safe data (models, volumes, savings, recommendations).
-- It never stores email, company, role or user-typed labels. Access is by a
-- 128-bit random id; the table itself is closed to anon/authenticated roles.

create table if not exists public.reports (
  id text primary key check (id ~ '^[A-Za-z0-9_-]{22}$'),
  snapshot jsonb not null,
  as_of date not null,
  created_at timestamptz not null default now()
);
alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;

-- Private link from a lead to the report emailed to them (never exposed publicly).
alter table public.leads
  add column if not exists report_id text references public.reports (id) on delete set null;
