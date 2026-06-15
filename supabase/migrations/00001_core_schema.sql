-- Sports Club Platform core schema v1

create type public.club_role as enum (
  'owner',
  'admin',
  'treasurer',
  'coach',
  'instructor',
  'member',
  'parent',
  'auditor'
);

create type public.member_status as enum ('active', 'inactive', 'suspended', 'pending');
create type public.team_group_type as enum ('team', 'group', 'section');
create type public.registration_status as enum ('registered', 'cancelled', 'waitlisted', 'attended', 'no_show');
create type public.invoice_status as enum ('draft', 'sent', 'paid', 'overdue', 'cancelled');

create table public.clubs (
  id uuid primary key default gen_random_uuid(),
  subdomain text unique not null,
  name text not null,
  address text,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clubs_subdomain_not_blank check (length(btrim(subdomain)) > 0),
  constraint clubs_name_not_blank check (length(btrim(name)) > 0)
);

create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  name text,
  avatar_url text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.club_memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  club_id uuid not null references public.clubs(id) on delete cascade,
  role public.club_role not null,
  team_id uuid,
  created_at timestamptz not null default now(),
  unique (user_id, club_id)
);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  user_id uuid references public.users(id) on delete set null,
  first_name text,
  last_name text,
  email text,
  phone text,
  birth_date date,
  status public.member_status not null default 'pending',
  custom_fields jsonb not null default '{}'::jsonb,
  consent_given boolean not null default false,
  consent_date timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.teams_groups (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  name text not null,
  type public.team_group_type not null,
  parent_id uuid references public.teams_groups(id) on delete set null,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint teams_groups_name_not_blank check (length(btrim(name)) > 0),
  constraint teams_groups_not_own_parent check (parent_id is null or parent_id <> id)
);

alter table public.club_memberships
  add constraint club_memberships_team_id_fkey
  foreign key (team_id) references public.teams_groups(id) on delete set null;

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  name text not null,
  description text,
  capacity integer,
  fee integer not null default 0,
  currency text not null default 'eur',
  schedule jsonb,
  instructor_id uuid references public.users(id) on delete set null,
  custom_questions jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint courses_name_not_blank check (length(btrim(name)) > 0),
  constraint courses_capacity_non_negative check (capacity is null or capacity >= 0),
  constraint courses_fee_non_negative check (fee >= 0),
  constraint courses_currency_lower check (currency = lower(currency) and length(currency) = 3),
  constraint courses_custom_questions_array check (jsonb_typeof(custom_questions) = 'array')
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  name text not null,
  description text,
  start_date timestamptz not null,
  end_date timestamptz,
  recurrence jsonb,
  visibility text not null default 'club-only' check (visibility in ('public', 'club-only', 'team-only')),
  capacity integer,
  fee integer not null default 0,
  currency text not null default 'eur',
  location text,
  required_roles jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint events_name_not_blank check (length(btrim(name)) > 0),
  constraint events_date_order check (end_date is null or end_date >= start_date),
  constraint events_capacity_non_negative check (capacity is null or capacity >= 0),
  constraint events_fee_non_negative check (fee >= 0),
  constraint events_currency_lower check (currency = lower(currency) and length(currency) = 3),
  constraint events_recurrence_pattern check (
    recurrence is null
    or recurrence->>'pattern' in ('none', 'daily', 'weekly', 'biweekly', 'monthly')
  )
);

create table public.registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  status public.registration_status not null default 'registered',
  registered_at timestamptz not null default now(),
  unique (event_id, member_id)
);

create table public.waitlist (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  position integer not null,
  joined_at timestamptz not null default now(),
  unique (event_id, member_id),
  constraint waitlist_position_positive check (position > 0)
);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  reference_number text,
  amount integer not null,
  currency text not null default 'eur',
  status public.invoice_status not null default 'draft',
  due_date date,
  issued_date date not null default current_date,
  description text,
  stripe_payment_intent_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint invoices_amount_non_negative check (amount >= 0),
  constraint invoices_currency_lower check (currency = lower(currency) and length(currency) = 3),
  unique (club_id, reference_number)
);

create table public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  description text not null,
  quantity integer not null default 1,
  unit_price integer not null,
  total integer generated always as (quantity * unit_price) stored,
  constraint invoice_items_description_not_blank check (length(btrim(description)) > 0),
  constraint invoice_items_quantity_positive check (quantity > 0),
  constraint invoice_items_unit_price_non_negative check (unit_price >= 0)
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  amount integer not null,
  method text not null default 'stripe',
  stripe_event_id text unique,
  paid_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint payments_amount_positive check (amount > 0),
  constraint payments_method_not_blank check (length(btrim(method)) > 0)
);

create table public.attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references public.events(id) on delete set null,
  club_id uuid not null references public.clubs(id) on delete cascade,
  date date not null,
  start_time time,
  end_time time,
  coach_id uuid references public.users(id) on delete set null,
  status text not null default 'scheduled' check (status in ('scheduled', 'in_progress', 'completed', 'cancelled')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint attendance_sessions_time_order check (end_time is null or start_time is null or end_time >= start_time)
);

create table public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.attendance_sessions(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  status text not null default 'absent' check (status in ('present', 'absent', 'late', 'excused')),
  checked_in_at timestamptz,
  check_in_method text check (check_in_method in ('qr', 'manual', 'nfc')),
  unique (session_id, member_id)
);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  author_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  body text,
  target_audience jsonb not null default '{}'::jsonb,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint announcements_title_not_blank check (length(btrim(title)) > 0)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null,
  entity_id uuid not null,
  author_id uuid not null references public.users(id) on delete cascade,
  parent_id uuid references public.comments(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint comments_entity_type_not_blank check (length(btrim(entity_type)) > 0),
  constraint comments_body_not_blank check (length(btrim(body)) > 0),
  constraint comments_not_own_parent check (parent_id is null or parent_id <> id)
);

create table public.notification_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  club_id uuid not null references public.clubs(id) on delete cascade,
  email_announcements boolean not null default true,
  email_reminders boolean not null default true,
  email_invoices boolean not null default true,
  email_marketing boolean not null default false,
  unsubscribe_token text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, club_id)
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  actor_id uuid,
  action text not null,
  entity_type text,
  entity_id uuid,
  changes jsonb,
  ip_address inet,
  created_at timestamptz not null default now(),
  constraint audit_logs_action_not_blank check (length(btrim(action)) > 0)
);

create table public.qr_tokens (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  token_hash text not null unique,
  issued_at timestamptz not null default now(),
  expires_at timestamptz,
  used_at timestamptz,
  constraint qr_tokens_token_hash_not_blank check (length(btrim(token_hash)) > 0),
  constraint qr_tokens_expiry_after_issue check (expires_at is null or expires_at >= issued_at)
);

-- ============================================================================
-- Enable Row Level Security on all tables
-- Policies are defined in the next migration (00002)
-- ============================================================================

alter table public.clubs ENABLE ROW LEVEL SECURITY;
alter table public.users ENABLE ROW LEVEL SECURITY;
alter table public.club_memberships ENABLE ROW LEVEL SECURITY;
alter table public.members ENABLE ROW LEVEL SECURITY;
alter table public.teams_groups ENABLE ROW LEVEL SECURITY;
alter table public.courses ENABLE ROW LEVEL SECURITY;
alter table public.events ENABLE ROW LEVEL SECURITY;
alter table public.registrations ENABLE ROW LEVEL SECURITY;
alter table public.waitlist ENABLE ROW LEVEL SECURITY;
alter table public.invoices ENABLE ROW LEVEL SECURITY;
alter table public.invoice_items ENABLE ROW LEVEL SECURITY;
alter table public.payments ENABLE ROW LEVEL SECURITY;
alter table public.attendance_sessions ENABLE ROW LEVEL SECURITY;
alter table public.attendance_records ENABLE ROW LEVEL SECURITY;
alter table public.announcements ENABLE ROW LEVEL SECURITY;
alter table public.comments ENABLE ROW LEVEL SECURITY;
alter table public.notification_preferences ENABLE ROW LEVEL SECURITY;
alter table public.audit_logs ENABLE ROW LEVEL SECURITY;
alter table public.qr_tokens ENABLE ROW LEVEL SECURITY;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_clubs_updated_at before update on public.clubs for each row execute function public.set_updated_at();
create trigger set_users_updated_at before update on public.users for each row execute function public.set_updated_at();
create trigger set_members_updated_at before update on public.members for each row execute function public.set_updated_at();
create trigger set_teams_groups_updated_at before update on public.teams_groups for each row execute function public.set_updated_at();
create trigger set_courses_updated_at before update on public.courses for each row execute function public.set_updated_at();
create trigger set_events_updated_at before update on public.events for each row execute function public.set_updated_at();
create trigger set_invoices_updated_at before update on public.invoices for each row execute function public.set_updated_at();
create trigger set_attendance_sessions_updated_at before update on public.attendance_sessions for each row execute function public.set_updated_at();
create trigger set_announcements_updated_at before update on public.announcements for each row execute function public.set_updated_at();
create trigger set_comments_updated_at before update on public.comments for each row execute function public.set_updated_at();
create trigger set_notification_preferences_updated_at before update on public.notification_preferences for each row execute function public.set_updated_at();

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, email, name, avatar_url, metadata)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'name', new.raw_user_meta_data->>'full_name'),
    new.raw_user_meta_data->>'avatar_url',
    coalesce(new.raw_user_meta_data, '{}'::jsonb)
  )
  on conflict (id) do update
    set email = excluded.email,
        name = coalesce(public.users.name, excluded.name),
        avatar_url = coalesce(public.users.avatar_url, excluded.avatar_url),
        metadata = excluded.metadata;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

create or replace function public.audit_log_changes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  record_club_id uuid;
  record_id uuid;
  change_payload jsonb;
begin
  if tg_op = 'DELETE' then
    record_id = old.id;
    change_payload = jsonb_build_object('old', to_jsonb(old));
  elsif tg_op = 'UPDATE' then
    record_id = new.id;
    change_payload = jsonb_build_object('old', to_jsonb(old), 'new', to_jsonb(new));
  else
    record_id = new.id;
    change_payload = jsonb_build_object('new', to_jsonb(new));
  end if;

  if tg_table_name in ('members', 'invoices', 'events', 'courses') then
    record_club_id = coalesce((case when tg_op = 'DELETE' then old.club_id else new.club_id end), null);
  elsif tg_table_name = 'registrations' then
    select e.club_id into record_club_id
    from public.events e
    where e.id = (case when tg_op = 'DELETE' then old.event_id else new.event_id end);
  end if;

  if record_club_id is not null then
    insert into public.audit_logs (club_id, actor_id, action, entity_type, entity_id, changes)
    values (record_club_id, auth.uid(), lower(tg_op), tg_table_name, record_id, change_payload);
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;

  return new;
end;
$$;

create trigger audit_members_changes after insert or update or delete on public.members for each row execute function public.audit_log_changes();
create trigger audit_invoices_changes after insert or update or delete on public.invoices for each row execute function public.audit_log_changes();
create trigger audit_registrations_changes after insert or update or delete on public.registrations for each row execute function public.audit_log_changes();
create trigger audit_events_changes after insert or update or delete on public.events for each row execute function public.audit_log_changes();
create trigger audit_courses_changes after insert or update or delete on public.courses for each row execute function public.audit_log_changes();

create or replace function public.refresh_club_member_count(target_club_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.clubs
  set settings = jsonb_set(
    coalesce(settings, '{}'::jsonb),
    '{member_count}',
    to_jsonb((
      select count(*)::integer
      from public.members
      where club_id = target_club_id
        and deleted_at is null
    )),
    true
  )
  where id = target_club_id;
end;
$$;

create or replace function public.update_club_member_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    perform public.refresh_club_member_count(old.club_id);
    return old;
  end if;

  perform public.refresh_club_member_count(new.club_id);

  if tg_op = 'UPDATE' and old.club_id <> new.club_id then
    perform public.refresh_club_member_count(old.club_id);
  end if;

  return new;
end;
$$;

create trigger update_club_member_count_after_members_change
  after insert or update or delete on public.members
  for each row execute function public.update_club_member_count();

create index clubs_subdomain_idx on public.clubs (subdomain);
create index club_memberships_user_id_idx on public.club_memberships (user_id);
create index club_memberships_club_id_idx on public.club_memberships (club_id);
create index club_memberships_team_id_idx on public.club_memberships (team_id);
create index members_club_id_idx on public.members (club_id);
create index members_user_id_idx on public.members (user_id);
create index members_email_idx on public.members (email);
create index members_deleted_at_idx on public.members (deleted_at);
create index teams_groups_club_id_idx on public.teams_groups (club_id);
create index teams_groups_parent_id_idx on public.teams_groups (parent_id);
create index courses_club_id_idx on public.courses (club_id);
create index courses_instructor_id_idx on public.courses (instructor_id);
create index events_club_id_idx on public.events (club_id);
create index events_course_id_idx on public.events (course_id);
create index events_start_date_idx on public.events (start_date);
create index registrations_event_id_idx on public.registrations (event_id);
create index registrations_member_id_idx on public.registrations (member_id);
create index registrations_status_idx on public.registrations (status);
create index waitlist_event_id_position_idx on public.waitlist (event_id, position);
create index waitlist_member_id_idx on public.waitlist (member_id);
create index invoices_club_id_idx on public.invoices (club_id);
create index invoices_member_id_idx on public.invoices (member_id);
create index invoices_status_idx on public.invoices (status);
create index invoice_items_invoice_id_idx on public.invoice_items (invoice_id);
create index payments_invoice_id_idx on public.payments (invoice_id);
create index attendance_sessions_club_id_idx on public.attendance_sessions (club_id);
create index attendance_sessions_event_id_idx on public.attendance_sessions (event_id);
create index attendance_sessions_coach_id_idx on public.attendance_sessions (coach_id);
create index attendance_records_session_id_idx on public.attendance_records (session_id);
create index attendance_records_member_id_idx on public.attendance_records (member_id);
create index announcements_club_id_idx on public.announcements (club_id);
create index announcements_author_id_idx on public.announcements (author_id);
create index comments_entity_idx on public.comments (entity_type, entity_id);
create index comments_author_id_idx on public.comments (author_id);
create index comments_parent_id_idx on public.comments (parent_id);
create index notification_preferences_user_id_idx on public.notification_preferences (user_id);
create index notification_preferences_club_id_idx on public.notification_preferences (club_id);
create index audit_logs_club_id_idx on public.audit_logs (club_id);
create index audit_logs_actor_id_idx on public.audit_logs (actor_id);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);
create index audit_logs_created_at_idx on public.audit_logs (created_at);
create index qr_tokens_member_id_idx on public.qr_tokens (member_id);
create index qr_tokens_expires_at_idx on public.qr_tokens (expires_at);
