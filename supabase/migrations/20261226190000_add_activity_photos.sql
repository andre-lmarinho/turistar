-- Everyone on a trip can add a photo to its activities. The files are at trips/<plan id>/<file id>.jpg.
begin;

create policy "Members see the photos of the trip"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = 'trips'
    and public.is_plan_member(((storage.foldername(name))[2])::uuid)
  );

-- Visitors share the demo account, so a photo there would show to strangers.
create policy "Members add photos to the trip"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = 'trips'
    and public.is_plan_member(((storage.foldername(name))[2])::uuid)
    and (select auth.jwt() ->> 'email') is distinct from 'demo@turistar.me'
  );

create policy "Members delete the photos of the trip"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = 'trips'
    and public.is_plan_member(((storage.foldername(name))[2])::uuid)
  );

-- An invite also shows the photos that people added.
create or replace function public.get_plan_invite(_token uuid)
 RETURNS TABLE(joined_plan_id uuid, title text, destination_name text, start_date date, end_date date, latitude double precision, longitude double precision, cover_image text, inviter_name text, days jsonb)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
        from jsonb_array_elements(s.state -> 'days') with ordinality as day
      ),
      '[]'::jsonb
    )
  from public.plan_invite_links link
  join public.plans p on p.id = link.plan_id
  left join public.plan_snapshots s on s.plan_id = p.id
  left join public.profiles inviter on inviter.id = link.created_by
  where link.token = _token;
$function$;

commit;
