# Suroguo

The public website of Suroguo Mining Corporation, plus the staff archive hidden behind it.

- **Front:** `/`, `/missions`, `/vision`, `/careers`, `/apply`, `/credits`
- **Staff portal:** `/portal` (login) → `/portal/archive` (the lore)

Design and decisions: `docs/superpowers/specs/2026-12-17-suroguo-site-design.md`.

## The fiction's clock

The site's present is **2027**. The voyage being recruited for is **Voyage 2030**, departing **1 September 2030** (the hero's T-minus counts down to it live). Mission and archive history ends just before 2027. "Suroguo Deep Resource Corporation" exists only in the lore, as a subsidiary of Suroguo Mining Corporation.

## Run it

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # static site in dist/
npm test           # unit tests
npm run test:e2e   # browser tests against the built site on port 4322 (run `npm run build` first)
```

The first time you run browser tests: `npx playwright install chromium`. On Linux, if it complains about missing libraries, also run `sudo npx playwright install-deps chromium`.

## The home hero asteroid

The hero is one long, mostly shadowed asteroid on a rising diagonal, about 80% of the screen tall with the header floating over it (`overlayHeader` on `Base`). It renders `public/models/hero-asteroid.glb` live in 3D with three.js (`src/scripts/hero-asteroid.ts`) on a transparent canvas over the starfield (`src/components/Starfield.astro`). Framing, lights and the sunrise live in that script; tall (phone) boxes get a steeper, larger framing.

**Sunrise and stills.** With JavaScript, the still waits hidden (`#hero-asteroid[data-still="wait"]`). If the canvas goes live first, the light sweeps round the rock from behind over about 3 s (expo-out, advancing only while the loop runs). If it isn't live within 2.5 s, or 3D fails (no WebGL, model error, lost GPU context), `data-still="shown"` and the still appears; a canvas that arrives later starts already lit. Without JavaScript the still shows at once. Under reduced motion one lit frame renders and nothing moves.

The stills are the scene's own lit frame, one per framing: `public/images/asteroid-hero.webp` (desktop) and `public/images/asteroid-hero-phone.webp` (≤ 48rem, via `<picture>`). After changing the model, lighting or framing, regenerate them against a running preview (`npm run build && npm run preview -- --port 4322`):

```bash
node scripts/render-hero-still.mjs   # → asteroid-hero.webp, asteroid-hero-phone.webp, survey-grid.webp
```

**Typewriter line.** Under "Voyage 2030" one line cycles: `Recruiting starts now.` → `Forty-eight places.` → `One asteroid.` → `Leaving September 2030.` (`src/lib/typewriter.ts`, driven by `src/scripts/typewriter.ts`). The first line is in the HTML; screen readers get all four once; it pauses off-screen and doesn't run under reduced motion.

**Readouts** that used to sit in the hero corners now live further down: the target data in the Survey section (`.survey-hud`), the T-minus countdown under the orbit diagram (`.countdown-hud`, `#hud-countdown`).

**The model.** `hero-asteroid.glb` is model A2 from the TurboSquid asteroid pack (raw files in the gitignored `assets-src/`, download origins in `assets-src/SOURCES.txt`; **check the licence before launch**), straightened onto its principal axes (long → X) and stretched ×1.75 to about 3.5:1. It is built by the scripts in `~/Developer/Blender/scripts/asteroid_library/`: `01_convert.py` runs in Blender and exports Draco GLBs (job `hero` adds the alignment and stretch), then `02_glb_textures.py` shrinks the embedded textures to 1024² WebP. The exporter ignores downsized images, which is why that second step exists. The other converted candidates and a contact sheet are in `~/Developer/Blender/out/asteroid_library/`.

```bash
cd ~/Developer/Blender/scripts/asteroid_library
python3 <blender-agent-skills>/skills/blender-core/scripts/run_in_blender.py 01_convert.py -- --only hero
python3 -I 02_glb_textures.py 1024 ../../out/asteroid_library/hero.glb
cp ../../out/asteroid_library/hero.glb ~/Developer/Suroguo/public/models/hero-asteroid.glb
```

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
- Documents marked `placeholder: true` were written as starters. Rewrite or delete them freely.

### Missions and their public timeline

Missions live in `src/content/missions/`. Each has a `timeline` of public events (`id`, `date`, `title`, `text`): this is what the company *says* happened. Archive documents point at these ids to tell what *really* happened.

## Passwords and clues

There are three levels, each with its own phrase. The current phrases are placeholders:

| Level | Phrase | Where the clue to it is |
|---|---|---|
| CREW | `BENNU-101955` | Footer "Staff" link → `/portal`; Careers page phrase rule; Bennu mission image |
| OFFICER | `DEVIATION` | P.S. in `crew-welcome.md` |
| BOARD | `AT ANY COST` | Records note in `deviation-briefing.md` |

Find every clue with:

```bash
grep -rn "data-clue" src
```

To change a phrase, put its hash in `src/config/passwords.ts`. Phrases are compared in UPPERCASE with extra spaces removed. Make a hash with:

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
