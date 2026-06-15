create table public.consent_logs (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  consent_type text not null,
  granted boolean default true,
  ip_address inet,
  user_agent text,
  created_at timestamptz default now(),
  constraint consent_logs_type_allowed check (consent_type in ('privacy_policy', 'data_processing', 'marketing'))
);

alter table public.consent_logs enable row level security;

create index consent_logs_member_id_idx on public.consent_logs (member_id);
create index consent_logs_created_at_idx on public.consent_logs (created_at);

create policy "Users can view own club's consent_logs" on public.consent_logs
  for select using (public.member_club_id(member_id) = public.get_club_id() or public.owns_member(member_id));

create policy "Users can insert own club's consent_logs" on public.consent_logs
  for insert with check (public.member_club_id(member_id) = public.get_club_id() or public.owns_member(member_id));

create policy "Users can update own club's consent_logs" on public.consent_logs
  for update using (false) with check (false);

create policy "Users can delete own club's consent_logs" on public.consent_logs
  for delete using (false);
