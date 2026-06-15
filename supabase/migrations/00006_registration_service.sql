create or replace function public.register_for_event(
  p_event_id uuid,
  p_member_id uuid,
  p_custom_answers jsonb default null
)
returns jsonb
language plpgsql
as $$
declare
  v_event public.events%rowtype;
  v_member public.members%rowtype;
  v_registration public.registrations%rowtype;
  v_waitlist_id uuid;
  v_waitlist_position integer;
  v_registered_count integer;
  v_status text;
begin
  select * into v_event
  from public.events
  where id = p_event_id
  for update;

  if not found then
    raise exception 'Event not found' using errcode = 'P0002';
  end if;

  select * into v_member
  from public.members
  where id = p_member_id
  for update;

  if not found then
    raise exception 'Member not found' using errcode = 'P0002';
  end if;

  if v_member.club_id <> v_event.club_id then
    raise exception 'Member must belong to the event club' using errcode = 'P0001';
  end if;

  select * into v_registration
  from public.registrations
  where event_id = p_event_id and member_id = p_member_id
  for update;

  if found and v_registration.status = 'registered' then
    return jsonb_build_object(
      'status', 'registered',
      'waitlistPosition', null,
      'memberEmail', v_member.email,
      'eventName', v_event.name,
      'customAnswers', p_custom_answers
    );
  end if;

  if found and v_registration.status = 'waitlisted' then
    select position into v_waitlist_position
    from public.waitlist
    where event_id = p_event_id and member_id = p_member_id;

    return jsonb_build_object(
      'status', 'waitlisted',
      'waitlistPosition', v_waitlist_position,
      'memberEmail', v_member.email,
      'eventName', v_event.name,
      'customAnswers', p_custom_answers
    );
  end if;

  delete from public.waitlist
  where event_id = p_event_id and member_id = p_member_id;

  select count(*) into v_registered_count
  from public.registrations
  where event_id = p_event_id and status = 'registered';

  if v_event.capacity is not null and v_registered_count >= v_event.capacity then
    insert into public.registrations (event_id, member_id, status)
    values (p_event_id, p_member_id, 'waitlisted')
    on conflict (event_id, member_id)
    do update set status = excluded.status, registered_at = now();

    select coalesce(max(position), 0) + 1 into v_waitlist_position
    from public.waitlist
    where event_id = p_event_id;

    insert into public.waitlist (event_id, member_id, position)
    values (p_event_id, p_member_id, v_waitlist_position)
    on conflict (event_id, member_id)
    do update set position = excluded.position, joined_at = now();

    v_status := 'waitlisted';
  else
    insert into public.registrations (event_id, member_id, status)
    values (p_event_id, p_member_id, 'registered')
    on conflict (event_id, member_id)
    do update set status = excluded.status, registered_at = now();

    delete from public.waitlist
    where event_id = p_event_id and member_id = p_member_id;

    v_status := 'registered';
    v_waitlist_position := null;
  end if;

  return jsonb_build_object(
    'status', v_status,
    'waitlistPosition', v_waitlist_position,
    'memberEmail', v_member.email,
    'eventName', v_event.name,
    'customAnswers', p_custom_answers
  );
end;
$$;

create or replace function public.cancel_registration_for_event(
  p_event_id uuid,
  p_member_id uuid
)
returns jsonb
language plpgsql
as $$
declare
  v_event public.events%rowtype;
  v_registration public.registrations%rowtype;
  v_waitlist_row public.waitlist%rowtype;
  v_promoted_email text;
  v_promoted_member_id uuid;
  v_promoted_position integer;
  v_was_registered boolean := false;
begin
  select * into v_event
  from public.events
  where id = p_event_id
  for update;

  if not found then
    raise exception 'Event not found' using errcode = 'P0002';
  end if;

  select * into v_registration
  from public.registrations
  where event_id = p_event_id and member_id = p_member_id
  for update;

  if not found then
    raise exception 'Registration not found' using errcode = 'P0002';
  end if;

  v_was_registered := v_registration.status = 'registered';

  update public.registrations
  set status = 'cancelled'
  where event_id = p_event_id and member_id = p_member_id;

  delete from public.waitlist
  where event_id = p_event_id and member_id = p_member_id;

  if v_was_registered then
    select * into v_waitlist_row
    from public.waitlist
    where event_id = p_event_id
    order by position asc, joined_at asc
    limit 1
    for update;

    if found then
      v_promoted_member_id := v_waitlist_row.member_id;
      v_promoted_position := v_waitlist_row.position;

      update public.registrations
      set status = 'registered', registered_at = now()
      where event_id = p_event_id and member_id = v_promoted_member_id;

      delete from public.waitlist where id = v_waitlist_row.id;

      update public.waitlist
      set position = position - 1
      where event_id = p_event_id and position > v_promoted_position;

      select email into v_promoted_email
      from public.members
      where id = v_promoted_member_id;
    end if;
  end if;

  return jsonb_build_object(
    'status', 'cancelled',
    'promotedMemberId', v_promoted_member_id,
    'promotedMemberEmail', v_promoted_email,
    'promotedWaitlistPosition', v_promoted_position,
    'eventName', v_event.name
  );
end;
$$;
