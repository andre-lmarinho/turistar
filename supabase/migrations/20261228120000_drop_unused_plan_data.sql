-- Removes what the app stopped using: day labels, two parts of `create_full_plan`, `plans.budget`, and the second
-- ID of an event. A constraint now keeps the owner in the trip.
--
-- The app must already run without these before this goes live. An older app cannot create or open a trip after it.

alter table public.plans
  drop column budget,
  -- Deferred, because a new trip has no members yet when its row goes in.
  add constraint plans_owner_is_member foreign key (id, user_id)
    references public.plan_members (plan_id, user_id) deferrable initially deferred;

-- `event_id` names an event, and its version gives it a place in the plan.
alter table public.plan_events
  drop column id,
  drop constraint plan_events_plan_id_version_key,
  add constraint plan_events_pkey primary key (plan_id, version);

update public.demo_baseline baseline
set plan = baseline.plan - 'budget',
    snapshot = jsonb_set(baseline.snapshot, '{state,days}', (
      select jsonb_agg(day - 'label' order by position)
      from jsonb_array_elements(baseline.snapshot #> '{state,days}') with ordinality as days(day, position)
    ));

create or replace function public.empty_trip_days(_start_date date, _end_date date) returns jsonb
language sql stable
set search_path = ''
as $$
  select jsonb_agg(
    jsonb_build_object(
      'id', to_char(day, 'YYYY-MM-DD'),
      -- The gaps leave room to insert between two days. The app counts in the same steps (POSITION_SCALE).
      'position', (number * 1024)::text,
      'activities', '[]'::jsonb
    )
    order by number
  )
  from generate_series(_start_date::timestamp, _end_date::timestamp, interval '1 day') with ordinality as days(day, number)
$$;

-- Replacing a function cannot change its parameters or what it returns.
drop function public.create_full_plan(
  text, text, double precision, double precision, text, date, date, uuid, text, text
);
create function public.create_full_plan(
  _title text,
  _dest_name text,
  _start_date date,
  _end_date date,
  _dest_lat double precision default null,
  _dest_long double precision default null,
  _dest_country text default null,
  _cover_image text default null,
  _currency text default 'USD'
) returns table (result_plan_id uuid)
language plpgsql security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise exception 'create_full_plan: not authenticated';
  end if;

  insert into public.plans (
    title, start_date, end_date, user_id, cover_image,
    destination_name, destination_country, latitude, longitude, currency
  )
  values (
    nullif(btrim(_title), ''), _start_date, _end_date, v_user, _cover_image,
    nullif(btrim(_dest_name), ''), nullif(upper(btrim(_dest_country)), ''), _dest_lat, _dest_long, _currency
  )
  returning id into result_plan_id;

  insert into public.plan_snapshots (plan_id, state)
  values (result_plan_id, jsonb_build_object('days', public.empty_trip_days(_start_date, _end_date)));

  insert into public.plan_members (plan_id, user_id, tier, created_by)
  values (result_plan_id, v_user, 'admin', v_user);

  return next;
end;
$$;
revoke all on function public.create_full_plan(
  text, text, date, date, double precision, double precision, text, text, text
) from public, anon;
grant execute on function public.create_full_plan(
  text, text, date, date, double precision, double precision, text, text, text
) to authenticated, service_role;

-- The token is the credential, so this runs without an account. It names each field it returns: costs, notes, and any
-- field added later stay inside the trip.
create or replace function public.get_plan_invite(_token uuid) returns table (
  joined_plan_id uuid,
  title text,
  destination_name text,
  start_date date,
  end_date date,
  latitude double precision,
  longitude double precision,
  cover_image text,
  inviter_name text,
  days jsonb
)
language sql stable security definer
set search_path = ''
as $$
  select
    case when public.is_plan_member(plan.id) then plan.id end,
    plan.title,
    plan.destination_name,
    plan.start_date,
    plan.end_date,
    plan.latitude,
    plan.longitude,
    plan.cover_image,
    inviter.display_name,
    (
      select jsonb_agg(
        jsonb_build_object(
          'id', day.value -> 'id',
          'activities', coalesce(
            (
              select jsonb_agg(
                jsonb_strip_nulls(
                  jsonb_build_object(
                    'id', activity.value -> 'id',
                    'title', activity.value -> 'title',
                    'address', activity.value -> 'address',
                    'startTime', activity.value -> 'startTime',
                    'duration', activity.value -> 'duration',
                    'imageUrl', activity.value -> 'imageUrl',
                    'photo', activity.value -> 'photo',
                    'latitude', activity.value -> 'latitude',
                    'longitude', activity.value -> 'longitude'
                  )
                )
                order by activity.ordinality
              )
              from jsonb_array_elements(day.value -> 'activities') with ordinality as activity
            ),
            '[]'::jsonb
          )
        )
        order by day.ordinality
      )
      from jsonb_array_elements(snapshot.state -> 'days') with ordinality as day
    )
  from public.plan_invite_links link
  join public.plans plan on plan.id = link.plan_id
  join public.plan_snapshots snapshot on snapshot.plan_id = plan.id
  left join public.profiles inviter on inviter.id = link.created_by
  where link.token = _token;
$$;

-- A snapshot always has days. Expenses move by the same rule as activities in `changeDateRangeOperations`.
create or replace function public.sync_plan_dates_from_snapshot() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  old_days date[];
  new_days date[];
begin
  select array_agg((day->>'id')::date order by position) into old_days
  from jsonb_array_elements(old.state->'days') with ordinality as days(day, position);
  select array_agg((day->>'id')::date order by position) into new_days
  from jsonb_array_elements(new.state->'days') with ordinality as days(day, position);

  if old_days = new_days then
    return new;
  end if;

  update public.plans
  set start_date = new_days[1], end_date = new_days[cardinality(new_days)]
  where id = new.plan_id;

  if cardinality(old_days) = cardinality(new_days) then
    update public.budget_entries entry
    set day = moved.new_day
    from unnest(old_days, new_days) as moved(old_day, new_day)
    where entry.plan_id = new.plan_id and entry.day = moved.old_day and moved.old_day <> moved.new_day;
  else
    update public.budget_entries entry
    set day = case when entry.day < new_days[1] then new_days[1] else new_days[cardinality(new_days)] end
    where entry.plan_id = new.plan_id and entry.day <> all (new_days);
  end if;

  return new;
end;
$$;

create or replace function public.maybe_reset_demo()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  demo_uid uuid;
  companion_ids constant uuid[] := array[
    '36a3b688-e770-4656-8262-6592809b46a1', '36a3b688-e770-4656-8262-6592809b46b1', '36a3b688-e770-4656-8262-6592809b46c1'
  ];
  last_reset timestamptz;
  today date := (now() at time zone 'America/Bahia')::date;
  first_day date;
  start_day date;
  end_day date;
  shifted_days jsonb;
  b record;
begin
  select id into demo_uid from auth.users where email = 'demo@turistar.me';
  if demo_uid is null or not exists (select 1 from public.demo_baseline) then
    return false;
  end if;

  -- The demo session may restore itself. SQL maintenance/seed runs as postgres.
  if auth.uid() is distinct from demo_uid
    and not (auth.uid() is null and session_user in ('postgres', 'supabase_admin')) then
    return false;
  end if;

  insert into public.demo_reset_state (id, last_reset_at)
  values (true, 'epoch'::timestamptz) on conflict (id) do nothing;
  select r.last_reset_at into last_reset
  from public.demo_reset_state r where r.id = true for update;
  if last_reset > now() - interval '1 hour' then
    return false;
  end if;

  -- A visitor can make a companion admin and leave the trip, which passes it on. Take it back from them,
  -- but never take over a plan that now belongs to another account.
  if exists (
    select 1 from public.plans p join public.demo_baseline baseline on baseline.plan_id = p.id
    where p.user_id is null or p.user_id <> all (companion_ids || demo_uid)
  ) then
    raise exception 'maybe_reset_demo: baseline plan is not owned by demo user_id=%', demo_uid;
  end if;

  -- Nobody can sign in to these accounts: they have no password, and they are banned. The trigger on
  -- auth.users creates their profiles.
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, banned_until, confirmation_token,
    recovery_token, email_change_token_new, email_change, email_change_token_current, phone_change,
    phone_change_token, reauthentication_token, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  )
  select '00000000-0000-0000-0000-000000000000', companion_ids[n], 'authenticated', 'authenticated',
    lower(name) || '@demo.turistar.me', '', now(), '2999-01-01', '', '', '', '', '', '', '', '', '{}',
    jsonb_build_object('username', 'demouser-' || lower(name), 'full_name', name), now(), now()
  from unnest(array['Ana', 'Bruno', 'Clara']) with ordinality as companions(name, n)
  on conflict (id) do nothing;
  update public.profiles set avatar_url = '/demo-' || lower(display_name) || '.svg' where id = any (companion_ids);

  -- Match the itinerary writer's snapshot-first lock order before restoring plans.
  perform s.plan_id from public.plan_snapshots s
  join public.demo_baseline baseline on baseline.plan_id = s.plan_id
  order by s.plan_id for update of s;

  delete from public.plans p where p.user_id = demo_uid
    and not exists (select 1 from public.demo_baseline baseline where baseline.plan_id = p.id);
  delete from public.plan_events e
    where exists (select 1 from public.demo_baseline baseline where baseline.plan_id = e.plan_id);

  for b in select plan_id, plan, snapshot, budget from public.demo_baseline order by plan_id loop
    first_day := (b.snapshot #>> '{state,days,0,id}')::date;
    start_day := today + (b.plan->>'start_offset_days')::integer;
    select jsonb_agg(
      day || jsonb_build_object('id', to_char(start_day + ((day->>'id')::date - first_day), 'YYYY-MM-DD'))
      order by ordinal
    ) into shifted_days
    from jsonb_array_elements(b.snapshot #> '{state,days}') with ordinality as days(day, ordinal);
    end_day := (shifted_days->-1->>'id')::date;

    insert into public.plans (
      id, user_id, title, description, start_date, end_date, public_slug, cover_image,
      destination_name, destination_country, latitude, longitude, currency
    ) values (
      b.plan_id, demo_uid, b.plan->>'title', b.plan->>'description', start_day, end_day,
      b.plan->>'public_slug', b.plan->>'cover_image',
      b.plan->>'destination_name', b.plan->>'destination_country',
      (b.plan->>'latitude')::double precision, (b.plan->>'longitude')::double precision,
      coalesce(b.plan->>'currency', 'USD')
    ) on conflict (id) do update set
      user_id = excluded.user_id,
      title = excluded.title, description = excluded.description, start_date = excluded.start_date, end_date = excluded.end_date,
      public_slug = excluded.public_slug, cover_image = excluded.cover_image,
      destination_name = excluded.destination_name, destination_country = excluded.destination_country,
      latitude = excluded.latitude, longitude = excluded.longitude, currency = excluded.currency;

    -- An open tab ignores a version older than its own, so a restored trip gets a newer one.
    insert into public.plan_snapshots as current (plan_id, version, state, updated_at)
    values (b.plan_id, (b.snapshot->>'version')::bigint, jsonb_set(b.snapshot->'state', '{days}', shifted_days), now())
    on conflict (plan_id) do update set
      version = greatest(current.version + 1, excluded.version), state = excluded.state, updated_at = excluded.updated_at;

    delete from public.plan_members where plan_id = b.plan_id;
    insert into public.plan_members (plan_id, user_id, tier)
    values (b.plan_id, demo_uid, 'admin');
    -- Members show in the order they joined.
    insert into public.plan_members (plan_id, user_id, tier, created_at)
    select b.plan_id, member::uuid, 'member', now() + n * interval '1 second'
    from jsonb_array_elements_text(b.plan->'members') with ordinality as members(member, n);

    delete from public.budget_entries where plan_id = b.plan_id;
    insert into public.budget_entries (id, plan_id, description, category, amount, day)
    select (entry->>'id')::uuid, b.plan_id, entry->>'description', entry->>'category',
      (entry->>'amount')::numeric, start_day + ((entry->>'day')::date - first_day)
    from jsonb_array_elements(b.budget) as entries(entry);
  end loop;

  update public.profiles set display_name = 'Demo User', slug = 'demouser', avatar_url = '/demo-avatar.svg'
  where id = demo_uid;
  update public.demo_reset_state set last_reset_at = now() where id = true;
  return true;
end;
$$;
