-- Hosted demos keep the baseline they were seeded with, so the seed fixes have to reach them here.
-- The next hourly reset copies the baseline into the live demo trips.
update public.demo_baseline
set plan = plan || jsonb_build_object('cover_image', 'https://commons.wikimedia.org/wiki/Special:FilePath/Boca%20da%20Barra%20em%20Boipeba.JPG?width=400')
where plan_id = '564b630b-4aad-439c-9dde-c28d538ab4ea' and plan->>'cover_image' is null;

-- The first day of Rome listed the 18:00 dinner before the 11:30 Vatican tour.
update public.demo_baseline b
set snapshot = jsonb_set(b.snapshot, '{state,days,0,activities}', (
  select jsonb_agg(
    case activity->>'id' when 'ro0-1' then activity || '{"position": "1280"}' else activity end
    order by activity->>'startTime'
  )
  from jsonb_array_elements(b.snapshot #> '{state,days,0,activities}') as activities(activity)
))
where b.plan_id = '555386c3-df5b-4032-a4bc-03fdfa952105'
  and b.snapshot #> '{state,days,0,activities}' @> '[{"id": "ro0-1", "position": "4096"}]';
