<p align="center">
  <img src="public/images/logo.png" alt="Suroguo logo" width="120">
</p>

# Suroguo

The public website of Suroguo Mining Corporation, plus the staff archive hidden behind it.

- **Front door:** `/` splits the screen into two ways in, Corporate and Staff login (`src/pages/index.astro`). A white label plate on the dividing line reads out the door being pointed at; it reacts through CSS `:has()`, so it works without JavaScript. Clicking Staff turns the screen into the CRT: the line wipes the corporate half away, a monitor's bezel closes in and the picture folds into the dot of light the portal powers on from (skipped under reduced motion or with the CRT switched off). Clicking Corporate runs the other way: the line wipes the staff half away, the star sky opens out and everything else lets go, then the desktop at `/corporate` powers on (skipped under reduced motion).
- **Corporate:** the desktop at `/corporate` (`src/pages/corporate.astro`, `src/components/v2/Desktop.astro`, layout `src/layouts/V2Base.astro`): an index column and a grid of live tiles. Each section is a window over it and has its own URL: `/about`, `/missions` (`/missions/<id>`), `/operations` (`/operations/<stage>`), `/careers` (`/careers/<role>`), `/voyage`, `/recital`, `/apply`, `/credits`. With JavaScript, windows grow out of their tile and swap in place (`src/scripts/v2-router.ts`); without it every window is a plain page. The route table is `src/lib/v2.ts`. The header logo leads to `/corporate`.
- **Old URLs:** the desktop used to live under `/v2` next to a scrolling "v1" site. v1 is gone; `public/_redirects` sends `/v2/*` and `/vision` to the new URLs (Cloudflare serves it).
- **Staff portal:** `/portal` (login) → `/portal/archive` (the lore)

Design and decisions: `docs/superpowers/specs/2026-12-17-suroguo-site-design.md`.

## The fiction's clock

The site's present is **2027**. The voyage being recruited for is **Voyage 2030**, departing **1 September 2030** (the countdown tile and the Voyage window count down to it live). Mission and archive history runs up to early 2027, the in-world present. "Suroguo Deep Resource Corporation" exists only in the lore, as a subsidiary of Suroguo Mining Corporation.

## Develop

`npm run dev` · `npm run build` · `npm test` · `npm run test:e2e` (needs a build and `npx playwright install chromium`). Keep the `@emnapi` overrides in `package.json`: `npm run check` breaks without them.

## Models

The 3D scenes keep a still image in place until the canvas is live, and fall back to it without WebGL, on a model error, on context loss and under reduced motion. Regenerate the stills against a running preview (`npm run build && npm run preview -- --port 4322`) with `node scripts/render-hero-still.mjs` (survey grid, Bennu, Ryugu).

The survey grid still uses `public/models/asteroid.glb`, which comes from the Blender project in `~/Developer/Blender` (`asteroid_09.blend`, scene `Asteroid_09`):

```bash
B="/mnt/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"
W='\\wsl.localhost\Ubuntu\home\maximilian\Developer\Blender'
cd /mnt/c
"$B" -b "$W\\asteroid_09.blend" -S Asteroid_09 --python "$W\\scripts\\asteroid_09\\10_web_export.py"     # → public/models/asteroid.glb
```

## The operations window (`/operations`, "Opening Bennu")

The recruiting pitch in its most concrete form: five stages (Survey, Landing, Extraction, Processing, Depot) beside a live 3D Bennu, and every stage names the crew roles that do the work (links to `/apply?role=<id>`). Each stage is its own page (`/operations/<stage>`); picking one swaps it in place (`src/components/v2/OperationsConsole.astro`), and "Run the sequence" plays them in order (`src/scripts/ops-sequence.ts`).

- **Content** is typed data in `src/lib/operations.ts`: `STAGES` (sentence, dot count, spec rows, role ids), `LINES` (the four cinematic lines), `FACTS` (the intro row). Roles must be ones placed at the Bennu station or with Voyage 2030 in `src/lib/roles.ts`.
- **No promise of return.** The front never says how long crews stay or that they come home (the archive treats "return guarantees" questions as a red flag). No stay lengths, "come home", "return to Earth" or similar anywhere on the page; unit and e2e tests check the banned phrases.
- **Stage and scene.** `src/scripts/operations-scene.ts` draws stage 0 a 1px survey grid on the lit hemisphere, 1 a station marker on the equatorial ridge, 2 a work light and faint dust plume, 3 a fuel line streaming off the station, 4 the camera backed off with a dashed route arc; effects ease in and out. It pauses off-screen, falls back to the still (`public/images/bennu-still.webp`) on failure or context loss, and under reduced motion cuts to the picked stage. Tests reach it through `window.suroguoOps`.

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

## Motion

`src/scripts/motion.ts` (anime.js) reads data attributes: `data-reveal` (block rises in when scrolled to), `data-type` (text types in), `data-draw` (SVG line draws in), `data-count` (number ticks up). Nothing is hidden without JavaScript or under reduced motion. The desktop's own motion (power-on, tile press, halo, window grow and shrink) is in the `src/scripts/v2-*.ts` files.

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
- **`event`** links the document to the public version of the same moment. The document page then shows "Public record: …" linking to the mission window. The build fails if the mission or event doesn't exist, so typos are caught.
- The documents in the archive are the current lore. Rewrite or delete them freely.

### Missions and their public timeline

Missions live in `src/content/missions/`. Each has a `timeline` of public events (`id`, `date`, `title`, `text`): this is what the company *says* happened. Archive documents point at these ids to tell what *really* happened.

## Publish

1. Push the repository to GitHub.
2. In Vercel, import the repository. It detects Astro; no settings needed.
3. Every push to the main branch rebuilds the site. You can add lore from the GitHub web editor too.

## Image credits

Credits are listed on `/credits`.
