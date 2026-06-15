create table if not exists public.club_member_fields (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  field_name text not null,
  field_type text not null check (field_type in ('text','number','date','select','boolean')),
  required boolean default false,
  options jsonb default '[]'::jsonb,
  display_order integer default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  constraint club_member_fields_name_not_blank check (length(btrim(field_name)) > 0),
  constraint club_member_fields_options_array check (jsonb_typeof(options) = 'array'),
  unique (club_id, field_name)
);

alter table public.club_member_fields enable row level security;

create or replace function public.enforce_club_member_fields_limit()
returns trigger
language plpgsql
as $$
begin
  if (
    select count(*)
    from public.club_member_fields cmf
    where cmf.club_id = new.club_id
      and cmf.id <> new.id
  ) >= 20 then
    raise exception 'A club cannot have more than 20 custom member fields';
  end if;

  return new;
end;
$$;

create trigger enforce_club_member_fields_limit_before_insert
  before insert on public.club_member_fields
  for each row execute function public.enforce_club_member_fields_limit();

create trigger set_club_member_fields_updated_at
  before update on public.club_member_fields
  for each row execute function public.set_updated_at();

create policy "Users can view own club's member fields" on public.club_member_fields
  for select using (club_id = public.get_club_id() and public.is_club_member(club_id));

create policy "Admins can insert own club's member fields" on public.club_member_fields
  for insert with check (club_id = public.get_club_id() and public.is_admin(club_id));

create policy "Admins can update own club's member fields" on public.club_member_fields
  for update using (club_id = public.get_club_id() and public.is_admin(club_id)) with check (club_id = public.get_club_id() and public.is_admin(club_id));

create policy "Admins can delete own club's member fields" on public.club_member_fields
  for delete using (club_id = public.get_club_id() and public.is_admin(club_id));

create index club_member_fields_club_id_idx on public.club_member_fields (club_id);
create index club_member_fields_order_idx on public.club_member_fields (club_id, display_order);
