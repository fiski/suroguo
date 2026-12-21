# Suroguo

The public website of Suroguo Mining Corporation, plus the staff archive hidden behind it.

- **Front door:** `/` splits the screen into two ways in, Corporate and Staff login (`src/pages/index.astro`). A white label plate on the dividing line reads out the door being pointed at; it reacts through CSS `:has()`, so it works without JavaScript. Clicking Staff turns the screen into the CRT: the line wipes the corporate half away, a monitor's bezel closes in and the picture folds into the dot of light the portal powers on from (skipped under reduced motion or with the CRT switched off). Clicking Corporate runs the other way: the line wipes the staff half away, the star sky opens out and everything else lets go, and `/corporate` comes in over that same sky (skipped under reduced motion). The breathing stars keep the wall clock, so the sky carries over mid-breath.
- **Corporate:** `/corporate` (the home page with the hero asteroid), `/missions`, `/vision`, `/careers`, `/apply`, `/credits`. The header logo leads to `/corporate`.
- **Staff portal:** `/portal` (login) → `/portal/archive` (the lore)

Design and decisions: `docs/superpowers/specs/2026-12-17-suroguo-site-design.md`.

## The fiction's clock

The site's present is **2027**. The voyage being recruited for is **Voyage 2030**, departing **1 September 2030** (the hero's T-minus counts down to it live). Mission and archive history runs up to early 2027, the in-world present. "Suroguo Deep Resource Corporation" exists only in the lore, as a subsidiary of Suroguo Mining Corporation.

## Develop

`npm run dev` · `npm run build` · `npm test` · `npm run test:e2e` (needs a build and `npx playwright install chromium`). Keep the `@emnapi` overrides in `package.json`: `npm run check` breaks without them.

## Page heroes

Vision, Careers, Missions and Sign-up open with `src/components/PageHero.astro`: a very large title, a foot row with a bracketed tag, the opening statement and an arrow to the page's first section, filling the first screen under the header. An optional `aside` slot puts a Hairline figure beside the title. Role links go to `/apply?role=<id>#sign-up`, so they land on the form, not the hero.

## The home hero asteroid

The hero of `/corporate` is one long, mostly shadowed asteroid on a falling diagonal (upper left to lower right, its underside edge lit), about 80% of the screen tall with the header floating over it (`overlayHeader` on `Base`). It renders `public/models/hero-asteroid.glb` live in 3D with three.js (`src/scripts/hero-asteroid.ts`) on a transparent canvas over the starfield (`src/components/Starfield.astro`). Framing, lights and the sunrise live in that script; tall (phone) boxes get a steeper, larger framing.

**Surface.** `HERO_STYLE` in `src/scripts/hero-asteroid.ts` picks how the rock is drawn. `'points'` (the default) draws it as a lit point cloud like the survey grid's rock (`src/scripts/hero-cloud.ts`): up to 200k dots scattered over the mesh, about 3.6 CSS px apart at the current size, with the mesh itself as a depth-only occluder so the far side stays hidden. `'surface'` draws the solid mesh. Both get the same Bennu/Ryugu-style rubble from `src/scripts/regolith.ts` (boulders at four sizes, dark fines in the gaps, craggy micro-relief, speckled grit, all from object-space position, so it stays on the rock as it rolls). In the point cloud it sets each dot's brightness; on the surface it shades every pixel, with the model's own iron-meteorite colour map dropped. Rubble finer than a few dots or pixels fades out. Two fallbacks keep it cheap: if frames stay under ~30 fps the hero canvas steps its pixel ratio down (as far as 0.5), and if WebGL runs on the CPU (SwiftShader, llvmpipe; this includes headless test browsers) the animated rock is `lite` (fewer dots, the two large boulder layers only). A reduced-motion frame, and so the stills, always gets full detail.

**Sunrise and stills.** With JavaScript, the still waits hidden (`#hero-asteroid[data-still="wait"]`). If the canvas goes live first, the light sweeps round the rock from behind over about 3 s (expo-out, advancing only while the loop runs). If it isn't live within 2.5 s, or 3D fails (no WebGL, model error, lost GPU context), `data-still="shown"` and the still appears; a canvas that arrives later starts already lit. Without JavaScript the still shows at once. Under reduced motion one lit frame renders and nothing moves.

The stills are the scene's own lit frame, one per framing: `public/images/asteroid-hero.webp` (desktop) and `public/images/asteroid-hero-phone.webp` (≤ 48rem, via `<picture>`). After changing the model, surface, lighting or framing, regenerate them against a running preview (`npm run build && npm run preview -- --port 4322`):

```bash
node scripts/render-hero-still.mjs   # → asteroid-hero.webp, asteroid-hero-phone.webp, survey-grid.webp
```

**Typewriter line.** Under "Voyage 2030" one line cycles: `Recruiting starts now.` → `Forty-eight places.` → `One asteroid.` → `Leaving September 2030.` (`src/lib/typewriter.ts`, driven by `src/scripts/typewriter.ts`). The first line is in the HTML; screen readers get all four once; it pauses off-screen and doesn't run under reduced motion.

**Readouts** that used to sit in the hero corners now live further down: the target data in the Survey section (`.survey-hud`), the T-minus countdown under the orbit diagram (`.countdown-hud`, `#hud-countdown`).

**The model.** `hero-asteroid.glb` is ESO's 3D model of 1I/ʻOumuamua (ESO/M. Kornmesser, CC BY 4.0, credited on `/credits`; raw files in the gitignored `assets-src/oumuamua/`). The 786k-triangle original is aligned onto its principal axes (long → X), scaled to 2 units long (it is ≈ 5.85:1), reduced to 24k triangles, and its surface detail is baked into a normal map; the colour is ESO's iron-meteorite texture. Scripts in `~/Developer/Blender/scripts/oumuamua/`:

```bash
cd ~/Developer/Blender/scripts/oumuamua
R=<blender-agent-skills>/skills/blender-core/scripts/run_in_blender.py
python3 $R 01_prepare.py                                              # → out/oumuamua/matched.blend (high + low)
cd ../../out/oumuamua && python3 $R --blend matched.blend --tool bake_maps -- --low oumu_low --high oumu_high --maps normal --res 2048 --samples 16 --margin-px 16 --out //maps
cd ../../scripts/oumuamua && python3 $R --blend ../../out/oumuamua/matched.blend 02_export.py
python3 -I ../asteroid_library/02_glb_textures.py 1024 ../../out/oumuamua/oumuamua.glb
cp ../../out/oumuamua/oumuamua.glb ~/Developer/Suroguo/public/models/hero-asteroid.glb
```

**Floating.** While live, the rock drifts and wobbles slightly and rolls slowly about its long axis (`src/lib/float.ts`, ≈ 1.4°/s); every offset is zero at the start, so the still and the canvas line up.

The earlier pack-based candidates (TurboSquid; A2 was the hero before) and their conversion scripts are in `~/Developer/Blender/scripts/asteroid_library/` and `~/Developer/Blender/out/asteroid_library/`.

The survey grid still uses `public/models/asteroid.glb`, which comes from the Blender project in `~/Developer/Blender` (`asteroid_09.blend`, scene `Asteroid_09`):

```bash
B="/mnt/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"
W='\\wsl.localhost\Ubuntu\home\maximilian\Developer\Blender'
cd /mnt/c
"$B" -b "$W\\asteroid_09.blend" -S Asteroid_09 --python "$W\\scripts\\asteroid_09\\10_web_export.py"     # → public/models/asteroid.glb
```

### ASCII asteroid (parked)

The ASCII version (`src/components/AsciiAsteroid.astro`, `src/scripts/ascii-asteroid.ts`, `src/lib/ascii.ts`, still frame `src/assets/asteroid-ascii.txt`) is no longer on the home page. It's kept for mission-detail views. To regenerate its still frame:

```bash
cd /mnt/c
"$B" -b "$W\\asteroid_09.blend" -S Asteroid_09 --python "$W\\scripts\\asteroid_09\\11_ascii_fallback.py"  # → export/ascii_frame.png
cd ~/Developer/Blender/scripts && python3 asteroid_09/11b_ascii_map.py ../export/ascii_frame.png                  # → src/assets/asteroid-ascii.txt
```

The character ramp lives in `src/lib/ascii.ts` and must match `RAMP` in `11b_ascii_map.py`. The 1K normal map the export uses (`export/textures/A09_normal_web.png`) is a resized copy of `A09_normal.png`.

## The operations page (`/operations`, "Opening Bennu")

The recruiting pitch in its most concrete form: five stage documents (Survey, Landing, Extraction, Processing, Depot) scroll past a pinned live 3D Bennu, with a cinematic line between stages, and every stage names the crew roles that do the work (links to `/apply?role=<id>`). It's linked from the header nav ("Operations") and from the `01 / Operations` teaser on the home page (`src/components/OperationsTeaser.astro`).

- **Content** is typed data in `src/lib/operations.ts`: `STAGES` (sentence, dot count, spec rows, role ids), `LINES` (the four cinematic lines), `FACTS` (the intro row). Roles must be ones placed at the Bennu station or with Voyage 2030 in `src/lib/roles.ts`.
- **No promise of return.** The front never says how long crews stay or that they come home (the archive treats "return guarantees" questions as a red flag). No stay lengths, "come home", "return to Earth" or similar anywhere on the page; unit and e2e tests check the banned phrases.
- **Readable without 3D.** Stage documents (`StageDoc.astro`), dot counts (`DotGrid.astro`) and lines (`CinematicLine.astro`) are plain HTML. Without JS, before 3D and under reduced motion, the still (`public/images/bennu-still.webp`) sits in the slot, dots are drawn filled and lines are whole.
- **Stage rail.** A sticky rail of anchor links (`01 Survey` … `05 Depot`) sits above the story, with the pinned scene below it; each stage document reads as a tab panel (`03 / 05`, title, large numeral). `operations-page.ts` marks the active stage on the rail with `aria-current="step"` (same `activeStage()` as the scene, with or without 3D). On phones the rail shows numbers only, and rail and scene together keep the old 45svh.
- **Stage ↔ scene.** `src/scripts/operations-page.ts` starts the scene when the story is within 600px, and on scroll/resize (rAF-throttled) works out the active stage with `activeStage()` (the last document whose top has crossed the viewport middle) and whether a cinematic band covers the middle (the "moment": the canvas dims to 35%, the camera pushes in, the key light sweeps). `src/scripts/operations-scene.ts` draws stage 0 a 1px survey grid on the lit hemisphere, 1 a station marker on the equatorial ridge, 2 a work light and faint dust plume, 3 a fuel line streaming off the station, 4 the camera backed off with a dashed route arc; effects ease in and out (≤ 0.9 s). The scene starts at whatever stage the visitor has reached, pauses off-screen, falls back to the still on failure or context loss, and under reduced motion draws one frame, always the survey stage (matching the still), and ignores scroll. Tests reach it through `window.suroguoOps` (`stage`, `moment`, `frame`).
- **Motion.** `[data-dots]` filled dots start dim and fill in once (anime.js stagger, `src/scripts/motion.ts`); cinematic lines type in once with `typeIn()` (`src/scripts/typewriter.ts`), while a visually hidden copy gives screen readers the whole line.
- **Still.** `node scripts/render-hero-still.mjs` (against a running preview) also writes `bennu-still.webp`: the scene's reduced-motion frame at stage 0, labels hidden, cropped square.

**The model.** `public/models/bennu.glb` (474 KB) is NASA's OSIRIS-REx global shape model of 101955 Bennu (NASA SVS 5069, `bennu_OLA_v21_PTM_very-high.glb`, 17.9M triangles, public domain under NASA media guidelines; credited on `/credits`; raw file in the gitignored `assets-src/bennu/`, source URL in `assets-src/SOURCES.txt`). It's aligned on its principal axes with the shortest (the spin axis) as glTF Y, scaled to 2 units across, decimated to 24k triangles, UV-unwrapped on a smoothed copy (Smart UV directly on the bouldery low mesh shatters into thousands of islands), and normal + ambient-occlusion maps are baked from the full model. The material is a uniform coal-dark base colour (albedo 0.045) with the normal map and the AO as `occlusionTexture`. Scripts in `~/Developer/Blender/scripts/bennu/`:

```bash
cd ~/Developer/Blender/scripts/bennu
R=<blender-agent-skills>/skills/blender-core/scripts/run_in_blender.py
python3 $R 01_prepare.py                                              # → out/bennu/matched.blend (high + low), ~4 min
python3 $R --blend ../../out/bennu/matched.blend 01b_unwrap.py        # UVs on bennu_low
cd ../../out/bennu && python3 $R --blend matched.blend --tool bake_maps -- --low bennu_low --high bennu_high --maps normal ao --res 2048 --samples 32 --margin-px 16 --out //maps
cd ../../scripts/bennu && python3 $R --blend ../../out/bennu/matched.blend 02_export.py
python3 -I ../asteroid_library/02_glb_textures.py 1024 ../../out/bennu/bennu.glb
cp ../../out/bennu/bennu.glb ~/Developer/Suroguo/public/models/bennu.glb
```

three.js loads only on `/` and `/operations` (an e2e test checks other pages).

## Motion

`src/scripts/motion.ts` (anime.js) reads data attributes: `data-reveal` (block rises in when scrolled to), `data-type` (text types in), `data-draw` (SVG line draws in), `data-count` (number ticks up). Nothing is hidden without JavaScript or under reduced motion.

## Write lore

Every archive document is one Markdown file in `src/content/archive/`. The file name becomes its URL (`ryugu-burn-incident.md` → `/portal/archive/ryugu-burn-incident`).

```markdown
---
title: "Incident report: EVA loss during correction burn"
date: "2021-11-30"                 # in-world date, YYYY-MM-DD
author: { name: Lt. Tomas Ferreira, role: Safety Officer, Kanna }
clearance: CREW                    # CREW, OFFICER or BOARD
mission: ryugu                     # optional: a file name in src/content/missions/
event: deviation                   # optional: an event id from that mission's timeline
type: incident report              # free text, e.g. memo, incident report, mission log, transcript, email
summary: Two crew members lost during the orbital correction.   # optional
---

The text of the document. Use ███ for redactions — never write the real
words, since anything in the file can be found in the page source.
```

- **Clearance** decides who can read it. CREW is the shallowest, BOARD the deepest.
- **`event`** links the document to the public version of the same moment. The document page then shows "Public record: …" linking to the mission page. The build fails if the mission or event doesn't exist, so typos are caught.
- The documents in the archive are the current lore. Rewrite or delete them freely.

### Missions and their public timeline

Missions live in `src/content/missions/`. Each has a `timeline` of public events (`id`, `date`, `title`, `text`): this is what the company *says* happened. Archive documents point at these ids to tell what *really* happened.

## Passwords and clues

There are three levels, each with its own phrase:

| Level | Phrase | Where the clue to it is |
|---|---|---|
| CREW | `BENNU-101955` | Footer "Staff" link → `/portal`; Careers line about the mission patch; Bennu mission image |
| OFFICER | `DEVIATION` | P.S. in `crew-welcome.md` |
| BOARD | `AT ANY COST` | Records note in `deviation-briefing.md` |

Find every clue with:

```bash
grep -rn "data-clue" src
```

To change a phrase, put its hash in `src/config/passwords.ts`. Phrases are compared in UPPERCASE with extra spaces removed, ignoring punctuation and quotes at either end (so `at any cost.` works). A dash inside a phrase still counts. Make a hash with:

```bash
node -e "console.log(require('crypto').createHash('sha256').update(process.argv[1]).digest('hex'))" "YOUR PHRASE"
```

Then update the matching clue and the phrases in `tests/e2e/portal-helpers.ts`.

The passwords are a story device, not security: everything is in the static site and can be found by reading the source.

## Publish

1. Push the repository to GitHub.
2. In Vercel, import the repository. It detects Astro; no settings needed.
3. Every push to the main branch rebuilds the site. You can add lore from the GitHub web editor too.

## Image credits

Credits are listed on `/credits`. The extraction-head image (`public/images/drill.png`) came from the old Figma file and has no known source: replace it or add its credit before publishing.
