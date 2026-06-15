alter table public.invoices
  add column if not exists reminder_count integer not null default 0,
  add column if not exists last_reminded_at timestamptz;

create table if not exists public.fee_assignments (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  amount integer not null,
  currency text not null default 'eur',
  fee_type text not null,
  description text,
  due_date date,
  recurring boolean not null default false,
  recurrence_pattern text,
  next_generation_date date,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fee_assignments_amount_non_negative check (amount >= 0),
  constraint fee_assignments_currency_lower check (currency = lower(currency) and length(currency) = 3),
  constraint fee_assignments_type_check check (fee_type in ('membership', 'course', 'event', 'other'))
);

create index if not exists fee_assignments_club_member_idx on public.fee_assignments (club_id, member_id);
create index if not exists fee_assignments_next_generation_idx on public.fee_assignments (next_generation_date) where active = true and recurring = true;
