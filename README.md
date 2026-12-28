# GymTracker

A dark-themed workout tracker for Android, built with **React Native (Expo)** and **Supabase**.
You log your sets as you train, follow your progress on charts, and reuse workout templates.
A Premium subscription runs on **Razorpay**.

<p align="center">
  <img src="assets/images/logo.png" alt="GymTracker logo" width="120" />
</p>

## Features

- **Workout logging**: start a session, add exercises from a library of 120+ grouped by muscle,
  and log sets, reps and weight. Each gym visit is saved as one session.
- **Progress charts**: a graph for each exercise of estimated one-rep max, with personal
  records detected automatically.
- **Templates**: save a routine once and start it with one tap. Free accounts keep 3; Premium
  has no limit.
- **Rest timer** between sets, plus a **body weight log** with its own trend chart.
- **History**: past sessions you can review and edit.
- **Accounts**: email sign-up and login, password reset by deep link, and a profile photo upload.
- **Premium subscriptions**: monthly or yearly plans through Razorpay, with legal pages built in.
- **In-app updates**: JS changes ship over the air; native releases show an "Update now" card
  that downloads and installs the new APK.

## Tech stack

| Layer | Technology |
|---|---|
| App | React Native 0.86, Expo SDK 57, Expo Router (file-based routing), TypeScript |
| Animation | React Native Reanimated, Gesture Handler |
| Backend | Supabase: Postgres, Auth, Storage, Edge Functions (Deno) |
| Payments | Razorpay Subscriptions + signed webhooks |
| Builds and updates | EAS Build, expo-updates, a custom release script |

## How it works

### Security
- Every table has **Row Level Security** turned on, so each user can only read and write their
  own data. The publishable key in the app is meant to be public; the RLS policies are what
  protect the data.
- Secret keys (Supabase service role, Razorpay) exist only on the server, inside Edge
  Functions, and never ship in the app.
- Database functions have a pinned `search_path`, and the signup trigger can't be called
  directly.

### Payments
1. The app calls the `create-subscription` Edge Function, which creates a Razorpay subscription
   on the server.
2. The user pays through Razorpay checkout.
3. Razorpay sends events to `razorpay-webhook`. The function checks the
   **HMAC-SHA256 signature** and then updates the `subscriptions` table.
4. The app reads the user's Premium status from that table. Free-tier limits, such as the
   3-template cap, are enforced in the database, not only in the UI.

### Shipping updates
A custom script (`scripts/update-app.js`) handles two kinds of release:

| Command | Use it for | What users see |
|---|---|---|
| `app update "msg"` | JS/TS-only changes | The change downloads over the air, then a "Restart now" prompt |
| `app release "msg"` | Native changes | An "Update now" card; the new APK installs with one tap |

`app update` **refuses to publish when it detects native changes** (it compares a native
fingerprint), so an over-the-air update can't crash an older APK.

## Project structure

```
src/
  app/                  screens (Expo Router)
    (tabs)/             Home, History, Progress, Premium, Profile
  components/           UI kit, charts, rest timer, tab bar, update gate
  hooks/                data hooks (workouts, templates, body weight, profile)
  lib/                  Supabase client, auth and premium contexts, progress maths
  constants/theme.ts    colours, spacing, font sizes
  content/legal.ts      Terms, Privacy and Refund policy text
supabase/
  schema.sql            tables, RLS policies, triggers, exercise seed data
  functions/            Edge Functions: create/cancel subscription, Razorpay webhook
scripts/                release, OTA update and legal-export scripts
```

## Running locally

```bash
npm install
npx expo start
```

You'll need a Supabase project:

1. Run `supabase/schema.sql` in the Supabase SQL editor.
2. Create a `.env` file:

   ```
   EXPO_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
   ```

`.env` is git-ignored.

## Roadmap

- Custom exercises
- Multi-week workout programs
- iOS release

## License

Copyright © Shravan Krishna. All rights reserved. The code is public so people can read it, but it
isn't open source. See [LICENSE](LICENSE).
