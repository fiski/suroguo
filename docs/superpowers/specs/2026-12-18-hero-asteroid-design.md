# Home Hero: The Long Asteroid — Design

Date: 2026-12-18 · Branch: `redesign/front` · Plan step 3 of `docs/superpowers/plans/2026-12-18-asteroid-hero.md`
Builds on `docs/superpowers/specs/2026-12-17-suroguo-redesign-design.md` (its constraints still hold unless changed here).

## Intent

The home hero should make a visitor land and think *"I really want to sign up for this and be part of this journey."* Today it doesn't. The owner finds the current asteroid "pretty boring": it floats at the side, small and evenly lit, and the hero is crowded with instrument readouts. The new hero makes **one huge, long asteroid the main eye-catcher**, epic and quiet, with fewer details. The rest of the page carries the data.

Visual references: anduril.com's cinematic hero (study only; don't copy its code, font or branding; saved at `assets-src/anduril-reference.html`) and the approved mood still `assets-src/hero-mockups/A_portrait-page.jpg`.

## Goals

- The long asteroid dominates the hero. It lies across the whole width on a rising diagonal (lower left → upper right) and runs off the top-right corner.
- Most of the rock is in shadow. Sunlight from slightly behind catches its spine, so it reads as a silhouette with a lit edge (see the mock).
- The hero, header included, is about **80% of the viewport height**, so "01 / Targets" peeks in below as a sign there's more.
- Fewer details: the headline block is small and sits bottom left in the dark space under the rock.
- A typewriter line under the headline types, holds and clears, cycling through a few short lines.

## Non-goals

- New survey-grid models. The survey grid keeps `public/models/asteroid.glb`; picking variety from the converted library is later work.
- The mining-procedure showcase (plan step 4).
- A ship or window frame (mock C). Rejected for now.
- Pre-rendered video. Rejected (see Approaches).

## Anti-goals (fail even if it technically works)

- The headline or the sign-up button is ever hidden, delayed or hard to read. **"Voyage 2030" and "Join the journey" are visible as soon as the HTML renders, with or without JS.**
- Neon, glow, scanlines, glitch effects, pulsing/blinking elements. Lines are 1px.
- A heavy page: no video, and the hero model stays ≲ 400 KB by default (see The model for the one allowed exception).
- The hero turns into a HUD again: no readouts in the hero.

## Constraints (carried over)

- Works with JS off, at 375px width with no horizontal scroll, and under `prefers-reduced-motion` (no motion; one still, fully lit frame).
- three.js loads on `/` only. The render loop pauses when the hero is off-screen or the tab is hidden.
- WebGL missing, model failure or WebGL context loss → the still image shows, with no console errors.
- The front never links into `/portal/archive`; no fiction disclosure.
- Browser tests: `source .superpowers/env.sh && npm run build && npm run test:e2e`. Note: `npm run check` (astro check) currently crashes on every `.astro` file, including on the last commit, because of a tooling problem in `@astrojs/language-server`. It is not part of this work; type-check `.ts` with `npx tsc --noEmit` meanwhile.
- The TurboSquid licence for the pack (source of A2) must be checked before launch. This doesn't block development.

## Approaches considered

1. **Live 3D, building on the current hero — chosen.** Stretch model A2 in Blender, export it as the hero model, and rework camera, lighting and motion in the existing `src/scripts/hero-asteroid.ts`. Keeps cursor-reactive light, stays small, and reuses the existing fallbacks and tests. The cost is softer surface detail from 1024² textures; if that shows, the hero model alone may get 2048² textures (~+600 KB).
2. **Pre-rendered video loop** from the full 8K source with a poster frame. Sharpest and most Anduril-like, but 2–5 MB, no cursor light, and a baked sweep that replays every loop. Rejected: it works against the rock feeling alive and against phone users.
3. Mixing them (video rock, live light) isn't feasible.

Camera options considered: **A portrait of the target (chosen)**, B arrival (too abstract, reads as a landscape not an asteroid; needs video), C from the ship (window frame steals space from the rock; needs a ship design). Mocks of all three are in `assets-src/hero-mockups/`.

## Design

### The model

- Source: pack model A2, already converted to `~/Developer/Blender/out/asteroid_library/a2.glb` (24k tris, 1024² WebP colour and normal maps, Draco), currently shipped as `public/models/hero-asteroid.glb`.
- New export *(builder's call on details)*: in Blender, align A2's principal axes (longest → X), **stretch the long axis ×1.75** (≈2:1 → ≈3.5:1), apply the scale, centre it, export with the existing pipeline (`~/Developer/Blender/scripts/asteroid_library/01_convert.py` + `02_glb_textures.py`), and replace `public/models/hero-asteroid.glb`. Baking the stretch into the asset (rather than scaling in three.js) keeps axes and bounds predictable. Save the stretch step as a script next to the others.
- Keep the file ≲ 400 KB. *(My call:)* if the stretched rock looks soft live (the stretch also stretches the texture 1.75× along the rock), the builder may raise detail up to **~1 MB total**, in this order: normal map to 2048² first (it carries the crater detail), colour map only if still needed. Show before/after screenshots in the hand-off. Nothing above ~1 MB.

### Picture and framing

- Reproduce mock A in three.js: rock rolled about its long axis so a craggy face shows, tilted onto a rising diagonal of roughly 17–25°, large enough that its upper-right end runs off the frame and its lower-left end ends inside the frame above the headline. The canvas fills the whole hero box.
- The rock passes **behind the header** at top right, as in the mock. The header stays as it is (wordmark, nav, hairline) but must be transparent over the hero on `/` and remain readable. *(Builder: check the header's background and stacking; it is `position: relative; z-index: 2` today.)*
- **Lighting:** one hard warm key sun from the upper left and slightly behind the rock, so most of the visible face is in shadow and the terminator runs along the rock's length; a weak cold rim from behind right; near-zero ambient. Tune against the mock, not by numbers. The texture keeps its own albedo (no grey tint, already the case for textured models), slightly darkened if needed.
- **Phone (≤ 48rem):** the same rock, steeper and larger relative to the box so it crosses the box diagonally and runs off both sides; the text block sits below it. No horizontal scroll at 375px.
- Stars: the existing `Starfield` component stays behind everything.

### Motion

All motion stops under reduced motion and pauses when the hero is off-screen or the tab is hidden (existing behaviour).

- **Sunrise on load:** when the 3D scene comes up, the rock starts almost dark and the key light sweeps along its length into the final lit pose over about 3 s with Anduril's expo-out easing `cubic-bezier(0.19, 1, 0.22, 1)`. It plays once per page load.
- **After the sunrise:** the light drifts very slowly on its own, and the cursor nudges it a little (smaller than today's ±25°, so the terminator stays dramatic). A very slow roll about the long axis, barely noticeable.
- **Scroll:** the rock eases away as the hero scrolls out (existing `setScroll`; keep or retune).
- **Still image and the sunrise** *(my call)*: with JS on, the hero starts with the still hidden, so the sunrise plays over darkness instead of a lit still being replaced by a dark canvas. If the 3D scene isn't live within about 2.5 s, or fails, the still fades in (same idea as the existing motion failsafe in `Base.astro`). With JS off, the still shows immediately.
- **3D arriving after the still has faded in** *(my call; common on phones)*: cross-fade from the still to the canvas already in the **final lit pose**, with no sunrise. The sunrise only plays when the canvas is live before the still has appeared. A lit still is never replaced by a dark canvas. Test both paths (fast: sunrise from dark; slow, e.g. a delayed model route: still first, then lit canvas, never dark).
- **Reduced motion:** render the final lit frame once, no sunrise, no drift, no typing.
- The still `public/images/asteroid-hero.webp` is regenerated from the final lit frame with `scripts/render-hero-still.mjs` (it captures the reduced-motion frame; update its hide list for the new hero markup).

### Text block (bottom left)

```
SUROGUO MINING CORPORATION          ← small mono label (exists)
Voyage 2030                         ← h1, permanent
Recruiting starts now.▏             ← typewriter line, cycles
[ Join the journey ]                ← the only button, /apply
```

- Removed from the hero: the "Our missions" ghost button and the sub line "Forty-eight places. One asteroid. The first permanent human presence beyond the Moon." Their content returns through the typewriter lines.
- **Typewriter line**, cycling in this order: `Recruiting starts now.` → `Forty-eight places.` → `One asteroid.` → `Leaving September 2030.` → back to the start.
  - The HTML ships with `Recruiting starts now.` as visible text, so JS-off, first paint and reduced motion show it as a normal line.
  - With JS, the first line stays as it is for a few seconds, then is deleted letter by letter, the next line types in, holds about 3 s, and so on. Typing ≈ 40–60 ms per letter, deleting faster. *(Builder tunes the timings.)*
  - A thin 1px caret shows only while typing or deleting; no blinking caret at rest.
  - Screen readers get one static sentence with all four lines (visually hidden); the cycling element is `aria-hidden`. Nothing is announced repeatedly.
  - The button sits on its own row **under** the typewriter line, as in the diagram *(my call; the mock's side-by-side placement was incidental)*. The line's box keeps a fixed height, so cycling never shifts the button.
  - Cycling pauses when the hero is off-screen or the tab is hidden, and doesn't run under reduced motion.

### Where the readouts go *(my call, owner can override)*

The hero's two readout blocks leave the hero:

- **Target data** (Designation `Survey target 09 · Candidate`, Length `5.1 km`, Status `Surveyed`, RA `14h 29m 43s`, Dec `−62° 40′ 46″`) → the Survey section (`src/components/SurveyGrid.astro`), in its intro next to the "Survey target 09 · surface model" subtitle. It is the data-heavy section about that target.
- **T-minus countdown** (`#hud-countdown`, ticking every second, `DEPARTED` after departure) → the closing "03 / Join" section by the orbit diagram, which is about the voyage. Keep the id and behaviour.
- Both keep the existing `HudReadout` component and its type-in animation.

### Fix: readout text doubles when copied

Copying the readouts today gives every value twice ("CandidateSurvey target 09 · Candidate"). Cause: anime.js `splitText` (in `src/scripts/motion.ts`) keeps a visually hidden copy of the text for screen readers next to the animated letters. Fix: once a `[data-type]` element has finished typing in, revert the split (`split.revert()`), so the element holds its plain text once. Update the test in `tests/e2e/motion.spec.ts` ("typed labels keep their final text…") to assert the element's text equals the value exactly once after typing.

## Tests to add or change

- **Hero height:** at 1440×900, the hero including header is about 80% of the viewport, and the "01 / Targets" section header is inside the viewport. Same check at 375×800 *(builder: if phone layout makes this impossible, at least the hero must not exceed the viewport)*.
- **No readouts in the hero:** `.hero` contains no `dl.hud`; the target readouts are in the Survey section; `#hud-countdown` (existing countdown test) still matches `/T-\d+D \d{2}:\d{2}:\d{2}/`, now in the closing section.
- **Typewriter:** with JS, the line's text changes to `Forty-eight places.` within a reasonable time; under reduced motion it stays `Recruiting starts now.`; with JS off it is `Recruiting starts now.`; the screen-reader sentence contains all four lines.
- **Headline and button:** visible before 3D loads (existing test) and with JS off (existing test). The "Our missions" link is gone from the hero.
- **Fallbacks:** existing tests for model failure, WebGL context loss and reduced motion still pass, adjusted for the still being hidden until 3D is live or the 2.5 s timeout.
- **Copy fix:** the `[data-type]` text appears once after typing.
- Existing suites (unit, e2e, JS-off, phone no-scroll) all pass.

## Left to the builder

- Exact camera, rotation, light angles and intensities, matched by eye against `A_portrait-page.jpg` at 1440×900 and checked at 375×800, with screenshots.
- Sunrise and typing timings within the ranges above.
- How the header becomes transparent over the hero.
- Whether 2048² textures are needed for the hero after seeing it live.
- README and plan updates.
