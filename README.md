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

## The ASCII asteroid (home hero)

The hero renders `public/models/asteroid.glb` live with three.js and draws it as text. Until it loads — and with JavaScript off, without WebGL, or if the model fails — the page shows the still frame in `src/assets/asteroid-ascii.txt`. Under reduced motion it renders one still frame and stops.

Both files come from the Blender project in `~/Developer/Blender` (`asteroid_09.blend`, scene `Asteroid_09`). To regenerate them, Blender doesn't need to be open:

```bash
B="/mnt/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"
W='\\wsl.localhost\Ubuntu\home\maximilian\Developer\Blender'
cd /mnt/c
"$B" -b "$W\\asteroid_09.blend" -S Asteroid_09 --python "$W\\scripts\\asteroid_09\\10_web_export.py"     # → public/models/asteroid.glb
"$B" -b "$W\\asteroid_09.blend" -S Asteroid_09 --python "$W\\scripts\\asteroid_09\\11_ascii_fallback.py"  # → export/ascii_frame.png
cd ~/Developer/Blender/scripts && python3 asteroid_09/11b_ascii_map.py ../export/ascii_frame.png                  # → src/assets/asteroid-ascii.txt
```

The 1K normal map the export uses (`export/textures/A09_normal_web.png`) is a resized copy of `A09_normal.png`. The character ramp lives in `src/lib/ascii.ts` and must match `RAMP` in `11b_ascii_map.py`.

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
