begin;

-- The member functions call this as its owner. Clients could use it to probe plans they cannot see.
revoke execute on function public.plan_admin_count(uuid) from public, anon, authenticated;

-- No released app calls these. The dashboard and the itinerary snapshot replaced them.
drop function public.get_user_planners();
drop function public.update_plan_dates(uuid, date, date);

-- Users can write their slug through the Data API, so the username rule of signup has to hold here too.
-- NOT VALID skips the existing rows, so an old username cannot block this migration.
alter table public.profiles
  add constraint profiles_slug_format
  check (length(slug) <= 28 and slug ~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?$') not valid;

commit;
