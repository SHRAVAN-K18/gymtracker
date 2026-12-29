-- =====================================================================
-- GYMTRACKER — SUPABASE SCHEMA
-- Run this once in your Supabase project's SQL Editor (SQL Editor > New query).
-- Safe to re-run: uses IF NOT EXISTS / OR REPLACE where possible.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. PROFILES  (one row per auth user)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Profiles are viewable by owner" on public.profiles;
create policy "Profiles are viewable by owner"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Profiles are editable by owner" on public.profiles;
create policy "Profiles are editable by owner"
  on public.profiles for update
  using (auth.uid() = id);

-- Auto-create a profile row whenever a new auth user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ---------------------------------------------------------------------
-- 2. EXERCISES  (shared library + user-created custom exercises)
-- ---------------------------------------------------------------------
create table if not exists public.exercises (
  id bigint generated always as identity primary key,
  name text not null unique,
  muscle_group text not null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.exercises enable row level security;

drop policy if exists "Exercises are readable by authenticated users" on public.exercises;
create policy "Exercises are readable by authenticated users"
  on public.exercises for select
  to authenticated
  using (true);

drop policy if exists "Users can create their own custom exercises" on public.exercises;
create policy "Users can create their own custom exercises"
  on public.exercises for insert
  to authenticated
  with check (created_by = auth.uid());

-- ---------------------------------------------------------------------
-- 3. WORKOUT SESSIONS  (one per workout, holds many exercises/sets)
-- ---------------------------------------------------------------------
create table if not exists public.workout_sessions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  workout_date date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists workout_sessions_user_date_idx
  on public.workout_sessions (user_id, workout_date desc);

alter table public.workout_sessions enable row level security;

drop policy if exists "Users manage their own workout sessions" on public.workout_sessions;
create policy "Users manage their own workout sessions"
  on public.workout_sessions for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- 4. WORKOUT SETS  (weight/reps per exercise within a session)
-- ---------------------------------------------------------------------
create table if not exists public.workout_sets (
  id bigint generated always as identity primary key,
  session_id bigint not null references public.workout_sessions (id) on delete cascade,
  exercise_id bigint not null references public.exercises (id) on delete restrict,
  set_number int not null,
  weight numeric(6, 2) not null check (weight >= 0),
  reps int not null check (reps >= 0),
  created_at timestamptz not null default now()
);

create index if not exists workout_sets_session_idx on public.workout_sets (session_id);
create index if not exists workout_sets_exercise_idx on public.workout_sets (exercise_id);

alter table public.workout_sets enable row level security;

-- A user may only touch sets that belong to one of their own sessions.
drop policy if exists "Users manage sets in their own sessions" on public.workout_sets;
create policy "Users manage sets in their own sessions"
  on public.workout_sets for all
  to authenticated
  using (
    exists (
      select 1 from public.workout_sessions s
      where s.id = workout_sets.session_id and s.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.workout_sessions s
      where s.id = workout_sets.session_id and s.user_id = auth.uid()
    )
  );

-- =====================================================================
-- 5. SEED EXERCISE LIBRARY (110+ exercises across all major muscle groups)
-- =====================================================================
insert into public.exercises (name, muscle_group) values
  -- Chest
  ('Barbell Bench Press', 'Chest'), ('Incline Barbell Bench Press', 'Chest'),
  ('Decline Barbell Bench Press', 'Chest'), ('Dumbbell Bench Press', 'Chest'),
  ('Incline Dumbbell Press', 'Chest'), ('Decline Dumbbell Press', 'Chest'),
  ('Dumbbell Fly', 'Chest'), ('Incline Dumbbell Fly', 'Chest'),
  ('Cable Fly', 'Chest'), ('Low-to-High Cable Fly', 'Chest'),
  ('Pec Deck Machine', 'Chest'), ('Chest Press Machine', 'Chest'),
  ('Push-Up', 'Chest'), ('Incline Push-Up', 'Chest'), ('Dips (Chest Focus)', 'Chest'),
  -- Back
  ('Deadlift', 'Back'), ('Barbell Row', 'Back'), ('Pendlay Row', 'Back'),
  ('T-Bar Row', 'Back'), ('Seated Cable Row', 'Back'), ('Single-Arm Dumbbell Row', 'Back'),
  ('Lat Pulldown', 'Back'), ('Wide-Grip Lat Pulldown', 'Back'), ('Close-Grip Lat Pulldown', 'Back'),
  ('Pull-Up', 'Back'), ('Chin-Up', 'Back'), ('Assisted Pull-Up', 'Back'),
  ('Straight-Arm Pulldown', 'Back'), ('Face Pull', 'Back'), ('Hyperextension', 'Back'),
  ('Rack Pull', 'Back'), ('Machine Row', 'Back'),
  -- Shoulders
  ('Overhead Barbell Press', 'Shoulders'), ('Seated Dumbbell Shoulder Press', 'Shoulders'),
  ('Arnold Press', 'Shoulders'), ('Lateral Raise', 'Shoulders'), ('Cable Lateral Raise', 'Shoulders'),
  ('Front Raise', 'Shoulders'), ('Rear Delt Fly', 'Shoulders'), ('Cable Rear Delt Fly', 'Shoulders'),
  ('Upright Row', 'Shoulders'), ('Shrug', 'Shoulders'), ('Machine Shoulder Press', 'Shoulders'),
  ('Push Press', 'Shoulders'),
  -- Biceps
  ('Barbell Curl', 'Biceps'), ('EZ-Bar Curl', 'Biceps'), ('Dumbbell Curl', 'Biceps'),
  ('Hammer Curl', 'Biceps'), ('Incline Dumbbell Curl', 'Biceps'), ('Preacher Curl', 'Biceps'),
  ('Concentration Curl', 'Biceps'), ('Cable Curl', 'Biceps'), ('Rope Hammer Curl', 'Biceps'),
  ('Spider Curl', 'Biceps'), ('21s Bicep Curl', 'Biceps'),
  -- Triceps
  ('Tricep Pushdown', 'Triceps'), ('Rope Pushdown', 'Triceps'), ('Overhead Tricep Extension', 'Triceps'),
  ('Skull Crusher', 'Triceps'), ('Close-Grip Bench Press', 'Triceps'), ('Dips (Triceps Focus)', 'Triceps'),
  ('Tricep Kickback', 'Triceps'), ('Single-Arm Overhead Extension', 'Triceps'),
  ('Diamond Push-Up', 'Triceps'), ('Cable Overhead Extension', 'Triceps'),
  -- Legs
  ('Back Squat', 'Legs'), ('Front Squat', 'Legs'), ('Leg Press', 'Legs'),
  ('Bulgarian Split Squat', 'Legs'), ('Walking Lunge', 'Legs'), ('Reverse Lunge', 'Legs'),
  ('Leg Extension', 'Legs'), ('Lying Leg Curl', 'Legs'), ('Seated Leg Curl', 'Legs'),
  ('Romanian Deadlift', 'Legs'), ('Stiff-Leg Deadlift', 'Legs'), ('Goblet Squat', 'Legs'),
  ('Hack Squat', 'Legs'), ('Step-Up', 'Legs'), ('Sissy Squat', 'Legs'), ('Smith Machine Squat', 'Legs'),
  -- Glutes
  ('Hip Thrust', 'Glutes'), ('Barbell Glute Bridge', 'Glutes'), ('Cable Kickback', 'Glutes'),
  ('Sumo Deadlift', 'Glutes'), ('Cable Pull-Through', 'Glutes'), ('Glute Machine', 'Glutes'),
  ('Single-Leg Hip Thrust', 'Glutes'), ('Curtsy Lunge', 'Glutes'),
  -- Abs / Core
  ('Crunch', 'Abs'), ('Cable Crunch', 'Abs'), ('Hanging Leg Raise', 'Abs'),
  ('Hanging Knee Raise', 'Abs'), ('Plank', 'Abs'), ('Side Plank', 'Abs'),
  ('Russian Twist', 'Abs'), ('Ab Wheel Rollout', 'Abs'), ('Sit-Up', 'Abs'),
  ('Bicycle Crunch', 'Abs'), ('Mountain Climber', 'Abs'), ('Flutter Kick', 'Abs'),
  ('Machine Crunch', 'Abs'), ('Toes to Bar', 'Abs'),
  -- Calves
  ('Standing Calf Raise', 'Calves'), ('Seated Calf Raise', 'Calves'),
  ('Leg Press Calf Raise', 'Calves'), ('Single-Leg Calf Raise', 'Calves'),
  ('Donkey Calf Raise', 'Calves'),
  -- Forearms
  ('Wrist Curl', 'Forearms'), ('Reverse Wrist Curl', 'Forearms'),
  ('Farmer''s Carry', 'Forearms'), ('Reverse Curl', 'Forearms'),
  ('Plate Pinch Hold', 'Forearms'), ('Dead Hang', 'Forearms'),
  -- Full Body / Olympic
  ('Clean and Jerk', 'Full Body'), ('Snatch', 'Full Body'), ('Kettlebell Swing', 'Full Body'),
  ('Thruster', 'Full Body'), ('Burpee', 'Full Body'), ('Battle Ropes', 'Full Body'),
  ('Turkish Get-Up', 'Full Body'), ('Clean', 'Full Body'), ('Man Maker', 'Full Body')
on conflict (name) do nothing;

-- ---------------------------------------------------------------------------
-- App updates
-- One row describing the NEWEST APK. Written by `app release` (scripts/update-app.js)
-- with the secret key; read by every installed app (src/components/apk-update-gate.tsx).
-- ---------------------------------------------------------------------------
create table if not exists public.app_config (
  id integer primary key,
  latest_version text not null,   -- newest APK version; older apps show "New update out"
  min_version text not null,      -- apps older than this can't dismiss the prompt
  apk_url text not null,          -- fixed link, the file behind it is replaced each release
  message text
);
alter table public.app_config enable row level security;
drop policy if exists "Anyone can read app config" on public.app_config;
create policy "Anyone can read app config" on public.app_config for select using (true);
grant select on public.app_config to anon, authenticated;
grant select, insert, update on public.app_config to service_role;  -- used by `app release`

-- Public bucket holding releases/gymtracker.apk (always the latest) plus archive/ copies.
insert into storage.buckets (id, name, public, allowed_mime_types)
values ('releases', 'releases', true, array['application/vnd.android.package-archive'])
on conflict (id) do update set public = true, allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------------
-- Profile details + avatars
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists height_cm numeric;
alter table public.profiles add column if not exists weight_kg numeric;
alter table public.profiles add column if not exists goal text;

drop policy if exists "Profiles are insertable by owner" on public.profiles;
create policy "Profiles are insertable by owner"
  on public.profiles for insert
  with check (auth.uid() = id);

insert into storage.buckets (id, name, public, allowed_mime_types, file_size_limit)
values ('avatars', 'avatars', true, array['image/jpeg', 'image/png', 'image/webp'], 5242880)
on conflict (id) do nothing;

-- Each user may only touch files in their own folder: avatars/<user id>/...
-- SELECT is needed too: the app uploads with upsert, which reads the existing file.
drop policy if exists "Users read own avatar" on storage.objects;
create policy "Users read own avatar" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Users upload own avatar" on storage.objects;
create policy "Users upload own avatar" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Users update own avatar" on storage.objects;
create policy "Users update own avatar" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Users delete own avatar" on storage.objects;
create policy "Users delete own avatar" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------------------
-- Body weight log (one entry per user per day)
-- ---------------------------------------------------------------------------
create table if not exists public.body_weights (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date date not null default current_date,
  weight_kg numeric(5, 2) not null check (weight_kg between 20 and 400),
  created_at timestamptz not null default now(),
  unique (user_id, log_date)
);
alter table public.body_weights enable row level security;
drop policy if exists "Users manage their own body weights" on public.body_weights;
create policy "Users manage their own body weights"
  on public.body_weights for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.body_weights to authenticated;

-- ---------------------------------------------------------------------------
-- Workout templates (a named, ordered list of exercises)
-- ---------------------------------------------------------------------------
create table if not exists public.workout_templates (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now()
);
create index if not exists workout_templates_user_idx on public.workout_templates (user_id);
alter table public.workout_templates enable row level security;
drop policy if exists "Users manage their own templates" on public.workout_templates;
create policy "Users manage their own templates"
  on public.workout_templates for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.workout_templates to authenticated;

create table if not exists public.workout_template_exercises (
  id bigint generated always as identity primary key,
  template_id bigint not null references public.workout_templates (id) on delete cascade,
  exercise_id bigint not null references public.exercises (id) on delete cascade,
  position int not null default 0,
  unique (template_id, exercise_id)
);
create index if not exists workout_template_exercises_exercise_idx
  on public.workout_template_exercises (exercise_id);
alter table public.workout_template_exercises enable row level security;
drop policy if exists "Users manage exercises in their own templates" on public.workout_template_exercises;
create policy "Users manage exercises in their own templates"
  on public.workout_template_exercises for all to authenticated
  using (exists (
    select 1 from public.workout_templates t
    where t.id = workout_template_exercises.template_id and t.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.workout_templates t
    where t.id = workout_template_exercises.template_id and t.user_id = (select auth.uid())
  ));
grant select, insert, update, delete on public.workout_template_exercises to authenticated;

-- ---------------------------------------------------------------------------
-- Security advisor fixes
-- ---------------------------------------------------------------------------
-- Pin search_path on the progress functions (they fully qualify every table).
alter function public.best_e1rm(bigint) set search_path = '';
alter function public.exercise_progress(bigint) set search_path = '';
alter function public.personal_records() set search_path = '';
alter function public.progress_overview() set search_path = '';
alter function public.session_prs(bigint) set search_path = '';

-- handle_new_user only runs as the signup trigger; block calling it via /rest/v1/rpc.
-- Triggers don't check EXECUTE when they fire, so signups keep working.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Premium subscriptions (Razorpay)
-- ---------------------------------------------------------------------------
-- One row per user. Users can READ their own row but never write it: only the
-- Edge Functions (service role) change it, after Razorpay confirms a payment
-- via a signature-checked webhook. So nobody can give themselves premium.
create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plan text check (plan in ('monthly', 'yearly')),
  status text not null default 'created',
  razorpay_subscription_id text unique,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  -- Razorpay's timestamp of the last event applied, to ignore out-of-order deliveries.
  last_event_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.subscriptions enable row level security;
drop policy if exists "Users read their own subscription" on public.subscriptions;
create policy "Users read their own subscription"
  on public.subscriptions for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.subscriptions from anon, authenticated;
grant select on public.subscriptions to authenticated;
-- Edge Functions write it with the service role.
grant select, insert, update, delete on public.subscriptions to service_role;

-- Webhook deliveries already handled, so a retried event is applied only once.
create table if not exists public.razorpay_events (
  event_id text primary key,
  received_at timestamptz not null default now()
);
alter table public.razorpay_events enable row level security;
revoke all on public.razorpay_events from anon, authenticated;
grant select, insert on public.razorpay_events to service_role;

-- Premium = a paid period that hasn't ended yet. A cancelled subscription
-- keeps premium until the end of the period that was paid for.
create or replace function public.is_premium()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = (select auth.uid())
      and s.current_period_end > now()
  );
$$;
revoke execute on function public.is_premium() from public, anon;
grant execute on function public.is_premium() to authenticated;

-- Free accounts can keep up to 3 workout templates; premium is unlimited.
-- Checked in the database so it can't be bypassed from a modified app.
create or replace function public.can_add_template()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_premium()
    or (select count(*) from public.workout_templates t where t.user_id = (select auth.uid())) < 3;
$$;
revoke execute on function public.can_add_template() from public, anon;
grant execute on function public.can_add_template() to authenticated;

drop policy if exists "Users manage their own templates" on public.workout_templates;
drop policy if exists "Users read their own templates" on public.workout_templates;
drop policy if exists "Users add templates within their plan" on public.workout_templates;
drop policy if exists "Users update their own templates" on public.workout_templates;
drop policy if exists "Users delete their own templates" on public.workout_templates;
create policy "Users read their own templates"
  on public.workout_templates for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Users add templates within their plan"
  on public.workout_templates for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_add_template());
create policy "Users update their own templates"
  on public.workout_templates for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Users delete their own templates"
  on public.workout_templates for delete to authenticated
  using (user_id = (select auth.uid()));
