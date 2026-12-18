# /operations — Opening Bennu: Design

Date: 2026-12-18 · Branch: `redesign/front` · Plan step 4 of `docs/superpowers/plans/2026-12-18-asteroid-hero.md`
Builds on `docs/superpowers/specs/2026-12-17-suroguo-redesign-design.md` and `docs/superpowers/specs/2026-12-18-hero-asteroid-design.md`; their constraints still hold unless changed here.

## Intent

A public page that shows, stage by stage, how Suroguo opens a mine on Bennu, the Voyage 2030 target. It is the recruiting pitch in its most concrete form: the visitor should finish thinking *"this is real, it's planned to the metre, and there's a job in it for me"*, and click sign up. Not the archive's cold internal voice: confident, clear, aspirational (owner: "make it want them to go").

Visual references (owner's): Department of Time (thin rules, dot grids where filled and dim dots count something, Helvetica-style titles, simplicity) for the stage documents; anduril.com (cinematic, expo-out reveals) for the moments between them; the owner's Pinterest board `pinterest.com/maximilian_/asteroid-mining/` for the HUD/poster vocabulary already used on the site.

## Goals

- A dedicated page at **`/operations`**, titled along the lines of "Opening Bennu", linked from the header nav ("Operations") and from a short teaser on the home page.
- **One pinned live 3D Bennu** stays on screen while **five stage documents** scroll past; each stage changes the scene.
- Every stage names the **crew roles** that do the work, each linking straight to signing up for that role (`/apply?role=<id>`).
- Between stages, **cinematic lines**: one full-width sentence that types in, Anduril-style.
- Ends with the call to action: "Join the journey" → `/apply`, with the existing `Seal`.

## Non-goals

- The cold/leaked internal version of the procedure (archive). Maybe later; not this page.
- Pre-rendered video or image sequences.
- New Careers content; the page uses the existing roles in `src/lib/roles.ts`.
- Survey-grid model variety (separate open item).

## Anti-goals

- The 3D or scroll effects hide or delay the text: every stage's words, numbers and links are plain HTML, readable with JS off, before 3D loads, and under reduced motion.
- Scroll-jacking: native scrolling only, no hijacked wheel, no snap that fights the user.
- Neon, glow, glitch, pulsing. Lines are 1px. The sunrise/float language of the hero is fine; nothing flashier.
- A heavy page: Bennu model ≲ 500 KB; three.js only on `/` and `/operations`.

## Constraints (carried over)

- Works with JS off, at 375px with no horizontal scroll, under `prefers-reduced-motion` (no scroll-driven motion; a still scene per stage or one still).
- WebGL missing, model failure or context loss → a still image, no console errors.
- Render loop pauses when the scene is off-screen or the tab hidden.
- The front never links into `/portal/archive`; no fiction disclosure (existing tests enforce).
- In-world present 2027; Voyage 2030 departs 2030-09-01; crew 48.

## Approaches considered

1. **One pinned live three.js scene driven by scroll — chosen.** Reuses the hero machinery (loader, still fallback, pause, reduced-motion still, context-loss handling). Stage effects are drawn in the scene and driven by scroll progress. One ~400 KB model; living light; consistent with the hero.
2. Pre-rendered image sequence scrubbed by scroll. Sharpest (full 17.9M-triangle model raytraced) but 8–10 MB, heavy on phones, not interactive. Rejected.
3. A still per stage, no pinned scene. Lightest, loses the cinematic thread the owner asked for. Rejected.

## The model

- Source: NASA SVS 5069, OSIRIS-REx global shape model `bennu_OLA_v21_PTM_very-high.glb` (17.9M triangles, positions only; NASA media guidelines, public domain), in `assets-src/bennu/`. Source URL recorded in `assets-src/SOURCES.txt`.
- Prepare in Blender like 'Oumuamua (`~/Developer/Blender/scripts/bennu/`): import, centre, scale to 2 units across its largest extent, keep Bennu's spin axis as glTF **Y-up** (the equatorial ridge horizontal); decimate to ~24k triangles; **Smart UV unwrap** the low mesh; bake **normal** and **ambient occlusion** from the high mesh (2048, then shrink to 1024 WebP); material: uniform coal-dark base colour (albedo ≈ 0.045, very dark grey), normal map, AO as glTF `occlusionTexture`. Draco. Target ≲ 500 KB. *(Builder's call on exact settings; check bakes for black holes/pole seams as with 'Oumuamua.)*
- Credit on `/credits`: "Operations page asteroid (3D model of 101955 Bennu): NASA/Goddard/University of Arizona (OSIRIS-REx)".

## Page structure

```
header (normal, not overlaid)
INTRO  ── "Opening Bennu"  · one-line lede · small facts row (490 m · 7.3 × 10⁷ t · 48 crew · departs 01.09.2030)
STORY  ── pinned scene (right ~55%, sticky)   │   stage documents scroll (left ~45%)
          01 Survey        ← cinematic line →
          02 Landing       ← cinematic line →
          03 Extraction    ← cinematic line →
          04 Processing    ← cinematic line →
          05 Depot
CLOSE  ── "Your place is on the station." · Join the journey → /apply · Seal
footer
```

Phones (tall layout, same condition as the hero's `TALL_LAYOUT`): the scene is sticky at the top (~45svh), documents scroll beneath it at full width.

### Stage documents (Department of Time style)

Each stage is an `<article>` with: number and title over a thin rule (e.g. `01 / Survey`), one plain sentence, **a dot grid that counts one real quantity** (filled vs dim dots, a mono label with the number), a two-line spec row (mono labels), and **"Who does this"** with role links to `/apply?role=<id>`.

| # | Stage | Sentence (draft — builder may polish, keep the facts) | Dot grid counts | Roles |
|---|---|---|---|---|
| 01 | Survey | We map every 5 × 5 m of Bennu's surface before anyone leaves Earth. | 31,200 cells mapped (grid of 120 dots, all filled; label `31,200 / 31,200 cells`) | Survey Geologist |
| 02 | Landing | The surface station anchors at the equatorial ridge, where the ground is firmest. | 48 crew (48 dots, one per person) | Life Support Engineer, Medical Officer |
| 03 | Extraction | We lift loose regolith, not mountains: 412 tonnes a day. | 412 t/day of a 500 t/day line capacity (100 dots, 82 filled) | Extraction Technician |
| 04 | Processing | Water in the rock becomes drinking water, air and rocket fuel. | 8% water by mass (100 dots, 8 filled) | Life Support Engineer |
| 05 | Depot | Bennu becomes a fuel depot: every crew after you leaves Earth lighter. | 1,200 t of fuel shipped toward Earth orbit per year (120 dots, all filled; label `1,200 t / yr`) | Extraction Technician, Survey Geologist |

Numbers are fiction consistent with the site (Bennu ≈ 490 m, 48 crew, departure 2030-09-01).

**Roles** *(my call)*: only roles placed at the Bennu station or with Voyage 2030 (`src/lib/roles.ts`); the EVA Specialist is stationed on Ryugu and is not used here. Role places are not shown on this page.

**No promise of return** *(my call, keeps the lore)*: the front never says how long crews stay or that they come home (the archive treats candidates who ask about "return guarantees" as a red flag). Stage 05 is therefore **Depot**: fuel and product go back toward Earth; the crew's return is never mentioned. Don't add stay lengths or homecoming language anywhere on the page. Dot grids are inline SVG or CSS grid of 1px-ringed dots; filled = `--fg`, dim = `--hair`. With JS and motion, dots fill in one by one when the stage enters (anime.js stagger, ≤ 900 ms); otherwise they are drawn filled.

### Scene per stage (driven by scroll)

The scene renders Bennu lit like the hero (warm key from behind-left, cold rim, AgX), slowly rotating about its spin axis. Scroll progress through the story section (0..1) maps to the active stage; transitions ease (expo-out) when a stage document's top crosses the viewport middle.

| Stage | Scene |
|---|---|
| 01 Survey | A 1px grid of survey cells projected on the surface fades in across the lit hemisphere (decal/shader lines or a point grid on the mesh). |
| 02 Landing | A small station marker on the equatorial ridge: a bright point with a thin leader line and a mono label `STATION · RIDGE`. |
| 03 Extraction | A soft, small glowing work point at the station (no bloom; a lit spot + a faint particle plume), label `EXTRACTION · 412 t/day`. |
| 04 Processing | A thin line streams off the station into space (fuel to depot), label `H₂O → H₂ + O₂`. |
| 05 Depot | Camera eases back; Bennu smaller; a dashed route arc leaves toward the upper left with label `FUEL · TO EARTH ORBIT`. |

Labels are HTML overlays positioned from projected 3D points (like the survey grid's cell labels), `aria-hidden` (the documents carry the same facts in text).

### Cinematic lines (between stages)

Full-width, large condensed type, typed in when they enter (reuse `startTypewriter`-style typing or `data-type`), then held; no cycling.

**Layout** *(my call)*: each line is a full-width band in the scroll flow (about 70svh tall, text vertically centred) that passes **over the pinned scene**; the scene never unpins. While a line is in view the scene becomes the Anduril moment: it dims to about 35% (a CSS scrim/opacity on the canvas, so the text stays readable), the camera pushes in slowly and the key light sweeps across the surface; it eases back when the next stage document arrives. On phones the band also spans the full width over the sticky scene. Stage switching keys off each stage document's top crossing the viewport middle; a line in view keeps the previous stage's state underneath. Drafts:
1. "Every tonne we lift is a tonne Earth keeps."
2. "Forty-eight people. One ridge. The first lights on another world."
3. "Nothing here is wasted, least of all the people."
4. "The road to the planets starts with a fuel stop."

### Home teaser and nav

- Header nav gains **Operations** (`/operations`) between Missions and Careers; the phone layout must still fit at 375px (four mono links + the button row).
- Home: a short teaser after the Targets section: section header `01 / Operations` (Survey and Join renumber to 02 and 03), a one-line pitch, five tiny dot tracks (one per stage) and a link "See how we open Bennu →".

### Fallbacks and motion

- **No JS / before 3D loads / failure:** a still of Bennu (rendered from the scene, like the hero stills) sits in the pinned slot; all documents fully visible; dots drawn filled.
- **Reduced motion:** the still per page (or a single static scene frame), no scroll-driven changes, no dot fill animation, cinematic lines shown complete.
- **Performance:** one canvas; pause off-screen/hidden; device-pixel ratio ≤ 2; the story section only starts the scene when near (IntersectionObserver), like the survey grid.

## Tests (to add)

- No stay length or return promise: `/operations` text contains none of `years on station`, `come home`, `return to Earth`.
- `/operations` renders: h1, five stage articles with titles `Survey, Landing, Extraction, Processing, Depot` in order, each with a dot grid and at least one `/apply?role=` link whose role id exists in `ROLES`.
- Header nav has `Operations` → `/operations`; phone width 375 has no horizontal scroll on `/operations` and `/` (existing route list extended).
- Home teaser links to `/operations`; section headers read `01 / Operations`, `02 / Survey`, `03 / Join`.
- JS off: all stage text and numbers visible; the still is visible; dots drawn.
- Scene: goes live when scrolled near; the active stage index follows scroll (expose `stage` on a test handle); a cinematic line in view sets a `moment` flag on the handle and dims the canvas; pauses off-screen; model failure keeps the still with no page errors; reduced motion draws one frame.
- Credits list the Bennu model credit.
- three.js does not load on other pages (extend the existing check: only `/` and `/operations`).

## Left to the builder

- Exact Blender settings, bake quality, and the albedo value (judge against NASA's renders: Bennu is very dark).
- Shader/technique for the survey-cell grid on the surface, and for the plume and the fuel line, within "1px, no glow".
- Final copy polish, keeping the facts and the tone.
- Layout details of the stage documents and the facts row.
- README, credits and plan updates.
