# GymTracker

A dark-themed, mobile-first workout tracker built with Expo Router + Supabase.

## What changed in this pass

- **Removed unused starter boilerplate**: `explore.tsx`, `app-tabs`, `animated-icon`, `web-badge`,
  `collapsible`, `external-link`, `hint-row`, and the unused `themed-text`/`themed-view`/`use-theme`
  hooks. Dropped their now-unused packages (`@expo/ui`, `expo-symbols`, `expo-glass-effect`,
  `expo-device`, `expo-image`, `expo-web-browser`) from `package.json`.
- **One consistent dark theme** — `userInterfaceStyle` is now forced to `"dark"` in `app.json`,
  and all screens pull colors from `src/constants/theme.ts` instead of hardcoded hex values
  scattered per-file.
- **New shared UI kit** (`src/components/ui.tsx`): `Button`, `TextField`, `Card`, `Screen`,
  `EmptyState`, `LoadingState` — used by every screen so there's one place to tweak styling.
- **Real auth guard**: `src/lib/auth-context.tsx` + `_layout.tsx` now redirect based on session
  state instead of letting anyone type `/home` in the URL bar.
- **Fixed a real data bug**: the old code created a new `workout_sessions` row every time you
  saved a single exercise, so one gym visit became several disconnected "workouts." Now
  `home.tsx` creates one session when you tap **Start Workout**, and every exercise you log
  during that visit is attached to the same session until you tap **Finish Workout**.
- **New History screen** (`src/app/history.tsx`) and a real **Dashboard** (`src/app/home.tsx`)
  with workout count, day streak, and a preview of your last session — pulled from Supabase via
  `src/hooks/use-workout-history.ts`.
- **`lib/supabase.ts` moved** into `src/lib/supabase.ts` so everything lives under `src/`.
- **`supabase/schema.sql`** — the full database schema, RLS policies, and a 120+ exercise seed
  library, ready to paste into the Supabase SQL editor.
- **`eas.json`** added and `app.json` given placeholder bundle identifiers, so the app is ready
  for an EAS build the moment you swap in your own identifiers.

## 1. Install & run locally

```bash
npm install
npx expo start
```

Press `i` / `a` / `w` to open iOS simulator, Android emulator, or web.

> The first time you run `npx expo start`, Expo Router regenerates its typed-route file, which
> clears a harmless `as Href` type-cast left in `home.tsx` for the `/history` route.

## 2. Set up Supabase

1. Create a project at [supabase.com](https://supabase.com) (or use your existing one — your
   `.env` already points at a project).
2. Open **SQL Editor → New query**, paste the contents of `supabase/schema.sql`, and run it.
   This creates `profiles`, `exercises`, `workout_sessions`, `workout_sets`, all Row Level
   Security policies, an auto-profile-creation trigger, and seeds 120+ exercises.
3. In **Authentication → Providers**, make sure **Email** is enabled. If you don't want users to
   confirm their email before logging in, turn off "Confirm email" under
   **Authentication → Settings**.
4. Copy your **Project URL** and **anon/publishable key** from **Project Settings → API** into
   `.env`:

   ```
   EXPO_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
   ```

   This key is the public/anon key — it's meant to be shipped in the app. Row Level Security
   (already set up by the schema) is what actually keeps each user's data private, not the
   secrecy of this key. Never put your Supabase **service_role** key in the app.

`.env` is already git-ignored, so it won't be committed.

## 3. Make it deployable (EAS Build)

```bash
npm install -g eas-cli
eas login
eas build:configure
```

Before your first real build, edit `app.json`:

- Replace `"com.yourcompany.gymtracker"` (both `ios.bundleIdentifier` and `android.package`)
  with your own reverse-DNS identifier.
- Add your own app icons/splash under `assets/images` if you want to replace the defaults.

Then build:

```bash
eas build --platform ios --profile preview
eas build --platform android --profile preview
```

Use the `production` profile (already defined in `eas.json`) when you're ready to submit to the
App Store / Play Store.

## Project structure

```
src/
  app/                 expo-router screens (file-based routing)
  components/ui.tsx    shared dark-theme UI primitives
  constants/theme.ts   colors, spacing, font sizes
  hooks/               data-fetching hooks
  lib/                 supabase client, auth context, shared types
supabase/schema.sql    database schema + RLS + seed data
```

## Roadmap

Per the product vision, the next incremental features (not yet built, by design) are: exercise
history/progress charts, personal-record detection, custom exercises, and workout
routines/programs. The schema and data hooks here are structured so those can be added without
reshaping the database.
