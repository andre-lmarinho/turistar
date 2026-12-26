begin;

-- One link for each plan. A plan has no row until an admin asks for the link, and turning it off deletes the row.
create table public.plan_invite_links (
  plan_id uuid primary key references public.plans(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamp with time zone not null default now()
);
create index plan_invite_links_created_by_idx on public.plan_invite_links (created_by);

alter table public.plan_invite_links enable row level security;

create policy "Admins manage the invite link"
  on public.plan_invite_links
  for all
  to authenticated
  using ((select public.is_plan_admin(plan_id)))
  with check ((select public.is_plan_admin(plan_id)));

-- Clients name only the plan, so nobody can choose a token.
revoke all on table public.plan_invite_links from public, anon, authenticated;
grant select, delete, insert (plan_id) on table public.plan_invite_links to authenticated;
grant all on table public.plan_invite_links to service_role;

-- What a visitor sees before joining. The token is the credential, so this runs without an account.
-- It names each field it returns: costs, notes, and any field added later stay inside the trip.
create function public.get_plan_invite(_token uuid)
returns table (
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
language sql
stable
security definer
set search_path = ''
as $$
  select
    case
      when p.user_id = (select auth.uid()) or exists (
        select 1
        from public.plan_members pm
        where pm.plan_id = p.id and pm.user_id = (select auth.uid())
      ) then p.id
    end,
    p.title,
    p.destination_name,
    p.start_date,
    p.end_date,
    p.latitude,
    p.longitude,
    p.cover_image,
    inviter.display_name,
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', day.value -> 'id',
            'label', day.value -> 'label',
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
        from jsonb_array_elements(s.state -> 'days') with ordinality as day
      ),
      '[]'::jsonb
    )
  from public.plan_invite_links link
  join public.plans p on p.id = link.plan_id
  left join public.plan_snapshots s on s.plan_id = p.id
  left join public.profiles inviter on inviter.id = link.created_by
  where link.token = _token;
$$;

revoke all on function public.get_plan_invite(uuid) from public;
grant execute on function public.get_plan_invite(uuid) to anon, authenticated, service_role;

-- Joins the caller and returns the plan, or null when the link no longer works.
create function public.accept_plan_invite(_token uuid)
returns uuid
language plpgsql
security definer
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
  select p.id, v_user, 'member', v_link.created_by
  from public.plans p
  where p.id = v_link.plan_id and p.user_id is distinct from v_user
  on conflict on constraint plan_members_pkey do nothing;

  return v_link.plan_id;
end;
$$;

revoke all on function public.accept_plan_invite(uuid) from public, anon;
grant execute on function public.accept_plan_invite(uuid) to authenticated, service_role;

-- Same as before, but it also turns the link off, because the removed person may still have it.
-- The link goes first: accept_plan_invite locks it before it touches the members.
create or replace function public.remove_plan_member(
  _plan_id uuid,
  _user_id uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_auth_uid uuid;
  v_target_tier public.plan_member_tier;
  v_admin_count integer;
  v_plan_owner uuid;
begin
  v_auth_uid := (select auth.uid());

  if v_auth_uid is null then
    raise exception 'remove_plan_member: not authenticated for plan_id=%', _plan_id;
  end if;

  if not public.is_plan_admin(_plan_id) then
    raise exception 'remove_plan_member: not authorized for plan_id=% user_id=%', _plan_id, v_auth_uid;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(_plan_id::text, 0));

  select p.user_id into v_plan_owner
  from public.plans p
  where p.id = _plan_id;

  if v_plan_owner is not null and v_plan_owner = _user_id then
    raise exception 'remove_plan_member: owner cannot be removed for plan_id=% user_id=%', _plan_id, _user_id;
  end if;

  select pm.tier into v_target_tier
  from public.plan_members pm
  where pm.plan_id = _plan_id
    and pm.user_id = _user_id;

  if v_target_tier is null then
    raise exception 'remove_plan_member: member not found for plan_id=% user_id=%', _plan_id, _user_id;
  end if;

  if v_target_tier = 'admin' then
    select public.plan_admin_count(_plan_id) into v_admin_count;

    if v_admin_count <= 1 then
      raise exception 'remove_plan_member: plan must have at least one admin for plan_id=%', _plan_id;
    end if;
  end if;

  delete from public.plan_invite_links
  where plan_id = _plan_id;

  delete from public.plan_members
  where plan_id = _plan_id
    and user_id = _user_id;
end;
$$;

commit;
