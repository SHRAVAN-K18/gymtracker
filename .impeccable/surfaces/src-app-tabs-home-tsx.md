---
version: 1
slug: "src-app-tabs-home-tsx"
primary_target: "src/app/(tabs)/home.tsx"
related_targets: ["src/app","src/components"]
---

# Surface brief: StarLift app (all screens)

Scope: every app screen in src/app and shared components in src/components; replacement visual world (redesign).
Mode: operate. Audience and job: see PRODUCT.md (public lifters logging mid-workout).
Constraints: keep StarLift name and flexing-figure logo; no new native packages for the preview (ship path decided after the user sees it); keep every feature and behaviour from the UI review.
Quality bar: the user named the Nike app as the craft level.

## Direction contract

THESIS: A dark fitness app done to category-leader standard: black ground, grouped rounded cards, big confident type, one green that means "go / done / progress". Refuses the grey-boxes-with-white-buttons template the app had.

OWN-WORLD: Pure black ground; cards #1C1C1E at 20 radius, no borders; raised #2C2C2E for inputs and chips; text white, secondary #8E8E93; one green #30D158 for primary actions, active tab, trained days, PRs and selection; red only for destructive and errors. System Roboto, bold 32-34 large titles, 20 bold section heads, tabular numbers.

STORY: Opening the app shows today, this week at a glance and one big green Start workout. Logging stays one-handed with large targets. Progress and PRs read as rewards in green.

FIRST VIEWPORT: Home: date small grey, large bold greeting title; a This week card (session count, week streak, 7-day strip with trained days in green); full-width green Start workout button 56pt; Recent workouts as stacked cards with PR counts in green; standard 4-tab bar with green active tab.

FORM: The usual (category standard), chosen by the user on the decision page; seed: 1c233a7e62bca53c.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
