-- People choose their own profile photo. The profile keeps only the path of the file, never an address,
-- so the photos can move to another service without a change to this data.
begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 524288, array['image/jpeg']);

-- A public bucket serves a file to anyone who has its path. These policies cover everything else.
create policy "People see their own photos"
  on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Visitors share the demo account, so a photo there would show to strangers.
create policy "People add photos to their own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select auth.jwt() ->> 'email') is distinct from 'demo@turistar.me'
  );

create policy "People delete their own photos"
  on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Signup copied an address that the new user sent. Nothing ever showed it, and it could point anywhere.
create or replace function public.provision_user_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  username text := lower(btrim(new.raw_user_meta_data ->> 'username'));
begin
  if jsonb_typeof(new.raw_user_meta_data -> 'username') is distinct from 'string'
    or length(username) not between 1 and 28
    or username !~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?$' then
    raise exception 'provision_user_profile: invalid username for userId=%', new.id
      using errcode = '22023';
  end if;

  -- The unique constraint rejects a taken username; never rename it implicitly.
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

update public.profiles set avatar_url = null where avatar_url is not null;

alter table public.profiles
  add constraint profiles_avatar_url_own_photo
  check (avatar_url ~ ('^' || id || '/[0-9a-f-]{36}\.jpg$'));

comment on column public.profiles.avatar_url is
  'Path of the photo in the photos bucket, such as <user id>/<file id>.jpg. src/lib/storage turns it into an address.';

commit;
