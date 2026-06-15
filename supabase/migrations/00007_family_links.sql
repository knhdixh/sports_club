create table if not exists public.family_links (
  id uuid primary key default gen_random_uuid(),
  parent_member_id uuid not null references public.members(id) on delete cascade,
  child_member_id uuid not null references public.members(id) on delete cascade,
  relationship text not null default 'parent',
  club_id uuid not null references public.clubs(id),
  created_at timestamptz default now(),
  unique(parent_member_id, child_member_id),
  check (parent_member_id <> child_member_id)
);
alter table public.family_links enable row level security;
create policy "Family links access by club" on public.family_links for all using (club_id = get_club_id());
create policy "Family links insert by club" on public.family_links for insert with check (club_id = get_club_id());
