create table public.recurring_charges (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  amount integer not null,
  currency text not null default 'eur',
  description text,
  day_of_month integer not null default 1,
  active boolean not null default true,
  last_processed_month date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint recurring_charges_amount_non_negative check (amount >= 0),
  constraint recurring_charges_currency_lower check (currency = lower(currency) and length(currency) = 3),
  constraint recurring_charges_day_of_month_valid check (day_of_month between 1 and 31)
);

create index recurring_charges_club_id_idx on public.recurring_charges (club_id);
create index recurring_charges_member_id_idx on public.recurring_charges (member_id);
create index recurring_charges_active_idx on public.recurring_charges (active);

alter table public.recurring_charges ENABLE ROW LEVEL SECURITY;

create trigger set_recurring_charges_updated_at before update on public.recurring_charges for each row execute function public.set_updated_at();

create policy "Users can view own club's recurring_charges" on public.recurring_charges
  for select using (club_id = public.get_club_id() or public.owns_member(member_id));
create policy "Users can insert into own club's recurring_charges" on public.recurring_charges
  for insert with check (club_id = public.get_club_id() and public.member_club_id(member_id) = public.get_club_id() and public.is_admin(club_id));
create policy "Users can update own club's recurring_charges" on public.recurring_charges
  for update using (club_id = public.get_club_id() and public.is_admin(club_id)) with check (club_id = public.get_club_id() and public.member_club_id(member_id) = public.get_club_id() and public.is_admin(club_id));
create policy "Users can delete own club's recurring_charges" on public.recurring_charges
  for delete using (club_id = public.get_club_id() and public.is_admin(club_id));
