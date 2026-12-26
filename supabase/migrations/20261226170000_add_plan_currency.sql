begin;

-- The ISO 4217 code of the money of a trip. It only chooses the symbol: amounts are never converted.
alter table public.plans
  add column currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$');
grant select (currency), update (currency) on public.plans to authenticated;

-- A new parameter makes a new function, so the old one has to go first. A call without a currency still works.
drop function public.create_full_plan(
  text, text, double precision, double precision, text, date, date, uuid, text
);

create function public.create_full_plan(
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
)
returns table(result_plan_id uuid, result_public_slug text)
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_auth_uid uuid;
  v_user_id uuid;
  v_title text;
  v_destination_name text;
  v_country text;
begin
  v_auth_uid := (select auth.uid());

  if v_auth_uid is null then
    raise exception 'create_full_plan: not authenticated';
  end if;

  v_user_id := coalesce(_user_id, v_auth_uid);

  if v_user_id <> v_auth_uid then
    raise exception 'create_full_plan: user_id does not match auth.uid';
  end if;

  v_title := nullif(btrim(_title), '');
  v_destination_name := nullif(btrim(_dest_name), '');
  v_country := nullif(upper(btrim(_dest_country)), '');

  insert into public.plans (
    title, start_date, end_date, user_id, cover_image,
    destination_name, destination_country, latitude, longitude, currency
  )
  values (
    v_title, _start_date, _end_date, v_user_id, _cover_image,
    v_destination_name, v_country, _dest_lat, _dest_long, _currency
  )
  returning id, public_slug into result_plan_id, result_public_slug;

  insert into public.plan_snapshots (plan_id)
  values (result_plan_id)
  on conflict (plan_id) do nothing;

  insert into public.plan_members (plan_id, user_id, tier, created_by)
  values (result_plan_id, v_user_id, 'admin', v_user_id)
  on conflict (plan_id, user_id) do nothing;

  return query select result_plan_id, result_public_slug;
end;
$$;

revoke all on function public.create_full_plan(
  text, text, double precision, double precision, text, date, date, uuid, text, text
) from public, anon;
grant execute on function public.create_full_plan(
  text, text, double precision, double precision, text, date, date, uuid, text, text
) to authenticated, service_role;

-- The hourly reset also restores the currency that a visitor changed.
create or replace function public.maybe_reset_demo()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  demo_uid uuid;
  last_reset timestamptz;
  today date := (now() at time zone 'America/Bahia')::date;
  first_day date;
  start_day date;
  end_day date;
  shifted_days jsonb;
  restored_state jsonb;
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

  -- Never take over a plan that now belongs to another account.
  if exists (
    select 1 from public.plans p join public.demo_baseline baseline on baseline.plan_id = p.id
    where p.user_id is distinct from demo_uid
  ) then
    raise exception 'maybe_reset_demo: baseline plan is not owned by demo user_id=%', demo_uid;
  end if;

  -- Match the itinerary writer's snapshot-first lock order before restoring plans.
  perform s.plan_id from public.plan_snapshots s
  join public.demo_baseline baseline on baseline.plan_id = s.plan_id
  order by s.plan_id for update of s;

  delete from public.plans p where p.user_id = demo_uid
    and not exists (select 1 from public.demo_baseline baseline where baseline.plan_id = p.id);
  delete from public.plan_events e
    where exists (select 1 from public.demo_baseline baseline where baseline.plan_id = e.plan_id);

  for b in select plan_id, plan, snapshot, budget from public.demo_baseline order by plan_id loop
    restored_state := b.snapshot->'state';
    first_day := (restored_state->'days'->0->>'id')::date;
    start_day := (b.plan->>'start_date')::date;
    end_day := (b.plan->>'end_date')::date;

    if b.plan ? 'start_offset_days' and first_day is not null then
      start_day := today + (b.plan->>'start_offset_days')::integer;
      select jsonb_agg(
        day || jsonb_build_object(
          'id', to_char(start_day + ((day->>'id')::date - first_day), 'YYYY-MM-DD'),
          'label', to_char(start_day + ((day->>'id')::date - first_day), 'Dy, DD Mon')
        ) order by ordinal
      ) into shifted_days
      from jsonb_array_elements(restored_state->'days') with ordinality as days(day, ordinal);
      restored_state := jsonb_set(restored_state, '{days}', shifted_days);
    end if;

    -- Metadata agrees with the restored calendar, including INSERT (no date trigger).
    if first_day is not null then
      start_day := (restored_state->'days'->0->>'id')::date;
      end_day := (restored_state->'days'->-1->>'id')::date;
    end if;

    insert into public.plans (
      id, user_id, title, description, start_date, end_date, budget, public_slug, cover_image,
      destination_name, destination_country, latitude, longitude
    ) values (
      b.plan_id, demo_uid, b.plan->>'title', b.plan->>'description', start_day, end_day,
      (b.plan->>'budget')::numeric, b.plan->>'public_slug', b.plan->>'cover_image',
      b.plan->>'destination_name', b.plan->>'destination_country',
      (b.plan->>'latitude')::double precision, (b.plan->>'longitude')::double precision
    ) on conflict (id) do update set
      title = excluded.title, description = excluded.description, start_date = excluded.start_date, end_date = excluded.end_date,
      budget = excluded.budget, public_slug = excluded.public_slug, cover_image = excluded.cover_image,
      destination_name = excluded.destination_name, destination_country = excluded.destination_country,
      latitude = excluded.latitude, longitude = excluded.longitude, currency = default;

    -- An open tab ignores a version older than its own, so a restored trip gets a newer one.
    insert into public.plan_snapshots as current (plan_id, version, state, updated_at)
    values (b.plan_id, (b.snapshot->>'version')::bigint, restored_state, now())
    on conflict (plan_id) do update set
      version = greatest(current.version + 1, excluded.version), state = excluded.state, updated_at = excluded.updated_at;

    delete from public.plan_members where plan_id = b.plan_id;
    insert into public.plan_members (plan_id, user_id, tier)
    values (b.plan_id, demo_uid, 'admin');

    delete from public.budget_entries where plan_id = b.plan_id;
    insert into public.budget_entries (id, plan_id, description, category, amount)
    select (entry->>'id')::uuid, b.plan_id, entry->>'description', entry->>'category',
      (entry->>'amount')::numeric from jsonb_array_elements(b.budget) as entries(entry);
  end loop;

  update public.profiles set display_name = 'Demo User', slug = 'demouser', avatar_url = null
  where id = demo_uid;
  update public.demo_reset_state set last_reset_at = now() where id = true;
  return true;
end;
$$;

commit;
