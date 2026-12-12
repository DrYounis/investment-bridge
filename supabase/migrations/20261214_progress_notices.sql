-- Migration: «رسالة إنجاز» progress notices.
-- Run manually in Supabase SQL Editor (do not run this file via CLI). Idempotent.
-- See docs/curriculum/PROGRESS_NOTICE_PLAN.md.

-- One row per notice event per member, so each celebration is sent once.
-- event: 'unit-<1..10>', 'pct-25' | 'pct-50' | 'pct-75' | 'pct-100', 'nudge-<YYYY-MM>', 'manual-<epoch>'.
create table if not exists public.progress_notices (
  profile_id uuid references public.profiles(id) on delete cascade not null,
  event text not null check (event ~ '^(unit-([1-9]|10)|pct-(25|50|75|100)|nudge-[0-9]{4}-[0-9]{2}|manual-[0-9]+)$'),
  sent_at timestamptz default timezone('utc', now()) not null,
  emailed boolean not null default false,
  primary key (profile_id, event)
);
alter table public.progress_notices enable row level security;
drop policy if exists "progress_notices_own_select" on public.progress_notices;
create policy "progress_notices_own_select" on public.progress_notices
  for select using (auth.uid() = profile_id);

-- Members who turned off encouragement emails (from the link in the email).
create table if not exists public.progress_email_optouts (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  opted_out_at timestamptz default timezone('utc', now()) not null
);
alter table public.progress_email_optouts enable row level security;
-- Service role only (no policies).
