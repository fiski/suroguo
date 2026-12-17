# Suroguo — front redesign: mission-control look and ASCII asteroid

Date: 2026-12-17
Status: awaiting owner approval
Builds on: `2026-12-17-suroguo-site-design.md` (everything there still holds unless this document changes it)

## Intent and why

The site works, but the public pages look like a clean dark template with photos. The owner wants it to feel like the inside of a serious space-engineering company: mission-control readouts, technical drawings, particle and ASCII renderings. The home page has one job — get the visitor to **sign up for the upcoming mining journey** (Voyage 2022). The audience is a mix of would-be crew, investors and partners; the page persuades all of them toward the same sign-up.

## Owner's decisions (this round)

- **Name.** The public company is **Suroguo Mining Corporation**. It replaces "Suroguo Deep Resource Corporation" everywhere on the front (home eyebrow, footer, meta, README).
- **Subsidiary.** "Suroguo Deep Resource Corporation" survives in the lore as a subsidiary of Suroguo Mining Corporation. What it does is for the owner to write.
- **Sign-up confirmation.** After submitting, the visitor sees: *"Suroguo Mining Corporation thanks you for your heroic contribution to mankind and self-actualization."* What a sign-up actually gets (a place on the voyage, early access, updates…) is undecided and deliberately left vague.
- **Not a rebuild.** Pages, routes, the staff portal, clearance levels, the archive and the content model stay. This is a visual and motion redesign of the front, plus a document look for the archive.
- **The hero is the asteroid model built in Blender** (`~/Developer/Blender/export/asteroid_09.glb` plus `export/textures/`), rendered live as ASCII.
- **In-world time.** The site's present is **2027**. The voyage being recruited for is **Voyage 2030** (replaces "Voyage 2022" everywhere: hero, mission status, apply copy, careers, footer, tests).
- **Hero asteroid identity.** The ASCII asteroid is an unnamed **survey target** (e.g. "SURVEY TARGET 09 · CANDIDATE"), not Bennu and not a new mission page. Turning it into a full mission with its own page and lore may come later.
- **Libraries the owner pointed at:** anime.js (motion) and Hairline (`@lucasmarkes/hairline`, isometric line drawings). Hallmark is not installed and not used.

## References (owner's Pinterest pins, by role)

- **Site look:** "OMG Space — Ceres" infographic poster (thin white rules, year ticks down both edges, concentric orbit rings, small data captions); "Cosmic data visualization" (terrain made of dots, dense tiny numeric labels); a particle-figure landing page (dot-cloud 3D forms, light grey grotesk headline with one word brighter, plain mono footer columns).
- **Feel:** "Nucleus Engineering Office" — heavy grotesk wordmark, wide-tracked mono lines, cream-on-black, small circular seal/stamp, a framed callout box. Experimental-lab seriousness.
- **Documents:** the "Electric Current / Tesla" poster (pale paper, technical line diagram with letter callouts, small mono meta block in the corner, ruled header) and a targeting-HUD photo (corner coordinate blocks, crosshair brackets, compass tick scale).
- **Interactive:** an ASCII-art hand — a real 3D form drawn in characters. Wanted: the same, for the asteroid, with motion and interaction.

## Goals

1. Home hero: the Blender asteroid, rendered live as ASCII characters, slowly tumbling and reacting to the cursor and to scroll, with one clear sign-up call to action.
2. A visual system for the public pages built from hairline rules, HUD corner readouts, crosshair brackets, numbered sections and Ceres-style timelines — consistent across home, missions, vision, careers and apply.
3. Motion that feels like instruments coming online: lines drawing in, labels typing in, numbers settling. anime.js drives it.
4. Archive document pages look like controlled technical documents (Tesla-poster / HUD references), so the lore feels like real internal paperwork.
5. Sign-up flow carries the new confirmation line.

## Non-goals

- Changing the portal, passwords, clearance logic, content collections or the clue trail.
- Collecting real data. The form still sends nothing anywhere.
- Deciding what a sign-up "gets" — copy stays vague until the owner decides.
- Writing new lore beyond the subsidiary mention below.

## Anti-goals (failure even if it works)

- **Generic sci-fi UI.** No neon, glows, scanline overlays, glitch effects or cyan-everything. HUD elements are hairline-thin, sparse and quiet — instruments, not a video-game menu. (Carries over the original anti-goal.)
- **A gimmick that hides the message.** The asteroid must never make the headline or the sign-up hard to read or slow to appear.
- **Breaking the fiction** or the sincere tone. The confirmation line is said with a straight face.
- **A slow page.** The home page must be readable and the sign-up usable before the 3D/ASCII layer finishes loading.

## Constraints

- Existing stack: Astro 5, static output, IBM Plex Mono + IBM Plex Sans Condensed, tokens in `src/styles/tokens.css` (bg `#111010`, fg `#ecebe8`, olive accent `#b6b47c`, cyan `--scan`). Tokens are refined, not replaced.
- Existing tests (Vitest + Playwright: front, apply, nojs, portal, walkthrough, shell) must keep passing; update the ones whose expected text changes (name, confirmation).
- `/apply` keeps its route, form ids and fields: tests, `?role=` deep links from Careers, and clues depend on them.
- Works with JavaScript off (there is a `nojs` test) and at phone width.
- Respects `prefers-reduced-motion`.
- Image credits page stays.
- Local browser tests need `source .superpowers/env.sh` first (missing system libs for Chromium on this WSL machine).

## Approaches considered

1. **Redesign the front in place — chosen.** Keep routes, components, content and tests; replace the hero, add a small set of HUD/line components, restyle pages, add motion. Smallest risk to the portal and lore, which were the expensive part.
2. Rebuild the public pages from scratch around the new look, keep only the portal. More work, little gain: the current page structure already matches what the landing page needs.
3. Run Hallmark to generate a new front. Rejected: its preset themes pull toward generic, and the direction here is already specific.

## Design

### ASCII asteroid (home hero)

- **Asset.** Export a web version of the Blender low-poly asteroid: the 12k-tri mesh with UVs and the baked normal map, compressed (Draco or meshopt), normal map downsized to ~1K. Target under ~1.5 MB total (the current GLB is 14 MB because it embeds two 2K PNGs). The colour map is not needed — ASCII only uses brightness.
- **Rendering.** three.js renders the asteroid to a small offscreen target (one pixel per character cell), with a single hard key light like the Blender render. Each cell's brightness picks a character from a density ramp (space → `.` `:` `i` `S` `$` style, like the reference). The characters are drawn in IBM Plex Mono, off-white on black.
- **Motion and interaction.** Slow continuous tumble. Cursor position nudges the rotation and/or swings the light, so craters rake in and out of shadow. Scrolling past the hero rotates and recedes it (anime.js `onScroll`). Rendering pauses when the hero is off-screen or the tab is hidden.
- **Loading and fallbacks.** The headline, readouts and sign-up button render as plain HTML immediately; the ASCII layer fades in when ready. With JS off, or before load, a static pre-rendered ASCII frame of the asteroid (committed text, generated once by a script) sits in its place. Reduced motion: a still ASCII frame, no tumble or scroll motion. three.js is loaded only on the home page.
- **Around it.** HUD corner blocks (survey designation, coordinates, a live T-minus countdown to the Voyage 2030 departure date, status), small crosshair brackets framing the asteroid, a heading and a single primary button: **"Join the journey"** → `/apply`.

### Visual system

New small components, used across public pages:

- **Hairline rules and frame** — 1px lines in a muted off-white; tick marks with labels along edges (Ceres poster).
- **HUD readout** — a corner block of mono label/value pairs (coordinates, designations, figures).
- **Bracket frame** — four corner brackets around an image or the asteroid (HUD reference).
- **Numbered section header** — `01 / Mission` style, mono, wide tracking.
- **Seal** — a small circular stamp with text around it (Nucleus reference), used once or twice, e.g. near the sign-up.
- **Timeline** — the existing component restyled as Ceres-style rings or ticked rules.
- **Isometric line drawings** from Hairline for mission/vision/careers sections, if its stroke weight and style read as technical drawing in white on black. If they look cartoonish, draw a few simple SVGs in the same hairline style instead.

Type: keep IBM Plex. Headlines may get heavier weight for the Nucleus-style wordmark feel. The olive accent stays as a sparing highlight; cyan stays limited to the existing scan motif.

### Motion (anime.js v4)

- Page-load timeline: rules draw in (`svg.createDrawable`), labels type in (`splitText` + `stagger`), numeric readouts tick to their values, then the asteroid fades in.
- Scroll: sections reveal as they enter; hero asteroid responds to scroll.
- Everything is short and quiet; all of it is skipped under reduced motion; nothing hides content when JS is off.

### Pages

- **Home:** ASCII hero → mission targets (existing MissionBlocks, restyled with bracket frames and readouts) → "Every tonne, accounted for" scan section (kept) → closing call to action with the seal. Copy unchanged except name, buttons and any line needed for "journey" wording.
- **Missions, Vision, Careers, Credits:** restyle with the visual system; no content changes.
- **Apply (sign-up):** restyle; page heading and button wording move toward "Join the journey" / "Sign up"; route, ids and fields unchanged. Confirmation replaced with the owner's line (plus nothing that promises real follow-up).
- **Header and footer:** new name; footer becomes plain mono columns (particle-site reference).

### Archive documents

Document pages get a technical-document treatment: ruled header block with mono metadata (document number, date, author, clearance, mission) laid out like the Tesla poster's corner block; hairline frame; HUD-style corner marks. Dark theme stays (a pale-paper variant is out of scope unless the owner asks). Portal logic and list page behaviour unchanged.

### Lore: the subsidiary

Add one short placeholder mention that Suroguo Deep Resource Corporation is a subsidiary of Suroguo Mining Corporation — e.g. in the letterhead/author line of one existing archive document, marked `placeholder: true` like the other starters. The owner writes what the subsidiary actually does.

### Timeline shift *(Claude's calls)*

- **History moves forward 5 years** so it ends just before the 2027 present: every mission event and archive document date gets +5 years (Bennu selection 2019 → 2024, Ryugu deviation 2021-11-30 → 2026-11-30, crew welcome 2022-01-10 → 2027-01-10, and so on). Relative order and gaps stay identical, so no lore reads differently. Text inside documents that names a year is updated to match.
- **The departure** (Bennu event `voyage-2022` → id `voyage-2030`) is dated **2030-09-01**; archive references to the old id are updated so the build's cross-reference check still passes.
- **The countdown** is live against the visitor's clock to 2030-09-01. **The footer year** is a fixed in-world "© 2027", not the visitor's current year.

### Sign-up audience *(Claude's call)*

The sign-up stays the crew application: same fields and roles. Investors and partners are persuaded by the page but not given their own form until the owner decides what a sign-up gets.

## Left to the builder (Claude's calls)

- three.js setup details, character ramp, grid size per breakpoint, light behaviour, exact interaction feel.
- Web asset export from Blender (format, compression) within the size target.
- Exact HUD values (in-world coordinates, designations) — invented, consistent with existing mission data.
- Component names and file structure; whether the static ASCII fallback is committed text or generated at build.
- Whether Hairline is used or replaced with hand-drawn SVGs (by the stroke-weight test above).
- Test updates and any new tests (e.g. home hero renders a fallback with JS off; confirmation text).
