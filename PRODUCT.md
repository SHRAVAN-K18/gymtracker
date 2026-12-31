# Product

<!-- impeccable:product-schema 1 -->

## Platform

android

## Users
Public lifters on Android who train with weights in a gym. They open the app between sets, phone in one hand, often sweaty and short on attention, to log a set, check a rest timer, or see whether they beat last time.

## Product Purpose
StarLift is a workout tracker: log sets, reps and weight as you train, follow strength progress on per-exercise charts (estimated one-rep max, automatic personal records), reuse workout templates, and keep a body weight log. Success is a lifter who logs every session without friction and can see they are getting stronger.

## Positioning
A focused lifting log, not a general fitness app: one session per gym visit, a 120+ exercise library grouped by muscle, PR detection, and progress built on estimated 1RM.

## Operating Context
Used mid-workout in a gym: bright or dim light, quick glances, large touch targets matter. Reviewed later at home for history and progress charts.

## Capabilities and Constraints
- Expo SDK 57 React Native app, Expo Router, Supabase backend, Razorpay Premium subscriptions (monthly or yearly).
- Free accounts keep 3 templates; Premium is unlimited. Planned (not built): muscle map, volume per muscle group, CSV export, themes.
- JS updates ship over the air; native changes need a new APK. Whether the redesign may add native packages is undecided: the user will decide after seeing a preview.
- Dark-only app today.

## Brand Commitments
- Name: StarLift. Keep it.
- Logo: the flexing-figure line drawing (assets/images/logo.png, logo-mark.png). Keep it.
- Tagline in use: "Log your lifts. Watch your progress."

## Evidence on Hand
No testimonials, user counts, ratings or press. Do not invent any. Real content is the user's own workout data and the exercise library.

## Product Principles
- Logging a set must take seconds, one-handed, mid-workout.
- Progress is the reward: make PRs and strength gains feel earned and visible.
- Honest features only: never show planned features as available.
- Respect users' data and attention; no dark patterns around Premium.

## Accessibility & Inclusion
Large touch targets (at least 44pt), readable contrast on dark backgrounds, screen reader labels on controls.
