alter table public.plans add column if not exists description text;
grant select (description) on public.plans to authenticated;

-- Patch only the fields being edited. The existing plans policies enforce membership.
grant update (cover_image, description, destination_name, destination_country, latitude, longitude)
  on public.plans to authenticated;
