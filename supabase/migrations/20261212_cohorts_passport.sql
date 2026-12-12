-- Migration: cohorts, podcast listens and unit decision notes for «جواز مرفأ».
-- Run manually in Supabase SQL Editor (do not run this file via CLI).
-- Idempotent — safe to re-run. See docs/curriculum/COHORT_PLAN.md.

-- 1. Cohort membership: one row per member per cohort.
create table if not exists public.cohort_members (
  id uuid default gen_random_uuid() primary key,
  profile_id uuid references public.profiles(id) on delete cascade not null,
  cohort text not null,                                   -- e.g. 'season-2'
  path text not null check (path in ('full', 'unit', 'guest')),
  unit_id smallint check (unit_id between 1 and 10),      -- set when path = 'unit'
  field text check (char_length(field) <= 200),
  goal text check (char_length(goal) <= 500),
  joined_at timestamptz default timezone('utc', now()) not null,
  unique (profile_id, cohort),
  check (path <> 'unit' or unit_id is not null)
);
alter table public.cohort_members enable row level security;

drop policy if exists "cohort_members_own_select" on public.cohort_members;
create policy "cohort_members_own_select" on public.cohort_members
  for select using (auth.uid() = profile_id);
drop policy if exists "cohort_members_own_insert" on public.cohort_members;
create policy "cohort_members_own_insert" on public.cohort_members
  for insert with check (auth.uid() = profile_id);
drop policy if exists "cohort_members_own_update" on public.cohort_members;
create policy "cohort_members_own_update" on public.cohort_members
  for update using (auth.uid() = profile_id) with check (auth.uid() = profile_id);

-- 2. Podcast / academic episode listens (self-declared), keyed by programme code e.g. '1.6'.
create table if not exists public.episode_listens (
  profile_id uuid references public.profiles(id) on delete cascade not null,
  episode_code text not null check (episode_code ~ '^[1-4]\.[0-9]{1,2}$'),
  listened_at timestamptz default timezone('utc', now()) not null,
  primary key (profile_id, episode_code)
);
alter table public.episode_listens enable row level security;

drop policy if exists "episode_listens_own_select" on public.episode_listens;
create policy "episode_listens_own_select" on public.episode_listens
  for select using (auth.uid() = profile_id);
drop policy if exists "episode_listens_own_insert" on public.episode_listens;
create policy "episode_listens_own_insert" on public.episode_listens
  for insert with check (auth.uid() = profile_id);
drop policy if exists "episode_listens_own_delete" on public.episode_listens;
create policy "episode_listens_own_delete" on public.episode_listens
  for delete using (auth.uid() = profile_id);

-- 3. Decision notes: one per member per unit. Not graded; the presenter may comment.
create table if not exists public.unit_decision_notes (
  id uuid default gen_random_uuid() primary key,
  profile_id uuid references public.profiles(id) on delete cascade not null,
  unit_id smallint not null check (unit_id between 1 and 10),
  body text not null check (char_length(body) between 100 and 4000),
  submitted_at timestamptz default timezone('utc', now()) not null,
  updated_at timestamptz default timezone('utc', now()) not null,
  presenter_comment text check (char_length(presenter_comment) <= 2000),
  commented_at timestamptz,
  unique (profile_id, unit_id)
);
alter table public.unit_decision_notes enable row level security;

drop policy if exists "decision_notes_own_select" on public.unit_decision_notes;
create policy "decision_notes_own_select" on public.unit_decision_notes
  for select using (auth.uid() = profile_id);
drop policy if exists "decision_notes_own_insert" on public.unit_decision_notes;
create policy "decision_notes_own_insert" on public.unit_decision_notes
  for insert with check (auth.uid() = profile_id and presenter_comment is null);

-- Members may edit their own note text but never the presenter's comment.
-- Updates go through a column-restricted grant: authenticated users can update only body/updated_at.
drop policy if exists "decision_notes_own_update" on public.unit_decision_notes;
create policy "decision_notes_own_update" on public.unit_decision_notes
  for update using (auth.uid() = profile_id) with check (auth.uid() = profile_id);
revoke update on public.unit_decision_notes from authenticated;
grant update (body, updated_at) on public.unit_decision_notes to authenticated;

create index if not exists idx_decision_notes_unit on public.unit_decision_notes(unit_id);
-- Presenter comments are written with the service role from the admin page.
