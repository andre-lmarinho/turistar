-- WARNING: This schema is for context only and is not meant to be run.
-- Table order and constraints may not be valid for execution.

CREATE TABLE public.budget_entries (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  plan_id uuid NOT NULL,
  description text NOT NULL,
  category text NOT NULL CHECK (category = ANY (ARRAY['transport'::text, 'lodging'::text, 'food'::text, 'activities'::text, 'shopping'::text, 'documents'::text])),
  amount numeric NOT NULL,
  day date,
  CONSTRAINT budget_entries_pkey PRIMARY KEY (id),
  CONSTRAINT budget_entries_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES public.plans(id)
);
CREATE TABLE public.plan_events (
  plan_id uuid NOT NULL,
  version bigint NOT NULL,
  payload jsonb NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  event_id uuid NOT NULL DEFAULT gen_random_uuid(),
  event_type text NOT NULL,
  actor_id uuid NOT NULL,
  CONSTRAINT plan_events_pkey PRIMARY KEY (plan_id, version),
  CONSTRAINT plan_events_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES public.plans(id)
);
CREATE TABLE public.plan_invite_links (
  plan_id uuid NOT NULL,
  token uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT plan_invite_links_pkey PRIMARY KEY (plan_id),
  CONSTRAINT plan_invite_links_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES public.plans(id),
  CONSTRAINT plan_invite_links_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.plan_members (
  plan_id uuid NOT NULL,
  user_id uuid NOT NULL,
  tier USER-DEFINED NOT NULL DEFAULT 'member'::plan_member_tier,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  created_by uuid,
  CONSTRAINT plan_members_pkey PRIMARY KEY (plan_id, user_id),
  CONSTRAINT plan_members_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES public.plans(id),
  CONSTRAINT plan_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id),
  CONSTRAINT plan_members_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.plan_snapshots (
  plan_id uuid NOT NULL,
  version bigint NOT NULL DEFAULT 0,
  state jsonb NOT NULL CHECK (COALESCE(jsonb_array_length(state -> 'days'::text), 0) > 0),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT plan_snapshots_pkey PRIMARY KEY (plan_id),
  CONSTRAINT plan_snapshots_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES public.plans(id)
);
CREATE TABLE public.plans (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  user_id uuid,
  title text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  public_slug text NOT NULL DEFAULT translate(encode(gen_random_bytes(9), 'base64'::text), '/+'::text, '_-'::text) UNIQUE,
  cover_image text,
  destination_name text NOT NULL,
  destination_country text,
  latitude double precision,
  longitude double precision,
  description text,
  currency text NOT NULL DEFAULT 'USD'::text CHECK (currency ~ '^[A-Z]{3}$'::text),
  CONSTRAINT plans_pkey PRIMARY KEY (id),
  CONSTRAINT plans_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id),
  CONSTRAINT plans_owner_is_member FOREIGN KEY (id, user_id) REFERENCES public.plan_members(plan_id, user_id)
);
CREATE TABLE public.profiles (
  id uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  slug text NOT NULL UNIQUE CHECK (length(slug) <= 28 AND slug ~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?$'::text),
  display_name text,
  avatar_url text CHECK (avatar_url ~ (('^'::text || id) || '/[0-9a-f-]{36}\.jpg$'::text) OR avatar_url ~ '^/demo-[a-z]+\.svg$'::text),
  CONSTRAINT profiles_pkey PRIMARY KEY (id),
  CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id)
);
CREATE TABLE public.demo_baseline (
  plan_id uuid NOT NULL,
  plan jsonb NOT NULL,
  snapshot jsonb NOT NULL,
  budget jsonb NOT NULL DEFAULT '[]'::jsonb,
  CONSTRAINT demo_baseline_pkey PRIMARY KEY (plan_id)
);
CREATE TABLE public.demo_reset_state (
  id boolean NOT NULL DEFAULT true CHECK (id),
  last_reset_at timestamp with time zone NOT NULL,
  CONSTRAINT demo_reset_state_pkey PRIMARY KEY (id)
);
