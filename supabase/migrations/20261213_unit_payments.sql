-- Migration: paid units (1,000 SAR + VAT per unit; full path 7,500 SAR + VAT).
-- Run manually in Supabase SQL Editor (do not run this file via CLI). Idempotent.
-- See docs/curriculum/UNIT_PAYMENT_PLAN.md.

-- 1. What the server asked Paymob to charge, recorded before the member is sent to pay.
--    Fulfilment matches the paid transaction to this row (never to amounts or units sent by the browser).
create table if not exists public.payment_intents (
  reference uuid primary key,                         -- sent to Paymob as special_reference
  profile_id uuid references public.profiles(id) on delete cascade not null,
  kind text not null check (kind in ('units')),
  units smallint[] not null,
  base_sar numeric(10,2) not null,
  vat_sar numeric(10,2) not null,
  amount_halalas integer not null check (amount_halalas > 0),
  paymob_intention_id text,
  paymob_order_id text,
  status text not null default 'pending' check (status in ('pending', 'paid')),
  created_at timestamptz default timezone('utc', now()) not null,
  paid_at timestamptz,
  provider_transaction_id text unique
);
alter table public.payment_intents enable row level security;
drop policy if exists "payment_intents_own_select" on public.payment_intents;
create policy "payment_intents_own_select" on public.payment_intents
  for select using (auth.uid() = profile_id);
create index if not exists idx_payment_intents_order on public.payment_intents(paymob_order_id);

-- 2. Paid units. Written only by the server (service role) after a verified payment.
create table if not exists public.unit_enrollments (
  profile_id uuid references public.profiles(id) on delete cascade not null,
  unit_id smallint not null check (unit_id between 1 and 10),
  payment_reference uuid references public.payment_intents(reference),
  granted_by text not null default 'payment' check (granted_by in ('payment', 'admin')),
  enrolled_at timestamptz default timezone('utc', now()) not null,
  primary key (profile_id, unit_id)
);
alter table public.unit_enrollments enable row level security;
drop policy if exists "unit_enrollments_own_select" on public.unit_enrollments;
create policy "unit_enrollments_own_select" on public.unit_enrollments
  for select using (auth.uid() = profile_id);
-- No insert/update/delete policies: members cannot grant themselves units.
