---
version: 1
slug: "src-app-tabs-home-tsx"
primary_target: "src/app/(tabs)/home.tsx"
related_targets: ["src/app","src/components"]
---

# Surface brief: StarLift app (all screens)

Scope: every app screen in src/app and shared components in src/components; replacement visual world and layout (redesign).
Mode: operate. Audience and job: see PRODUCT.md (public lifters logging mid-workout).
Constraints: keep StarLift name and flexing-figure logo; no new native packages; keep the data, screens and behaviours the app already has.
Quality bar: the user named the Nike app as the craft level.

## Direction contract

THESIS: One thing fills the screen at a time. Refuses the dashboard of small cards that workout apps ship.

OWN-WORLD: Pure black and pure white sheets that swap places; grey only for quiet text and inputs. Familjen Grotesk in bold, sentence case, with numbers at giant scale. Gold only marks a personal record, red only errors and deletes.

STORY: The lifter opens the app, sees one workout and the top lift to beat, and presses Start. Logging shows one set at a time. Finishing flips the screen to white.

FIRST VIEWPORT: Home: workout name large at top, last top lift in giant numerals, the week as seven bars, one full-width white Start workout button; the next workout is a white sheet peeking above the four-tab bar. Swipe up snaps to it.

FORM: Challenger "One at a time" (vertical feed surface), chosen by the user, who then asked for a black theme and picked black and white; seed:5efa6041e54be5f3.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
