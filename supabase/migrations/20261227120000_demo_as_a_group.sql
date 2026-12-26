-- The demo shows a group: three companions share its trips, vote on ideas, and appear with a face.
-- demo_baseline holds the whole content, here and nowhere else. To change it, add a migration that updates
-- these rows. A database without the demo account keeps the rows and never uses them.
begin;

-- The faces of the demo are part of the app, not files that someone added.
alter table public.profiles
  drop constraint profiles_avatar_url_own_photo,
  add constraint profiles_avatar_url_own_photo
  check (avatar_url ~ ('^' || id || '/[0-9a-f-]{36}\.jpg$') or avatar_url ~ '^/demo-[a-z]+\.svg$');

comment on column public.profiles.avatar_url is
  'Path of the photo in the photos bucket, such as <user id>/<file id>.jpg, or of a file in the app, such as /demo-ana.svg. src/lib/storage turns it into an address.';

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
      destination_name, destination_country, latitude, longitude, currency
    ) values (
      b.plan_id, demo_uid, b.plan->>'title', b.plan->>'description', start_day, end_day,
      (b.plan->>'budget')::numeric, b.plan->>'public_slug', b.plan->>'cover_image',
      b.plan->>'destination_name', b.plan->>'destination_country',
      (b.plan->>'latitude')::double precision, (b.plan->>'longitude')::double precision,
      coalesce(b.plan->>'currency', 'USD')
    ) on conflict (id) do update set
      user_id = excluded.user_id,
      title = excluded.title, description = excluded.description, start_date = excluded.start_date, end_date = excluded.end_date,
      budget = excluded.budget, public_slug = excluded.public_slug, cover_image = excluded.cover_image,
      destination_name = excluded.destination_name, destination_country = excluded.destination_country,
      latitude = excluded.latitude, longitude = excluded.longitude, currency = excluded.currency;

    -- An open tab ignores a version older than its own, so a restored trip gets a newer one.
    insert into public.plan_snapshots as current (plan_id, version, state, updated_at)
    values (b.plan_id, (b.snapshot->>'version')::bigint, restored_state, now())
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

insert into public.demo_baseline (plan_id, plan, snapshot, budget) values
('555386c3-df5b-4032-a4bc-03fdfa952105', $json$
  {"title": "Rome with friends", "currency": "EUR", "budget": 4500, "public_slug": "xGAJQ3na6Zlh", "cover_image": "https://commons.wikimedia.org/wiki/Special:FilePath/Rome%20Skyline%20(8012016319).jpg?width=400", "destination_name": "Rome", "destination_country": "IT", "latitude": 41.8933203, "longitude": 12.4829321, "start_offset_days": -1, "members": ["36a3b688-e770-4656-8262-6592809b46a1", "36a3b688-e770-4656-8262-6592809b46b1", "36a3b688-e770-4656-8262-6592809b46c1"]}
$json$, $json$
  {"version": 1, "state": {"days": [
    {"id": "2026-01-02", "label": "Fri, 02 Jan", "position": "1024", "activities": [
      {"id": "ro-hotel", "position": "1024", "title": "Hotel Artemide", "address": "Via Nazionale, 22, 00184 Roma RM, Italy", "latitude": 41.9009, "longitude": 12.4933, "startTime": "15:00", "nights": 3, "checkOutTime": "11:00", "bookingCode": "HX42ZT", "budget": 1140, "description": "Two rooms. Breakfast is included, from 07:00 to 10:30."},
      {"id": "ro-flight-in", "position": "2048", "title": "London Gatwick → Rome Fiumicino", "transport": "flight", "address": "London Gatwick", "destination": "Rome Fiumicino", "startTime": "06:50", "duration": 3.5, "bookingCode": "K7PQ2M", "budget": 520, "description": "Bruno has the four boarding passes."},
      {"id": "ro-train-in", "position": "3072", "title": "Rome Fiumicino → Roma Termini", "transport": "train", "address": "Rome Fiumicino", "destination": "Roma Termini", "startTime": "11:23", "duration": 0.5, "budget": 56},
      {"id": "ro0-0", "position": "4096", "title": "Rome City Walking Tour", "address": "Piazza del Colosseo, 1, 00184 Roma RM, Italy", "latitude": 41.8902, "longitude": 12.4922, "startTime": "13:00", "duration": 3, "budget": 112, "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/Colosseum%20in%20Rome-April%202007-1-%20copie%202B.jpg?width=400"},
      {"id": "ro0-2", "position": "5120", "title": "Dinner at Trattoria da Enzo al 29", "address": "Via dei Vascellari, 29, 00153 Roma RM, Italy", "latitude": 41.8896, "longitude": 12.4744, "startTime": "19:30", "duration": 2, "budget": 132, "description": "Table for four, under Clara. They only hold it for 15 minutes.", "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/Antica%20Osteria%20Rugantino%20-%20Trastevere%20-%20Rome%20-%20Italy.jpg?width=400"}
    ]},
    {"id": "2026-01-03", "label": "Sat, 03 Jan", "position": "2048", "activities": [
      {"id": "ro1-0", "position": "1024", "title": "Explore the Roman Forum", "address": "Via della Salara Vecchia, 5/6, 00186 Roma RM, Italy", "latitude": 41.8925, "longitude": 12.4853, "startTime": "09:00", "duration": 2, "budget": 72, "description": "The ticket also covers the Palatine Hill.", "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/Foro%20Romano%20Musei%20Capitolini%20Roma.jpg?width=400"},
      {"id": "ro1-1", "position": "2048", "title": "Lunch at Ristorante Aroma", "address": "Via Labicana, 125, 00184 Roma RM, Italy", "latitude": 41.8911, "longitude": 12.4954, "startTime": "12:00", "duration": 1, "budget": 278, "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/Colloseum%20-%20panoramio%20(2).jpg?width=400"},
      {"id": "ro1-2", "position": "3072", "title": "Colosseum, Roman Forum & Palatine Hill Guided Tour", "address": "Piazza del Colosseo, 1, 00184 Roma RM, Italy", "latitude": 41.8902, "longitude": 12.4922, "startTime": "14:00", "duration": 3, "budget": 248, "description": "Meet the guide by the metro exit, 15 minutes early.", "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/Colosseum%20Interior%201%20(15005911295).jpg?width=400"},
      {"id": "ro1-3", "position": "4096", "title": "Dinner at Spaghetteria L'Archeologia", "address": "Via delle Coppelle, 16/17, 00186 Roma RM, Italy", "latitude": 41.9002, "longitude": 12.4769, "startTime": "19:30", "duration": 2, "budget": 134, "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/L'eau%20Vive%20restaurant%2C%20Rome.jpg?width=400"}
    ]},
    {"id": "2026-01-04", "label": "Sun, 04 Jan", "position": "3072", "activities": [
      {"id": "ro0-1", "position": "1024", "title": "Skip-the-Line Group Tour of the Vatican, Sistine Chapel & St. Peter's Basilica", "address": "Cortile della Pigna, 00120 Vatican City", "latitude": 41.9065, "longitude": 12.4533, "startTime": "09:00", "duration": 3, "budget": 276, "description": "Ana booked this one. Shoulders and knees have to be covered.", "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/Basilica%20di%20San%20Pietro%20in%20Vaticano%20September%202015-1a.jpg?width=400"},
      {"id": "ro2-2", "position": "2048", "title": "Lunch at Ristorante Tre Scalini", "address": "Piazza Navona, 28, 00186 Roma RM, Italy", "latitude": 41.8993, "longitude": 12.4733, "startTime": "13:00", "duration": 1, "budget": 98, "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/Restaurant%20Tre%20Scalini%20at%20Piazza%20Navona%20in%20Rome.jpg?width=400"},
      {"id": "ro2-5", "position": "3072", "title": "Dinner at Hostaria Romana", "address": "Via del Boschetto, 73, 00184 Roma RM, Italy", "latitude": 41.8972, "longitude": 12.4889, "startTime": "19:30", "duration": 2, "budget": 118, "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/Antica%20Trattoria%20Due%20Colonne%20-%20122%2C%20Via%20del%20Seminario%202005.jpg?width=400"}
    ]},
    {"id": "2026-01-05", "label": "Mon, 05 Jan", "position": "4096", "activities": [
      {"id": "ro3-1", "position": "1024", "title": "Explore the Spanish Steps", "address": "Piazza di Spagna, 00187 Roma RM, Italy", "latitude": 41.9058, "longitude": 12.4824, "startTime": "10:00", "duration": 1, "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/Piazza%20di%20Spagna%20(Rome)%200004.jpg?width=400"},
      {"id": "ro-train-out", "position": "2048", "title": "Roma Termini → Rome Fiumicino", "transport": "train", "address": "Roma Termini", "destination": "Rome Fiumicino", "startTime": "18:20", "duration": 0.5, "budget": 56},
      {"id": "ro-flight-out", "position": "3072", "title": "Rome Fiumicino → London Gatwick", "transport": "flight", "address": "Rome Fiumicino", "destination": "London Gatwick", "startTime": "21:10", "duration": 1.5, "bookingCode": "K7PQ2M", "budget": 480}
    ]}
  ], "ideas": [
    {"id": "ro2-3", "position": "1024", "title": "Visit the Trevi Fountain", "address": "Piazza di Trevi, 00187 Roma RM, Italy", "latitude": 41.9009, "longitude": 12.4833, "duration": 1, "description": "Better early or after dinner, says Bruno.", "votes": {"36a3b688-e770-4656-8262-6592809b46ad": true, "36a3b688-e770-4656-8262-6592809b46a1": true, "36a3b688-e770-4656-8262-6592809b46b1": true, "36a3b688-e770-4656-8262-6592809b46c1": true}, "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/Trevi%20Fountain%20-%20Roma.jpg?width=400"},
    {"id": "ro-gelato", "position": "2048", "title": "Gelato at Giolitti", "address": "Via degli Uffici del Vicario, 40, 00186 Roma RM, Italy", "latitude": 41.9011, "longitude": 12.4773, "duration": 0.5, "budget": 20, "votes": {"36a3b688-e770-4656-8262-6592809b46a1": true, "36a3b688-e770-4656-8262-6592809b46b1": true, "36a3b688-e770-4656-8262-6592809b46c1": true}, "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/GiolittiCafeRoma.jpg?width=400"},
    {"id": "ro2-0", "position": "3072", "title": "Visit the Pantheon", "address": "Piazza della Rotonda, 00186 Roma RM, Italy", "latitude": 41.8986, "longitude": 12.4769, "duration": 1.5, "budget": 20, "votes": {"36a3b688-e770-4656-8262-6592809b46a1": true, "36a3b688-e770-4656-8262-6592809b46c1": true}, "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/Pantheon_(Rome)_-_Right_side_and_front.jpg?width=400"},
    {"id": "ro3-0", "position": "4096", "title": "Visit Villa Borghese Gardens", "address": "Piazzale Napoleone I, 00197 Roma RM, Italy", "latitude": 41.9142, "longitude": 12.486, "duration": 1.5, "votes": {"36a3b688-e770-4656-8262-6592809b46b1": true, "36a3b688-e770-4656-8262-6592809b46c1": true}, "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/Fontana%20dei%20Cavalli%20Marini-Villa%20Borghese-Rome.jpg?width=400"},
    {"id": "ro3-3", "position": "5120", "title": "Tour of the Borghese Gallery", "address": "Piazzale Scipione Borghese, 5, 00197 Roma RM, Italy", "latitude": 41.9145, "longitude": 12.4922, "duration": 2, "budget": 60, "votes": {"36a3b688-e770-4656-8262-6592809b46c1": true}, "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/Roma%2C%20galleria%20borghese%2C%20sala%20di%20apollo%20e%20dafne%2C%2003.jpg?width=400"},
    {"id": "ro-appia", "position": "6144", "title": "Bike ride on the Appian Way", "address": "Via Appia Antica, 00179 Roma RM, Italy", "latitude": 41.8574, "longitude": 12.5133, "duration": 4, "budget": 80, "votes": {"36a3b688-e770-4656-8262-6592809b46b1": true}, "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/Appian%20Way.jpg?width=400"}
  ]}}
$json$, $json$[
  {"id": "5dd0f781-5752-5901-93f2-0ebefd0d6031", "description": "Coffee and breakfasts", "category": "food", "amount": 88},
  {"id": "c02016fe-2d4e-51f1-9420-730d526b1fd2", "description": "Metro and bus tickets", "category": "transport", "amount": 44},
  {"id": "d1754136-d2ec-599b-90a3-c8edcf2db24e", "description": "Travel insurance", "category": "documents", "amount": 96},
  {"id": "841e2cac-ad58-5ec8-ba8c-ff8de7de5f3b", "description": "Olive oil and gifts", "category": "shopping", "amount": 65, "day": "2026-01-03"}
]$json$),
('564b630b-4aad-439c-9dde-c28d538ab4ea', $json$
  {"title": "A weekend in Boipeba", "currency": "BRL", "budget": 5000, "public_slug": "QMXjVVskVsFb", "cover_image": "https://commons.wikimedia.org/wiki/Special:FilePath/Boca%20da%20Barra%20em%20Boipeba.JPG?width=400", "destination_name": "Boipeba", "destination_country": "BR", "latitude": -13.5824298, "longitude": -38.9294512, "start_offset_days": 30, "members": ["36a3b688-e770-4656-8262-6592809b46a1", "36a3b688-e770-4656-8262-6592809b46b1"]}
$json$, $json$
  {"version": 1, "state": {"days": [
    {"id": "2026-01-02", "label": "Fri, 02 Jan", "position": "1024", "activities": [
      {"id": "bo-inn", "position": "1024", "title": "O Ceu de Boipeba", "address": "O Ceu de Boipeba, Velha Boipeba, Cairu - BA, Brazil", "latitude": -13.59, "longitude": -38.91, "startTime": "14:00", "nights": 2, "checkOutTime": "12:00", "budget": 1260},
      {"id": "bo-boat-in", "position": "2048", "title": "Salvador → Boipeba", "transport": "boat", "address": "Salvador", "destination": "Boipeba", "startTime": "08:30", "duration": 3.5, "bookingCode": "BP3091", "budget": 495},
      {"id": "bo0-1", "position": "3072", "title": "Explore Velha Boipeba village and Church of the Holy Spirit", "address": "Praca Santo Antonio, Velha Boipeba, Cairu - BA", "latitude": -13.62333, "longitude": -38.90639, "startTime": "15:00", "duration": 1.5, "budget": 30, "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/Igreja%20do%20Divino%20Esp%C3%ADrito%20Santo.JPG?width=400"},
      {"id": "bo0-3", "position": "4096", "title": "Sunset at O Ceu de Boipeba viewpoint with drinks", "address": "O Ceu de Boipeba viewpoint, Velha Boipeba, Cairu - BA", "latitude": -13.59, "longitude": -38.91, "startTime": "17:00", "duration": 1.5, "budget": 90, "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/Boipeba%20(109018563).jpeg?width=400"}
    ]},
    {"id": "2026-01-03", "label": "Sat, 03 Jan", "position": "2048", "activities": [
      {"id": "bo1-0", "position": "1024", "title": "Island tour by speedboat", "address": "Boca da Barra pier, Boipeba", "latitude": -13.58108, "longitude": -38.925214, "startTime": "09:00", "duration": 6, "budget": 540, "description": "Bring water, sunscreen, and cash for lunch on the way.", "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/Ilha%20de%20Boipeba-23%20(51017591387).jpg?width=400"},
      {"id": "bo2-2", "position": "2048", "title": "Dinner at Jorge do Som Restaurant", "address": "Jorge do Som Restaurant, Vila Square, Boipeba", "latitude": -13.598, "longitude": -38.913, "startTime": "19:00", "duration": 2, "budget": 210, "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/Fim%20de%20tarde%20na%20Ilha%20de%20Boipeba.jpg?width=400"}
    ]},
    {"id": "2026-01-04", "label": "Sun, 04 Jan", "position": "3072", "activities": [
      {"id": "bo-boat-out", "position": "1024", "title": "Boipeba → Salvador", "transport": "boat", "address": "Boipeba", "destination": "Salvador", "startTime": "15:00", "duration": 3.5, "bookingCode": "BP3092", "budget": 495}
    ]}
  ], "ideas": [
    {"id": "bo1-2", "position": "1024", "title": "Happy hour at Portal das Ostras", "address": "Portal das Ostras, Rio do Inferno, Boipeba", "latitude": -13.57, "longitude": -38.91, "duration": 1.5, "budget": 120, "votes": {"36a3b688-e770-4656-8262-6592809b46ad": true, "36a3b688-e770-4656-8262-6592809b46a1": true, "36a3b688-e770-4656-8262-6592809b46b1": true}, "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/Plate%20of%20oysters%20with%20lemon.jpg?width=400"},
    {"id": "bo0-2", "position": "2048", "title": "Canoe ride through the mangroves", "address": "Mangroves of Rio do Inferno, Boipeba", "latitude": -13.6, "longitude": -38.91, "duration": 2.5, "budget": 240, "votes": {"36a3b688-e770-4656-8262-6592809b46ad": true, "36a3b688-e770-4656-8262-6592809b46a1": true}, "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/Mata%20Atl%C3%A2ntica%20e%20seus%20Manguezais.jpg?width=400"},
    {"id": "bo1-1", "position": "3072", "title": "Lunch at Guido's Restaurant (Cueira Beach)", "address": "Guido's Restaurant, Cueira Beach, Boipeba", "latitude": -13.6, "longitude": -38.9, "duration": 1.5, "budget": 180, "votes": {"36a3b688-e770-4656-8262-6592809b46b1": true}, "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/Mariscada%20de%20Garapu%C3%A1%2C%20ilha%20de%20Valen%C3%A7a%20-%20Bahia.jpg?width=400"},
    {"id": "bo2-0", "position": "4096", "title": "Tinhare Island excursion (Garapua, Morro de Sao Paulo & Cairu)", "address": "Departure from Boca da Barra pier, Boipeba", "latitude": -13.58108, "longitude": -38.925214, "duration": 8, "budget": 600, "votes": {"36a3b688-e770-4656-8262-6592809b46a1": true}, "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/Barco%20em%20Morro%20de%20S%C3%A3o%20Paulo.jpg?width=400"}
  ]}}
$json$, $json$[
  {"id": "4857a805-dc0d-5cde-9ffa-c986b6ccfe1d", "description": "Food and drinks", "category": "food", "amount": 450},
  {"id": "437795d8-72d1-5830-a715-620539c18835", "description": "Tractor and porter", "category": "transport", "amount": 60}
]$json$),
('5e0f1c52-7d0b-4c0e-9a52-0c7d8f3b6a10', $json$
  {"title": "Lisbon with Clara", "currency": "EUR", "budget": 1200, "public_slug": "Lz8KfV2mQw4T", "cover_image": "https://commons.wikimedia.org/wiki/Special:FilePath/Lisbon%20(36831596786)%20(cropped).jpg?width=400", "destination_name": "Lisbon", "destination_country": "PT", "latitude": 38.7077507, "longitude": -9.1365919, "start_offset_days": -96, "members": ["36a3b688-e770-4656-8262-6592809b46c1"]}
$json$, $json$
  {"version": 1, "state": {"days": [
    {"id": "2026-01-02", "label": "Fri, 02 Jan", "position": "1024", "activities": [
      {"id": "li-hotel", "position": "1024", "title": "Hotel Mundial", "address": "Praça Martim Moniz, 2, 1100-341 Lisboa, Portugal", "latitude": 38.7151, "longitude": -9.1358, "startTime": "14:00", "nights": 2, "checkOutTime": "12:00", "bookingCode": "LX5518", "budget": 310},
      {"id": "li-train-in", "position": "2048", "title": "Porto → Lisbon", "transport": "train", "address": "Porto", "destination": "Lisbon", "startTime": "09:30", "duration": 3, "bookingCode": "CP7741", "budget": 64},
      {"id": "li-castle", "position": "3072", "title": "São Jorge Castle", "address": "Rua de Santa Cruz do Castelo, 1100-129 Lisboa, Portugal", "latitude": 38.7139, "longitude": -9.1336, "startTime": "15:30", "duration": 2, "budget": 30, "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/Castelo%20Sao%20Jorge%20Lisboa%201.JPG?width=400"},
      {"id": "li-alfama", "position": "4096", "title": "Dinner in Alfama", "address": "Alfama, 1100 Lisboa, Portugal", "latitude": 38.7122, "longitude": -9.13, "startTime": "20:00", "duration": 2, "budget": 72, "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/Lisbon%20alfalma.jpg?width=400"}
    ]},
    {"id": "2026-01-03", "label": "Sat, 03 Jan", "position": "2048", "activities": [
      {"id": "li-jeronimos", "position": "1024", "title": "Jerónimos Monastery", "address": "Praça do Império, 1400-206 Lisboa, Portugal", "latitude": 38.6978, "longitude": -9.2061, "startTime": "10:00", "duration": 1.5, "budget": 36, "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/1502%20legte%20K%C3%B6nig%20Manuel%20I.%20den%20Grundstein%20f%C3%BCr%20das%20Hieronymus%20Kloster%20in%20Lissabon.%2006.jpg?width=400"},
      {"id": "li-pasteis", "position": "2048", "title": "Pastéis de Belém", "address": "Rua de Belém, 84-92, 1300-085 Lisboa, Portugal", "latitude": 38.6975, "longitude": -9.2032, "startTime": "11:45", "duration": 0.5, "budget": 12, "description": "The line moves fast. Clara had four.", "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/Pasteis%20de%20Belem.jpg?width=400"},
      {"id": "li-tower", "position": "3072", "title": "Belém Tower", "address": "Avenida Brasília, 1400-038 Lisboa, Portugal", "latitude": 38.6917, "longitude": -9.2161, "startTime": "12:30", "duration": 1, "budget": 16, "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/Torre%20Bel%C3%A9m%20April%202009-4a.jpg?width=400"},
      {"id": "li-market", "position": "4096", "title": "Dinner at Time Out Market", "address": "Avenida 24 de Julho, 49, 1200-479 Lisboa, Portugal", "latitude": 38.7069, "longitude": -9.1456, "startTime": "19:30", "duration": 2, "budget": 54, "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/Drinks%20at%20Mercado%20da%20Ribeira%20(Lissabon%202016)%20(26003375942).jpg?width=400"}
    ]},
    {"id": "2026-01-04", "label": "Sun, 04 Jan", "position": "3072", "activities": [
      {"id": "li-train-sintra", "position": "1024", "title": "Rossio → Sintra", "transport": "train", "address": "Rossio", "destination": "Sintra", "startTime": "09:10", "duration": 0.75, "budget": 10},
      {"id": "li-pena", "position": "2048", "title": "Pena Palace", "address": "Estrada da Pena, 2710-609 Sintra, Portugal", "latitude": 38.7878, "longitude": -9.3906, "startTime": "10:30", "duration": 3, "budget": 40, "imageUrl": "https://commons.wikimedia.org/wiki/Special:FilePath/Sintra%20-%20Palacio%20da%20Pena%20(20332995770).jpg?width=400"},
      {"id": "li-train-out", "position": "3072", "title": "Lisbon → Porto", "transport": "train", "address": "Lisbon", "destination": "Porto", "startTime": "18:30", "duration": 3, "bookingCode": "CP7742", "budget": 64}
    ]}
  ], "ideas": []}}
$json$, $json$[
  {"id": "02ab6a0b-f122-533e-b360-28adf36b0225", "description": "Trams and metro", "category": "transport", "amount": 26},
  {"id": "bb804231-d055-5edf-acdb-c247211b5946", "description": "Tiles for the kitchen", "category": "shopping", "amount": 48, "day": "2026-01-03"}
]$json$)
on conflict (plan_id) do update set plan = excluded.plan, snapshot = excluded.snapshot, budget = excluded.budget;

-- The next visit brings the new trips.
update public.demo_reset_state set last_reset_at = 'epoch'::timestamptz where id = true;

commit;
