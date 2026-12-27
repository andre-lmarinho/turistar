-- What a trip always has becomes a rule of the schema: a title, a destination, dates, at least one day, and an
-- owner who is one of its admins. The live app already sends all of it, so it keeps working.

-- Days ------------------------------------------------------------------------------------------------------------

create function public.empty_trip_days(_start_date date, _end_date date) returns jsonb
language sql stable
set search_path = ''
as $$
  select jsonb_agg(
    jsonb_build_object(
      'id', to_char(day, 'YYYY-MM-DD'),
      'label', to_char(day, 'Dy, DD Mon'),
      -- The gaps leave room to insert between two days. The app counts in the same steps (POSITION_SCALE).
      'position', (number * 1024)::text,
      'activities', '[]'::jsonb
    )
    order by number
  )
  from generate_series(_start_date::timestamp, _end_date::timestamp, interval '1 day') with ordinality as days(day, number)
$$;
revoke all on function public.empty_trip_days(date, date) from public, anon, authenticated;

insert into public.plan_snapshots (plan_id)
select id from public.plans
on conflict (plan_id) do nothing;

-- Until now the app showed these days, and saved them with the first edit. The trigger on the table then
-- copies the dates to the plan.
update public.plan_snapshots snapshot
set state = snapshot.state || jsonb_build_object(
  'days',
  case
    when plan.start_date <= plan.end_date then public.empty_trip_days(plan.start_date, plan.end_date)
    else public.empty_trip_days(current_date, current_date + 2)
  end
)
from public.plans plan
where plan.id = snapshot.plan_id
  and coalesce(jsonb_array_length(snapshot.state -> 'days'), 0) = 0;

alter table public.plan_snapshots
  alter column state drop default,
  add constraint plan_snapshots_has_days check (coalesce(jsonb_array_length(state -> 'days'), 0) > 0);

-- The dates follow the days of the snapshot, through a trigger that does not need this. Trips that nobody edited
-- since that trigger exists may still have other dates, or none.
revoke update (start_date, end_date) on public.plans from authenticated;
update public.plans plan
set start_date = (snapshot.state #>> '{days,0,id}')::date,
    end_date = (snapshot.state #>> '{days,-1,id}')::date
from public.plan_snapshots snapshot
where snapshot.plan_id = plan.id
  and (plan.start_date::text, plan.end_date::text)
    is distinct from (snapshot.state #>> '{days,0,id}', snapshot.state #>> '{days,-1,id}');

-- Values that every plan and expense has ---------------------------------------------------------------------------

-- The app showed these same values in place of the missing ones.
update public.plans plan
set title = coalesce(nullif(btrim(plan.title), ''), nullif(btrim(plan.destination_name), ''), 'Untitled plan'),
    destination_name = coalesce(nullif(btrim(plan.destination_name), ''), nullif(btrim(plan.title), ''), 'Untitled plan')
where nullif(btrim(plan.title), '') is null
  or nullif(btrim(plan.destination_name), '') is null;

alter table public.plans
  alter column title set not null,
  alter column destination_name set not null,
  alter column start_date set not null,
  alter column end_date set not null;

update public.budget_entries
set description = coalesce(description, ''),
    amount = coalesce(amount, 0),
    category = case
      when category in ('transport', 'lodging', 'food', 'activities', 'shopping', 'documents') then category
      else 'transport'
    end
where description is null
  or amount is null
  or category is null
  or category not in ('transport', 'lodging', 'food', 'activities', 'shopping', 'documents');

alter table public.budget_entries
  alter column description set not null,
  alter column amount set not null,
  alter column category set not null,
  add constraint budget_entries_category_check
    check (category in ('transport', 'lodging', 'food', 'activities', 'shopping', 'documents'));

-- The owner is a member --------------------------------------------------------------------------------------------

update public.plans plan
set user_id = (
  select member.user_id
  from public.plan_members member
  where member.plan_id = plan.id and member.tier = 'admin'
  order by member.created_at
  limit 1
)
where plan.user_id is null;

insert into public.plan_members (plan_id, user_id, tier, created_at)
select id, user_id, 'admin', created_at
from public.plans
where user_id is not null
on conflict (plan_id, user_id) do update set tier = 'admin'
where public.plan_members.tier <> 'admin';

create or replace function public.is_plan_admin(_plan_id uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.plan_members member
    where member.plan_id = _plan_id
      and member.user_id = (select auth.uid())
      and member.tier = 'admin'
  );
$$;

create or replace function public.is_plan_member(_plan_id uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.plan_members member
    where member.plan_id = _plan_id
      and member.user_id = (select auth.uid())
  );
$$;

alter policy "Members can read their plans" on public.plans
  using (public.is_plan_member(id));
alter policy "Members can update editable plan fields" on public.plans
  using (public.is_plan_member(id))
  with check (public.is_plan_member(id));

create or replace function public.accept_plan_invite(_token uuid) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_link public.plan_invite_links;
begin
  if v_user is null then
    raise exception 'accept_plan_invite: not authenticated';
  end if;

  -- Any visitor can enter the demo account, so its membership would publish the trip.
  if exists (select 1 from auth.users u where u.id = v_user and u.email = 'demo@turistar.me') then
    raise exception 'accept_plan_invite: the demo account cannot join a plan';
  end if;

  -- The lock makes turning the link off wait for a join in progress, and the other way around.
  select * into v_link from public.plan_invite_links link where link.token = _token for update;
  if not found then
    return null;
  end if;

  insert into public.plan_members (plan_id, user_id, tier, created_by)
  values (v_link.plan_id, v_user, 'member', v_link.created_by)
  on conflict (plan_id, user_id) do nothing;

  return v_link.plan_id;
end;
$$;

create or replace function public.add_plan_member_by_email(
  _plan_id uuid,
  _email text,
  _tier public.plan_member_tier default 'member'
) returns table (user_id uuid, tier public.plan_member_tier)
language plpgsql security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_email text := lower(btrim(_email));
  v_target uuid;
begin
  if not public.is_plan_admin(_plan_id) then
    raise exception 'add_plan_member_by_email: not authorized for plan_id=% user_id=%', _plan_id, v_user;
  end if;

  select u.id into v_target from auth.users u where lower(u.email) = v_email limit 1;
  if v_target is null then
    raise exception 'add_plan_member_by_email: user not registered for plan_id=% email=%', _plan_id, v_email
      using errcode = 'P0002';
  end if;

  -- An invite never changes the tier of someone already in the trip. The owner must stay an admin.
  insert into public.plan_members (plan_id, user_id, tier, created_by)
  values (_plan_id, v_target, _tier, v_user)
  on conflict on constraint plan_members_pkey do nothing;

  return query
    select member.user_id, member.tier
    from public.plan_members member
    where member.plan_id = _plan_id and member.user_id = v_target;
end;
$$;

-- The three functions below take the same lock, because the owner can pass the trip to an admin whom someone
-- else removes or demotes at the same time.

create or replace function public.leave_plan(_plan_id uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_new_owner uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(_plan_id::text, 0));

  if exists (select 1 from public.plans plan where plan.id = _plan_id and plan.user_id = v_user) then
    select member.user_id into v_new_owner
    from public.plan_members member
    where member.plan_id = _plan_id and member.tier = 'admin' and member.user_id <> v_user
    order by member.created_at
    limit 1;
    if v_new_owner is null then
      raise exception 'leave_plan: plan must have at least one admin for plan_id=%', _plan_id;
    end if;
    update public.plans set user_id = v_new_owner where id = _plan_id;
  end if;

  delete from public.plan_members where plan_id = _plan_id and user_id = v_user;
  if not found then
    raise exception 'leave_plan: member not found for plan_id=% user_id=%', _plan_id, v_user;
  end if;
end;
$$;

create or replace function public.remove_plan_member(_plan_id uuid, _user_id uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not public.is_plan_admin(_plan_id) then
    raise exception 'remove_plan_member: not authorized for plan_id=% user_id=%', _plan_id, (select auth.uid());
  end if;

  perform pg_advisory_xact_lock(hashtextextended(_plan_id::text, 0));

  if exists (select 1 from public.plans plan where plan.id = _plan_id and plan.user_id = _user_id) then
    raise exception 'remove_plan_member: owner cannot be removed for plan_id=% user_id=%', _plan_id, _user_id;
  end if;

  -- The removed person may still have the link. It goes first, because accept_plan_invite locks it before it
  -- touches the members.
  delete from public.plan_invite_links where plan_id = _plan_id;
  delete from public.plan_members where plan_id = _plan_id and user_id = _user_id;
  if not found then
    raise exception 'remove_plan_member: member not found for plan_id=% user_id=%', _plan_id, _user_id;
  end if;
end;
$$;

create or replace function public.update_plan_member_tier(
  _plan_id uuid,
  _user_id uuid,
  _tier public.plan_member_tier
) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not public.is_plan_admin(_plan_id) then
    raise exception 'update_plan_member_tier: not authorized for plan_id=% user_id=%', _plan_id, (select auth.uid());
  end if;

  perform pg_advisory_xact_lock(hashtextextended(_plan_id::text, 0));

  if exists (select 1 from public.plans plan where plan.id = _plan_id and plan.user_id = _user_id) then
    raise exception 'update_plan_member_tier: owner tier cannot be changed for plan_id=% user_id=%', _plan_id, _user_id;
  end if;

  update public.plan_members set tier = _tier where plan_id = _plan_id and user_id = _user_id;
  if not found then
    raise exception 'update_plan_member_tier: member not found for plan_id=% user_id=%', _plan_id, _user_id;
  end if;
end;
$$;

drop function public.plan_admin_count(uuid);

-- Reading and writing complete plans ------------------------------------------------------------------------------

create or replace function public.create_full_plan(
  _title text,
  _dest_name text,
  _dest_lat double precision default null,
  _dest_long double precision default null,
  _dest_country text default null,
  _start_date date default null,
  _end_date date default null,
  _user_id uuid default null,
  _cover_image text default null,
  _currency text default 'USD'
) returns table (result_plan_id uuid, result_public_slug text)
language plpgsql security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise exception 'create_full_plan: not authenticated';
  end if;
  if _user_id <> v_user then
    raise exception 'create_full_plan: user_id does not match auth.uid';
  end if;

  insert into public.plans (
    title, start_date, end_date, user_id, cover_image,
    destination_name, destination_country, latitude, longitude, currency
  )
  values (
    nullif(btrim(_title), ''), _start_date, _end_date, v_user, _cover_image,
    nullif(btrim(_dest_name), ''), nullif(upper(btrim(_dest_country)), ''), _dest_lat, _dest_long, _currency
  )
  returning id, public_slug into result_plan_id, result_public_slug;

  insert into public.plan_snapshots (plan_id, state)
  values (result_plan_id, jsonb_build_object('days', public.empty_trip_days(_start_date, _end_date)));

  insert into public.plan_members (plan_id, user_id, tier, created_by)
  values (result_plan_id, v_user, 'admin', v_user);

  return next;
end;
$$;

create or replace function public.append_plan_events(
  plan_id uuid,
  base_version bigint,
  events jsonb,
  snapshot_state jsonb default null
) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_auth_uid uuid := (select auth.uid());
  v_current_version bigint;
  v_new_version bigint;
  v_event_record jsonb;
  v_inserted_events jsonb := '[]'::jsonb;
  v_event_id uuid;
  v_event_type text;
  v_event_payload jsonb;
begin
  if not public.is_plan_member(append_plan_events.plan_id) then
    raise exception 'append_plan_events: not authorized for plan_id=% user_id=%', plan_id, v_auth_uid;
  end if;

  if jsonb_typeof(events) is distinct from 'array' then
    raise exception 'append_plan_events: events must be a JSON array for plan_id=%', plan_id;
  end if;

  select snapshot.version
  into v_current_version
  from public.plan_snapshots snapshot
  where snapshot.plan_id = append_plan_events.plan_id
  for update;

  if base_version <> v_current_version then
    return jsonb_build_object(
      'version', v_current_version,
      'inserted_events', '[]'::jsonb
    );
  end if;

  v_new_version := v_current_version;

  for v_event_record in
    select event_value
    from jsonb_array_elements(events) as event_items(event_value)
  loop
    v_event_type := nullif(btrim(v_event_record ->> 'type'), '');
    if v_event_type is null then
      raise exception 'append_plan_events: event type is required for plan_id=%', plan_id;
    end if;

    v_new_version := v_new_version + 1;
    v_event_id := coalesce(nullif(v_event_record ->> 'id', '')::uuid, gen_random_uuid());
    v_event_payload := coalesce(v_event_record -> 'payload', '{}'::jsonb);

    -- The actor is the person who calls, and never a value from the client.
    insert into public.plan_events (event_id, plan_id, version, event_type, payload, actor_id)
    values (v_event_id, append_plan_events.plan_id, v_new_version, v_event_type, v_event_payload, v_auth_uid);

    v_inserted_events := v_inserted_events || jsonb_build_object(
      'event_id', v_event_id,
      'version', v_new_version,
      'event_type', v_event_type,
      'payload', v_event_payload
    );
  end loop;

  update public.plan_snapshots snapshot
  set version = v_new_version,
      state = snapshot_state,
      updated_at = now()
  where snapshot.plan_id = append_plan_events.plan_id;

  return jsonb_build_object(
    'version', v_new_version,
    'inserted_events', v_inserted_events
  );
end;
$$;

-- Nobody reads the other columns, and replacing a function cannot change what it returns.
drop function public.get_user_plan_summaries();
create function public.get_user_plan_summaries() returns table (
  id uuid,
  title text,
  start_date date,
  end_date date,
  destination_name text,
  destination_country text,
  cover_image text,
  activity_count bigint
)
language sql stable
set search_path = ''
as $$
  select plan.id, plan.title, plan.start_date, plan.end_date,
    plan.destination_name, plan.destination_country, plan.cover_image,
    (
      select coalesce(sum(jsonb_array_length(day -> 'activities')), 0)::bigint
      from jsonb_array_elements(snapshot.state -> 'days') as day
    )
  from public.plan_members member
  join public.plans plan on plan.id = member.plan_id
  join public.plan_snapshots snapshot on snapshot.plan_id = plan.id
  where member.user_id = (select auth.uid())
  -- No LIMIT: the map uses all plans; the service limits the cards to 50.
  order by snapshot.updated_at desc, plan.id;
$$;
revoke all on function public.get_user_plan_summaries() from public, anon;
grant execute on function public.get_user_plan_summaries() to authenticated, service_role;

-- Events ----------------------------------------------------------------------------------------------------------

-- No longer asks for `label` in a day or `fromDayId` in a move, which the app stores and never reads, and no longer
-- accepts `day.updated`, which it never sends.
create or replace function public.validate_plan_event_payload() returns trigger
language plpgsql
set search_path = ''
as $$
declare
  payload jsonb := new.payload;
  activity jsonb := payload -> 'activity';
  day jsonb := payload -> 'day';
  is_valid boolean;
begin
  is_valid := case new.event_type
    when 'activity.created' then
      jsonb_typeof(payload -> 'dayId') = 'string'
      and jsonb_typeof(payload -> 'position') = 'string'
      and jsonb_typeof(activity -> 'id') = 'string'
      and jsonb_typeof(activity -> 'title') = 'string'
    when 'activity.updated' then
      jsonb_typeof(payload -> 'activityId') = 'string'
      and jsonb_typeof(payload -> 'patch') = 'object'
    when 'activity.deleted' then
      jsonb_typeof(payload -> 'activityId') = 'string'
    when 'activity.moved' then
      jsonb_typeof(payload -> 'activityId') = 'string'
      and jsonb_typeof(payload -> 'toDayId') = 'string'
      and jsonb_typeof(payload -> 'position') = 'string'
    when 'day.created' then
      jsonb_typeof(day -> 'id') = 'string'
      and jsonb_typeof(day -> 'position') = 'string'
      and jsonb_typeof(day -> 'activities') = 'array'
    when 'day.removed' then
      jsonb_typeof(payload -> 'dayId') = 'string'
      and jsonb_typeof(payload -> 'moveRemainingTo') = 'string'
    when 'day.reordered' then
      jsonb_typeof(payload -> 'dayId') = 'string'
      and jsonb_typeof(payload -> 'position') = 'string'
  end;

  -- A missing field or an unknown type leaves null here.
  if is_valid is not true then
    raise exception 'validate_plan_event_payload: invalid % payload for event_id=%', new.event_type, new.event_id
      using errcode = '22023';
  end if;
  return new;
end;
$$;

-- Accounts --------------------------------------------------------------------------------------------------------

-- The constraints on `profiles.slug` already refuse a missing, malformed or taken username.
create or replace function public.provision_user_profile() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  username text := lower(btrim(new.raw_user_meta_data ->> 'username'));
begin
  insert into public.profiles (id, slug, display_name)
  values (
    new.id,
    username,
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
      username
    )
  );
  return new;
end;
$$;
