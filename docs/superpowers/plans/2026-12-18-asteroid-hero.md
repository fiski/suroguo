# Asteroid Models and New Hero Plan

> Made in conversation on 2026-12-18. Memory notes: `asteroid-models-purpose`, `design-inspo-anduril-dept-of-time`. Stop for the user's approval between each step.

**Goal:** Turn the new asteroid pack into a web model library, then redesign the hero (Anduril-style cinematic) and brainstorm a mining-procedure showcase (Department of Time-style info documents).

**Context:** Uncommitted work on `redesign/front` (`HeroAsteroid`, `SurveyGrid`, `OrbitDiagram`, `Starfield`, `asteroid-model.ts`) comes from an earlier session than this plan. Step 3 may rework it.

**Open point:** the asteroid pack came from TurboSquid. Confirm its licence allows web use before any model ships.

---

### Step 1: Housekeeping

- [x] Move the raw assets into a gitignored `assets-src/`: `ASTEROID_1_`–`ASTEROID_4_`, `Asteroid_1.blend`, `Rocky_Asteroid_2.blend`, `Rocky_Asteroid_5.*`, `Textures_Rocky_Asteroid_5.rar`, `astroid.blend`, `gratis space file/`, the saved Anduril HTML.
- [x] Delete all `*:Zone.Identifier` files.
- [x] Show the user the move list before doing it.

### Step 2: Convert the models

- [x] Use Windows Blender 5.2, run headless from WSL, to export each asteroid as a Draco-compressed GLB of about 500 KB or less, with textures shrunk to web size. 14 candidates exported to the scratchpad; only picks get copied into `public/models/`. Notes: the glTF exporter embeds the original texture even after `image.scale()` + `pack()`, so textures are resized afterwards by a PIL step that rewrites the GLB (1024², WebP q80). Roughness maps dropped (the site sets its own roughness). Heavy pack meshes decimated to 24k tris.
- [x] Make a contact sheet of renders so the user can pick favourites → `assets-src/contact-sheet.png`.
- [x] Flag the most elongated model as the hero candidate: A2 (pack #2), about 2:1. Nothing in the pack is cigar-shaped, so the hero model will need stretching.
- [x] User picked A2 as the hero "for now" → `public/models/hero-asteroid.glb` (319 KB). The hero loads it via `loadAsteroid(HERO_MODEL)`; the survey grid keeps `asteroid.glb`. The hero tint only applies to untextured models. Hero still regenerated.
- [x] Conversion scripts saved to `~/Developer/Blender/scripts/asteroid_library/`; all 14 candidates and the contact sheet to `~/Developer/Blender/out/asteroid_library/`.
- [ ] Later: pick survey-grid variety (suggested A1, A3, A4 + a few procedural P rocks); shrink any pick over 500 KB.
- Hero notes for step 3: A2 is ~2:1, not cigar-shaped (stretch to ~3.5:1?); with its own texture it reads lighter and bluer than the old model; a few bright specks on the shadow side.

### Step 3: Brainstorm the new hero

**Done 2026-12-18.** Camera A (portrait of the target) chosen; typewriter option 1. Design: `docs/superpowers/specs/2026-12-18-hero-asteroid-design.md`. Built by `docs/superpowers/plans/2026-12-18-hero-long-asteroid.md`.

- **Concept:** a long asteroid lying diagonally across a dark starfield, with a cold light catching one edge. The user's Figma frame is only a mood reference; design it fresh.
- **Model:** the most elongated model from the pack, or one stretched in Blender.
- **Layout and motion:** Anduril-style inset frame, slow drift plus a light sweep along the edge, reveals over about 1 s with `cubic-bezier(0.19,1,0.22,1)`. Study the saved Anduril page for timing and layout only; don't copy its code, font or branding.
- **Text:** a typewriter headline that types out, holds, then clears.
- **Format:** recommend either a pre-rendered loop with a still poster frame (closest to Anduril, lighter on phones) or real-time 3D (fits better with the survey grid).

### Step 4: Brainstorm the mining-procedure showcase

- Department of Time-style dot-matrix info documents: warm grey or black backgrounds, Helvetica-style titles with a thin rule, dot grids where filled and dim dots count something (ore extracted, delta-v spent, progress through stages).
- Add Anduril-style cinematic moments. It should fit the existing archive-record technical-document look.
- [x] Done as `/operations` ("Opening Bennu"): spec `docs/superpowers/specs/2026-12-18-operations-page-design.md`, plan `docs/superpowers/plans/2026-12-18-operations-page.md`. NASA Bennu model, five stage documents with dot counts and role links, pinned live scene, cinematic lines, home teaser and nav link.
