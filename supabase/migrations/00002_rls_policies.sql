create or replace function public.get_club_id()
returns uuid
language sql
stable
security definer
as $$
  select (auth.jwt() -> 'app_metadata' ->> 'club_id')::uuid;
$$;

create or replace function public.is_club_member(target_club_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select target_club_id = public.get_club_id()
    and exists (
      select 1
      from public.club_memberships cm
      where cm.club_id = target_club_id
        and cm.user_id = auth.uid()
    );
$$;

create or replace function public.is_admin(target_club_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select target_club_id = public.get_club_id()
    and exists (
      select 1
      from public.club_memberships cm
      where cm.club_id = target_club_id
        and cm.user_id = auth.uid()
        and cm.role in ('owner', 'admin')
    );
$$;

create or replace function public.is_coach(target_club_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select target_club_id = public.get_club_id()
    and exists (
      select 1
      from public.club_memberships cm
      where cm.club_id = target_club_id
        and cm.user_id = auth.uid()
        and cm.role in ('owner', 'admin', 'coach', 'instructor')
    );
$$;

create or replace function public.user_in_current_club(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.club_memberships cm
    where cm.club_id = public.get_club_id()
      and cm.user_id = target_user_id
  );
$$;

create or replace function public.owns_member(target_member_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.members m
    where m.id = target_member_id
      and m.user_id = auth.uid()
  );
$$;

create or replace function public.member_club_id(target_member_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select m.club_id from public.members m where m.id = target_member_id;
$$;

create or replace function public.event_club_id(target_event_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select e.club_id from public.events e where e.id = target_event_id;
$$;

create or replace function public.invoice_club_id(target_invoice_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select i.club_id from public.invoices i where i.id = target_invoice_id;
$$;

create or replace function public.invoice_member_id(target_invoice_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select i.member_id from public.invoices i where i.id = target_invoice_id;
$$;

create or replace function public.attendance_session_club_id(target_session_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select s.club_id from public.attendance_sessions s where s.id = target_session_id;
$$;

create or replace function public.comment_target_club_id(target_entity_type text, target_entity_id uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  resolved_club_id uuid;
begin
  case lower(target_entity_type)
    when 'club' then
      select c.id into resolved_club_id from public.clubs c where c.id = target_entity_id;
    when 'member' then
      select m.club_id into resolved_club_id from public.members m where m.id = target_entity_id;
    when 'team_group' then
      select tg.club_id into resolved_club_id from public.teams_groups tg where tg.id = target_entity_id;
    when 'teams_group' then
      select tg.club_id into resolved_club_id from public.teams_groups tg where tg.id = target_entity_id;
    when 'course' then
      select c.club_id into resolved_club_id from public.courses c where c.id = target_entity_id;
    when 'event' then
      select e.club_id into resolved_club_id from public.events e where e.id = target_entity_id;
    when 'registration' then
      select e.club_id into resolved_club_id
      from public.registrations r
      join public.events e on e.id = r.event_id
      where r.id = target_entity_id;
    when 'invoice' then
      select i.club_id into resolved_club_id from public.invoices i where i.id = target_entity_id;
    when 'attendance_session' then
      select s.club_id into resolved_club_id from public.attendance_sessions s where s.id = target_entity_id;
    when 'announcement' then
      select a.club_id into resolved_club_id from public.announcements a where a.id = target_entity_id;
    else
      resolved_club_id := null;
  end case;

  return resolved_club_id;
end;
$$;

create policy "Users can view own club's clubs" on public.clubs
  for select using (id = public.get_club_id() and public.is_club_member(id));
create policy "Users can insert into own club's clubs" on public.clubs
  for insert with check (id = public.get_club_id());
create policy "Users can update own club's clubs" on public.clubs
  for update using (id = public.get_club_id() and public.is_admin(id)) with check (id = public.get_club_id() and public.is_admin(id));
create policy "Users can delete own club's clubs" on public.clubs
  for delete using (id = public.get_club_id() and public.is_admin(id));

create policy "Users can view own club's users" on public.users
  for select using (id = auth.uid() or public.user_in_current_club(id));
create policy "Users can insert into own club's users" on public.users
  for insert with check (id = auth.uid());
create policy "Users can update own club's users" on public.users
  for update using (id = auth.uid() or (public.user_in_current_club(id) and public.is_admin(public.get_club_id()))) with check (id = auth.uid() or (public.user_in_current_club(id) and public.is_admin(public.get_club_id())));
create policy "Users can delete own club's users" on public.users
  for delete using (id = auth.uid() or (public.user_in_current_club(id) and public.is_admin(public.get_club_id())));

create policy "Users can view own club's club_memberships" on public.club_memberships
  for select using (club_id = public.get_club_id() or user_id = auth.uid());
create policy "Users can insert into own club's club_memberships" on public.club_memberships
  for insert with check (club_id = public.get_club_id() and public.is_admin(club_id));
create policy "Users can update own club's club_memberships" on public.club_memberships
  for update using (club_id = public.get_club_id() and public.is_admin(club_id)) with check (club_id = public.get_club_id() and public.is_admin(club_id));
create policy "Users can delete own club's club_memberships" on public.club_memberships
  for delete using (club_id = public.get_club_id() and public.is_admin(club_id));

create policy "Users can view own club's members" on public.members
  for select using (club_id = public.get_club_id() or user_id = auth.uid());
create policy "Users can insert into own club's members" on public.members
  for insert with check (club_id = public.get_club_id());
create policy "Users can update own club's members" on public.members
  for update using (club_id = public.get_club_id()) with check (club_id = public.get_club_id());
create policy "Users can delete own club's members" on public.members
  for delete using (club_id = public.get_club_id() and public.is_admin(club_id));

create policy "Users can view own club's teams_groups" on public.teams_groups
  for select using (club_id = public.get_club_id());
create policy "Users can insert into own club's teams_groups" on public.teams_groups
  for insert with check (club_id = public.get_club_id() and public.is_admin(club_id));
create policy "Users can update own club's teams_groups" on public.teams_groups
  for update using (club_id = public.get_club_id() and public.is_admin(club_id)) with check (club_id = public.get_club_id() and public.is_admin(club_id));
create policy "Users can delete own club's teams_groups" on public.teams_groups
  for delete using (club_id = public.get_club_id() and public.is_admin(club_id));

create policy "Users can view own club's courses" on public.courses
  for select using (
    club_id = public.get_club_id()
    or exists (select 1 from public.events e where e.course_id = courses.id and e.visibility = 'public')
  );
create policy "Users can insert into own club's courses" on public.courses
  for insert with check (club_id = public.get_club_id() and (public.is_admin(club_id) or public.is_coach(club_id)));
create policy "Users can update own club's courses" on public.courses
  for update using (club_id = public.get_club_id() and (public.is_admin(club_id) or instructor_id = auth.uid())) with check (club_id = public.get_club_id() and (public.is_admin(club_id) or instructor_id = auth.uid()));
create policy "Users can delete own club's courses" on public.courses
  for delete using (club_id = public.get_club_id() and public.is_admin(club_id));

create policy "Users can view own club's events" on public.events
  for select using (club_id = public.get_club_id() or visibility = 'public');
create policy "Users can insert into own club's events" on public.events
  for insert with check (club_id = public.get_club_id() and (public.is_admin(club_id) or public.is_coach(club_id)));
create policy "Users can update own club's events" on public.events
  for update using (club_id = public.get_club_id() and (public.is_admin(club_id) or public.is_coach(club_id))) with check (club_id = public.get_club_id() and (public.is_admin(club_id) or public.is_coach(club_id)));
create policy "Users can delete own club's events" on public.events
  for delete using (club_id = public.get_club_id() and public.is_admin(club_id));

create policy "Users can view own club's registrations" on public.registrations
  for select using (public.event_club_id(event_id) = public.get_club_id() or public.owns_member(member_id));
create policy "Users can insert into own club's registrations" on public.registrations
  for insert with check ((public.event_club_id(event_id) = public.get_club_id() and public.member_club_id(member_id) = public.get_club_id()) or public.owns_member(member_id));
create policy "Users can update own club's registrations" on public.registrations
  for update using ((public.event_club_id(event_id) = public.get_club_id() and public.member_club_id(member_id) = public.get_club_id()) or public.owns_member(member_id)) with check ((public.event_club_id(event_id) = public.get_club_id() and public.member_club_id(member_id) = public.get_club_id()) or public.owns_member(member_id));
create policy "Users can delete own club's registrations" on public.registrations
  for delete using ((public.event_club_id(event_id) = public.get_club_id() and public.is_admin(public.event_club_id(event_id))) or public.owns_member(member_id));

create policy "Users can view own club's waitlist" on public.waitlist
  for select using (public.event_club_id(event_id) = public.get_club_id() or public.owns_member(member_id));
create policy "Users can insert into own club's waitlist" on public.waitlist
  for insert with check ((public.event_club_id(event_id) = public.get_club_id() and public.member_club_id(member_id) = public.get_club_id()) or public.owns_member(member_id));
create policy "Users can update own club's waitlist" on public.waitlist
  for update using (public.event_club_id(event_id) = public.get_club_id() and public.is_admin(public.event_club_id(event_id))) with check (public.event_club_id(event_id) = public.get_club_id() and public.is_admin(public.event_club_id(event_id)));
create policy "Users can delete own club's waitlist" on public.waitlist
  for delete using ((public.event_club_id(event_id) = public.get_club_id() and public.is_admin(public.event_club_id(event_id))) or public.owns_member(member_id));

create policy "Users can view own club's invoices" on public.invoices
  for select using (club_id = public.get_club_id() or public.owns_member(member_id));
create policy "Users can insert into own club's invoices" on public.invoices
  for insert with check (club_id = public.get_club_id() and public.member_club_id(member_id) = public.get_club_id() and public.is_admin(club_id));
create policy "Users can update own club's invoices" on public.invoices
  for update using (club_id = public.get_club_id() and public.is_admin(club_id)) with check (club_id = public.get_club_id() and public.member_club_id(member_id) = public.get_club_id() and public.is_admin(club_id));
create policy "Users can delete own club's invoices" on public.invoices
  for delete using (club_id = public.get_club_id() and public.is_admin(club_id));

create policy "Users can view own club's invoice_items" on public.invoice_items
  for select using (public.invoice_club_id(invoice_id) = public.get_club_id() or public.owns_member(public.invoice_member_id(invoice_id)));
create policy "Users can insert into own club's invoice_items" on public.invoice_items
  for insert with check (public.invoice_club_id(invoice_id) = public.get_club_id() and public.is_admin(public.invoice_club_id(invoice_id)));
create policy "Users can update own club's invoice_items" on public.invoice_items
  for update using (public.invoice_club_id(invoice_id) = public.get_club_id() and public.is_admin(public.invoice_club_id(invoice_id))) with check (public.invoice_club_id(invoice_id) = public.get_club_id() and public.is_admin(public.invoice_club_id(invoice_id)));
create policy "Users can delete own club's invoice_items" on public.invoice_items
  for delete using (public.invoice_club_id(invoice_id) = public.get_club_id() and public.is_admin(public.invoice_club_id(invoice_id)));

create policy "Users can view own club's payments" on public.payments
  for select using (public.invoice_club_id(invoice_id) = public.get_club_id() or public.owns_member(public.invoice_member_id(invoice_id)));
create policy "Users can insert into own club's payments" on public.payments
  for insert with check (public.invoice_club_id(invoice_id) = public.get_club_id() and public.is_admin(public.invoice_club_id(invoice_id)));
create policy "Users can update own club's payments" on public.payments
  for update using (public.invoice_club_id(invoice_id) = public.get_club_id() and public.is_admin(public.invoice_club_id(invoice_id))) with check (public.invoice_club_id(invoice_id) = public.get_club_id() and public.is_admin(public.invoice_club_id(invoice_id)));
create policy "Users can delete own club's payments" on public.payments
  for delete using (public.invoice_club_id(invoice_id) = public.get_club_id() and public.is_admin(public.invoice_club_id(invoice_id)));

create policy "Users can view own club's attendance_sessions" on public.attendance_sessions
  for select using (club_id = public.get_club_id());
create policy "Users can insert into own club's attendance_sessions" on public.attendance_sessions
  for insert with check (club_id = public.get_club_id() and (public.is_admin(club_id) or coach_id = auth.uid() or public.is_coach(club_id)));
create policy "Users can update own club's attendance_sessions" on public.attendance_sessions
  for update using (club_id = public.get_club_id() and (public.is_admin(club_id) or coach_id = auth.uid())) with check (club_id = public.get_club_id() and (public.is_admin(club_id) or coach_id = auth.uid()));
create policy "Users can delete own club's attendance_sessions" on public.attendance_sessions
  for delete using (club_id = public.get_club_id() and public.is_admin(club_id));

create policy "Users can view own club's attendance_records" on public.attendance_records
  for select using (public.attendance_session_club_id(session_id) = public.get_club_id() or public.owns_member(member_id));
create policy "Users can insert into own club's attendance_records" on public.attendance_records
  for insert with check (public.attendance_session_club_id(session_id) = public.get_club_id() and public.member_club_id(member_id) = public.get_club_id() and public.is_coach(public.attendance_session_club_id(session_id)));
create policy "Users can update own club's attendance_records" on public.attendance_records
  for update using (public.attendance_session_club_id(session_id) = public.get_club_id() and exists (select 1 from public.attendance_sessions s where s.id = session_id and (s.coach_id = auth.uid() or public.is_admin(s.club_id)))) with check (public.attendance_session_club_id(session_id) = public.get_club_id() and public.member_club_id(member_id) = public.get_club_id());
create policy "Users can delete own club's attendance_records" on public.attendance_records
  for delete using (public.attendance_session_club_id(session_id) = public.get_club_id() and public.is_admin(public.attendance_session_club_id(session_id)));

create policy "Users can view own club's announcements" on public.announcements
  for select using (club_id = public.get_club_id());
create policy "Users can insert into own club's announcements" on public.announcements
  for insert with check (club_id = public.get_club_id() and author_id = auth.uid() and public.is_admin(club_id));
create policy "Users can update own club's announcements" on public.announcements
  for update using (club_id = public.get_club_id() and (public.is_admin(club_id) or author_id = auth.uid())) with check (club_id = public.get_club_id() and author_id = auth.uid());
create policy "Users can delete own club's announcements" on public.announcements
  for delete using (club_id = public.get_club_id() and (public.is_admin(club_id) or author_id = auth.uid()));

create policy "Users can view own club's comments" on public.comments
  for select using (
    public.comment_target_club_id(entity_type, entity_id) = public.get_club_id()
    or author_id = auth.uid()
    or public.user_in_current_club(author_id)
  );
create policy "Users can insert into own club's comments" on public.comments
  for insert with check (
    author_id = auth.uid()
    and (
      public.comment_target_club_id(entity_type, entity_id) = public.get_club_id()
      or public.user_in_current_club(author_id)
    )
  );
create policy "Users can update own club's comments" on public.comments
  for update using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy "Users can delete own club's comments" on public.comments
  for delete using (
    author_id = auth.uid()
    or public.is_admin(public.comment_target_club_id(entity_type, entity_id))
    or (public.comment_target_club_id(entity_type, entity_id) is null and public.user_in_current_club(author_id) and public.is_admin(public.get_club_id()))
  );

create policy "Users can view own club's notification_preferences" on public.notification_preferences
  for select using (club_id = public.get_club_id() and (user_id = auth.uid() or public.is_admin(club_id)));
create policy "Users can insert into own club's notification_preferences" on public.notification_preferences
  for insert with check (club_id = public.get_club_id() and user_id = auth.uid());
create policy "Users can update own club's notification_preferences" on public.notification_preferences
  for update using (club_id = public.get_club_id() and user_id = auth.uid()) with check (club_id = public.get_club_id() and user_id = auth.uid());
create policy "Users can delete own club's notification_preferences" on public.notification_preferences
  for delete using (club_id = public.get_club_id() and (user_id = auth.uid() or public.is_admin(club_id)));

create policy "Users can view own club's audit_logs" on public.audit_logs
  for select using (club_id = public.get_club_id() and public.is_admin(club_id));
create policy "Users can insert into own club's audit_logs" on public.audit_logs
  for insert with check (false);
create policy "Users can update own club's audit_logs" on public.audit_logs
  for update using (false) with check (false);
create policy "Users can delete own club's audit_logs" on public.audit_logs
  for delete using (false);

create policy "Users can view own club's qr_tokens" on public.qr_tokens
  for select using (public.member_club_id(member_id) = public.get_club_id() or public.owns_member(member_id));
create policy "Users can insert into own club's qr_tokens" on public.qr_tokens
  for insert with check (public.member_club_id(member_id) = public.get_club_id() and (public.owns_member(member_id) or public.is_admin(public.member_club_id(member_id))));
create policy "Users can update own club's qr_tokens" on public.qr_tokens
  for update using (public.member_club_id(member_id) = public.get_club_id() and (public.owns_member(member_id) or public.is_admin(public.member_club_id(member_id)))) with check (public.member_club_id(member_id) = public.get_club_id());
create policy "Users can delete own club's qr_tokens" on public.qr_tokens
  for delete using (public.member_club_id(member_id) = public.get_club_id() and (public.owns_member(member_id) or public.is_admin(public.member_club_id(member_id))));
