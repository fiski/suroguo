# Suroguo Website Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Suroguo corporate recruitment site (public front) with a hidden, three-level staff portal whose archive holds the lore as Markdown files.

**Architecture:** Astro static site. Missions and archive documents are content collections validated by Zod schemas. Clearance is checked client-side against SHA-256 hashes of placeholder passwords and stored in localStorage; archive pages are statically rendered with bodies hidden until a client script confirms the visitor's level. Pure logic lives in `src/lib/` with unit tests; pages are covered by Playwright end-to-end tests.

**Tech Stack:** Astro 5 (static output), TypeScript, Vitest, Playwright, `@fontsource` IBM Plex Mono + IBM Plex Sans Condensed, Vercel.

**Spec:** `docs/superpowers/specs/2026-12-17-suroguo-site-design.md`

## Global Constraints

- The site never states that Suroguo is fictional: no disclaimer, banner or "work of fiction" line anywhere.
- Front copy is sincere and inspiring, never ironic. Archive is many small contradictions, never a cartoon evil plan.
- Levels, deepest last: `CREW` → `OFFICER` → `BOARD`. Each has its own password.
- The front never links into `/portal/archive`. The only path in is through clues to `/portal`.
- Archive documents link back to the front ("Public record: …").
- Redaction is literal `███` typed in Markdown; no redacted plaintext in any file.
- Apply form makes no network request, asks for no sensitive data (no ID numbers, addresses, file uploads, payment details), promises no real follow-up.
- Credits page lists image sources in the company's voice with no mention of fiction: ESO (ʻOumuamua artist's impression), NASA/Goddard/University of Arizona (Bennu), JAXA (Ryugu).
- Visual: near-black background, off-white text, grayscale asteroid photos, monospace body, condensed sans headings, small olive accent, stacked-hexagon logo, outline-frame "scan" motif. Sample exact colours from Figma file `o9WmvYmQi424s5py6Tdbri` (Mission & Vision frame `2001:2`; olive rule `2001:9`). No glows, neon, gradients.
- Every page works at 375px width with no horizontal scroll.
- Placeholder in-world campaign: "Voyage 2022".
- All placeholder lore, clues and passwords are marked `placeholder: true` in frontmatter (or a `// PLACEHOLDER` comment) so the owner can find and rewrite them.

## Review Focus

1. **localStorage blocked (private window, disabled storage):** login still unlocks the archive for the current page view; nothing throws. → Task 3 unit test, Task 6 e2e.
2. **Password typed with different case or surrounding spaces** (`"  bennu-101955 "`): accepted as the same password. → Task 3 unit test.
3. **Direct link to a higher-level document** (`/portal/archive/<board-doc>` with CREW or no clearance): body not visible, locked notice shown. → Task 6 e2e.
4. **Entering a lower-level password after a higher one:** clearance is not downgraded. → Task 3 unit test.
5. **Archive filters that match nothing:** a visible "No records match" message, not a blank list. → Task 6 e2e.

---

## File Structure

```
astro.config.mjs, package.json, tsconfig.json, vitest.config.ts, playwright.config.ts, vercel.json, README.md
src/
  styles/tokens.css            colours, type scale, spacing
  styles/global.css
  layouts/Base.astro           html shell, header, footer, fonts
  components/Header.astro      logo + About / Missions / Careers / Apply
  components/Footer.astro      company footer, Credits link, Staff clue link
  components/ScanFrame.astro   outline-frame image motif (variant: "outline" | "cyan")
  components/Timeline.astro    mission public timeline
  content.config.ts            missions + archive collections
  content/missions/bennu.md, ryugu.md
  content/archive/*.md         9 placeholder docs (3 per level)
  lib/clearance.ts             levels, ranking, password check
  lib/session.ts               storage of reached level
  lib/archive.ts               sort, filter, link integrity
  config/passwords.ts          SHA-256 hash per level (PLACEHOLDER)
  scripts/portal.ts            client script: login form, gating, filters
  pages/index.astro, vision.astro, careers.astro, apply.astro, credits.astro
  pages/missions/index.astro, pages/missions/[id].astro
  pages/portal/index.astro, pages/portal/archive/index.astro, pages/portal/archive/[id].astro
public/images/                 exported from Figma
tests/unit/*.test.ts
tests/e2e/*.spec.ts
```

---

### Task 1: Scaffold, look and shell

**Files:**
- Create: project config files, `src/styles/*`, `src/layouts/Base.astro`, `src/components/Header.astro`, `src/components/Footer.astro`, `src/components/ScanFrame.astro`, `src/pages/index.astro` (stub), `public/images/*`, `tests/e2e/shell.spec.ts`

**Interfaces:**
- Produces: `<Base title: string, description?: string>` layout with slot; `<ScanFrame src: string, alt: string, variant?: "outline" | "cyan">`; CSS custom properties `--bg`, `--fg`, `--muted`, `--accent`, `--font-mono`, `--font-head`; npm scripts `dev`, `build`, `test` (vitest), `test:e2e` (playwright against `astro preview`).

- [ ] **Step 1:** `git init` in `/home/maximilian/Developer/Suroguo`, create the Astro project in place (minimal template, TypeScript strict), add Vitest, Playwright (chromium only), `@fontsource/ibm-plex-mono`, `@fontsource/ibm-plex-sans-condensed`. Add `.gitignore` (node_modules, dist, .astro, test-results).
- [ ] **Step 2:** Export from Figma via the Figma MCP (`download_assets`): ʻOumuamua hero (`0:79`), Bennu (`0:109`), Ryugu (`0:113`), logo (`0:144`), drill/robot part (`2001:11`) into `public/images/` as `oumuamua.jpg`, `bennu.jpg`, `ryugu.jpg`, `logo.png`, `drill.png`. Sample colour tokens from frame `2001:2`.
- [ ] **Step 3: Write failing e2e test** `tests/e2e/shell.spec.ts`:
  - `home has header nav` — `/` shows links named About, Missions, Careers, Apply.
  - `no horizontal scroll at phone width` — at 375×800, `document.documentElement.scrollWidth <= 375`.
  - `footer has credits link` — footer contains a link to `/credits`.
- [ ] **Step 4:** Run `npm run build && npm run test:e2e -- shell` → FAIL.
- [ ] **Step 5:** Implement tokens, global CSS, Base, Header, Footer (Credits link; Staff link added in Task 7), ScanFrame (stacked offset outline rectangles behind image per Figma group `0:117`/`0:130`), stub home.
- [ ] **Step 6:** Run `npm run build && npm run test:e2e -- shell` → PASS.
- [ ] **Step 7:** Commit `feat: scaffold Astro site with Suroguo look and shell`.

### Task 2: Content model and link integrity

**Files:**
- Create: `src/content.config.ts`, `src/content/missions/bennu.md`, `src/content/missions/ryugu.md`, `src/content/archive/*.md` (9 files), `src/lib/levels.ts`, `src/lib/archive.ts`, `tests/unit/archive.test.ts`

**Interfaces:**
- Produces:
  - `src/lib/levels.ts`: `export const LEVELS = ["CREW", "OFFICER", "BOARD"] as const; export type Level = typeof LEVELS[number];` — the Zod enum and Task 3 both import from here.
  - `missions` schema: `name: string` (e.g. "101955 Bennu"), `label: string` ("Mission target" / "Deviation"), `status: string`, `valueUsd?: string`, `composition?: string[]`, `crew?: number`, `image: string`, `order: number`, `timeline: { id: string; date: string; title: string; text: string }[]`, `placeholder?: boolean`.
  - `archive` schema: `title`, `date` (string, in-world), `author: { name: string; role: string }`, `clearance: Level`, `mission?: reference('missions')`, `event?: string`, `type: "memo" | "incident report" | "mission log" | "transcript"`, `summary?: string`, `placeholder?: boolean`.
  - `checkLoreLinks(missions: MissionEntry[], docs: ArchiveEntry[]): string[]` — returns error strings; empty means OK.
  - `filterDocs(docs, { mission?: string; year?: string; clearance?: Level }): ArchiveEntry[]`, `sortDocs(docs): ArchiveEntry[]` (newest in-world date first).

- [ ] **Step 1: Write failing tests** `tests/unit/archive.test.ts`:
  - `checkLoreLinks` returns `[]` for a doc with `mission: "ryugu", event: "deviation"` when Ryugu's timeline has id `deviation`.
  - returns one error containing `"unknown-event"` when a doc's `event` is not in its mission's timeline.
  - returns an error when `event` is set without `mission`.
  - `filterDocs` with `{ clearance: "OFFICER", mission: "bennu" }` returns only matching docs; with no matches returns `[]`.
  - `sortDocs` orders `"2022-03-01"` before `"2021-11-30"`.
- [ ] **Step 2:** `npm test -- archive` → FAIL.
- [ ] **Step 3:** Implement `src/lib/levels.ts`, `src/lib/archive.ts`, `src/content.config.ts` (glob loader), Task 6 calls `checkLoreLinks` in `getStaticPaths` of `src/pages/portal/archive/[id].astro` and throws on errors, so a broken link fails `npm run build`.
- [ ] **Step 4: Write content.** Missions from Figma copy: Bennu ("Mission target", OSIRIS-REx selection text, low Δv) and Ryugu ("Deviation", est. US$83 billion, nickel, iron, cobalt, water, nitrogen, hydrogen, ammonia), each with 2–3 timeline events (Ryugu includes `deviation`). Nine archive docs, three per level, `placeholder: true`, tone per spec: sincere authors, contradictions with the public timeline; at least two docs reference a timeline `event`. BOARD holds the worst material. Clue text is added in Task 7.
- [ ] **Step 5:** `npm test -- archive && npm run build` → PASS.
- [ ] **Step 6:** Commit `feat: add missions and archive content model`.

### Task 3: Clearance logic

**Files:**
- Create: `src/lib/clearance.ts`, `src/lib/session.ts`, `src/config/passwords.ts`, `tests/unit/clearance.test.ts`, `tests/unit/session.test.ts`

**Interfaces:**
- Consumes: `LEVELS`, `Level` from `src/lib/levels.ts`.
- Produces:
  - `rank(level: Level): number` (CREW 1, OFFICER 2, BOARD 3).
  - `canRead(reached: Level | null, doc: Level): boolean`.
  - `normalizePassword(input: string): string` — trim, collapse inner whitespace to one space, uppercase.
  - `levelForPassword(input: string, hashes?: Record<Level, string>): Promise<Level | null>` — SHA-256 hex of normalized input via `crypto.subtle`.
  - `getReached(storage: Storage | null): Level | null`, `raiseReached(storage: Storage | null, level: Level): Level` — returns the effective level; never lowers; swallows storage errors; also keeps an in-memory value so a page works when storage throws.
  - Storage key: `suroguo.clearance`.
  - Placeholder passwords (comment `// PLACEHOLDER`): CREW `BENNU-101955`, OFFICER `DEVIATION`, BOARD `AT ANY COST`; `passwords.ts` exports only their hashes.

- [ ] **Step 1: Write failing tests:**
  - `canRead("OFFICER", "CREW") === true`, `canRead("CREW", "BOARD") === false`, `canRead(null, "CREW") === false`.
  - `normalizePassword("  at  any cost ") === "AT ANY COST"`.
  - `levelForPassword("  bennu-101955 ")` resolves `"CREW"`; `levelForPassword("wrong")` resolves `null`; `levelForPassword("")` resolves `null`.
  - `raiseReached(store, "BOARD")` then `raiseReached(store, "CREW")` returns `"BOARD"` and `getReached(store) === "BOARD"`.
  - With a storage whose `getItem`/`setItem` throw, `raiseReached(throwing, "CREW")` returns `"CREW"` without throwing, and `getReached(throwing)` returns `"CREW"` (in-memory fallback).
  - `getReached(store)` ignores a stored garbage value (`"ADMIN"`) and returns `null`.
- [ ] **Step 2:** `npm test -- clearance session` → FAIL.
- [ ] **Step 3:** Implement the signatures above.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: add clearance levels and password check`.

### Task 4: Public front pages

**Files:**
- Create/modify: `src/pages/index.astro`, `src/pages/missions/index.astro`, `src/pages/missions/[id].astro`, `src/pages/vision.astro`, `src/pages/careers.astro`, `src/pages/credits.astro`, `src/components/Timeline.astro`, `tests/e2e/front.spec.ts`

**Interfaces:**
- Consumes: `Base`, `ScanFrame`, `missions` collection.
- Produces: mission URLs `/missions/<id>`, timeline event anchors `/missions/<id>#<event-id>` (used by Task 6 "Public record" links).

- [ ] **Step 1: Write failing e2e tests** `tests/e2e/front.spec.ts`:
  - `home hero` — `/` shows "Voyage 2022", "Recruiting starts now", an Apply link to `/apply`, and links to both missions.
  - `mission page` — `/missions/ryugu` shows "162173 Ryugu", "Deviation", "83", and an element with id `deviation`.
  - `vision` — `/vision` shows "Our Mission & Vision" and "at any cost".
  - `careers` — `/careers` lists at least 3 roles, each linking to `/apply`.
  - `credits` — `/credits` mentions ESO, NASA and JAXA.
  - `no fiction disclosure` — for every front page, body text matches none of `/fiction|fictional|not a real|parody/i`.
  - `front never links into archive` — no `a[href*="/portal/archive"]` on any front page.
- [ ] **Step 2:** `npm run build && npm run test:e2e -- front` → FAIL.
- [ ] **Step 3:** Implement pages following Figma `0:76` (home: hero, Mission target block left + Bennu image right, Deviation block right + Ryugu left, ScanFrame pair) and `2001:2` (vision: big heading, olive vertical rule, monospace manifesto from Figma text `2001:8`, drill image). Fix the Figma weak spots: Apply buttons clearly visible, one type scale, Mission & Vision not half empty. Careers copy aimed at idealists. Credits in company voice.
- [ ] **Step 4:** `npm run build && npm run test:e2e` → PASS (includes Task 1 shell tests against all pages: extend the phone-width test to loop over every front route).
- [ ] **Step 5:** Commit `feat: add public front pages`.

### Task 5: Apply flow

**Files:**
- Create: `src/pages/apply.astro`, `tests/e2e/apply.spec.ts`

**Interfaces:**
- Produces: form `#apply-form`; confirmation region `#apply-confirmation` (hidden until submit).

- [ ] **Step 1: Write failing e2e tests:**
  - `submits without network` — record requests after page load; fill name, role (select), motivation; submit; `#apply-confirmation` visible containing "under review"; zero requests recorded.
  - `no sensitive fields` — no inputs of type `file`, `tel`, `password`; no field name/label matching `/address|passport|ssn|personnummer|card|iban|id number/i`.
  - `no follow-up promise` — confirmation text matches none of `/we will contact|we'll email|you will hear/i`.
  - `required fields` — submitting empty shows native validation and no confirmation.
- [ ] **Step 2:** `npm run build && npm run test:e2e -- apply` → FAIL.
- [ ] **Step 3:** Implement: fields name, role (from careers roles), "Why do you want to serve mankind?" textarea; submit handler `preventDefault` and reveals confirmation in-world ("Your application is under review by the Selection Committee."). Form has no `action`.
- [ ] **Step 4:** `npm run test:e2e -- apply` → PASS.
- [ ] **Step 5:** Commit `feat: add apply flow`.

### Task 6: Staff portal and archive

**Files:**
- Create: `src/pages/portal/index.astro`, `src/pages/portal/archive/index.astro`, `src/pages/portal/archive/[id].astro`, `src/scripts/portal.ts`, `tests/e2e/portal.spec.ts`

**Interfaces:**
- Consumes: `levelForPassword`, `canRead`, `getReached`, `raiseReached` (Task 3); `filterDocs`, `sortDocs`, `checkLoreLinks` (Task 2); mission URLs/anchors (Task 4).
- Produces: DOM contract used by `portal.ts` — list items `li[data-clearance][data-mission][data-year]` with `.title` and `.title-redacted`; doc page `article[data-clearance]` with `.doc-body` (hidden by default) and `.doc-locked`; login form `#login` with input `name="password"` and `#login-error`; filters `select[name=mission|year|clearance]`; empty state `#no-results`.

- [ ] **Step 1: Write failing e2e tests** `tests/e2e/portal.spec.ts`:
  - `wrong password` — `/portal`, submit "wrong" → `#login-error` visible, URL unchanged.
  - `crew login` — submit `BENNU-101955` → lands on `/portal/archive`; CREW titles visible; OFFICER and BOARD rows visible with redacted titles and their clearance label.
  - `level persists` — after CREW login, reload `/portal/archive` → still unlocked.
  - `no downgrade` — log in OFFICER, then CREW → OFFICER docs still readable.
  - `deep link locked` — fresh context, open a BOARD doc URL → `.doc-body` not visible, `.doc-locked` visible with link to `/portal`; same with CREW clearance.
  - `filters empty state` — choose a mission + clearance combination with no docs → `#no-results` visible.
  - `public record link` — a doc with an `event` shows a link to `/missions/<mission>#<event>`.
  - `storage blocked` — context with `localStorage` overridden to throw (init script): CREW login still reveals CREW docs on `/portal/archive`, no page errors.
  - `no js` — with JavaScript disabled, `/portal/archive/<crew-doc>` shows no body text.
- [ ] **Step 2:** `npm run build && npm run test:e2e -- portal` → FAIL.
- [ ] **Step 3:** Implement pages and `portal.ts`. Portal styled as a plain internal tool (still dark, monospace), visibly different from the polished front. Doc header: title, date, author name/role, clearance, type, mission; "Public record:" link when `event` set. Build fails when `checkLoreLinks` returns errors.
- [ ] **Step 4:** `npm run test:e2e` → PASS.
- [ ] **Step 5:** Commit `feat: add staff portal and archive with clearance levels`.

### Task 7: Clues, README and deploy

**Files:**
- Modify: `src/components/Footer.astro`, `src/pages/careers.astro`, an image `alt`/filename on a front page, CREW and OFFICER archive docs
- Create: `README.md`, `vercel.json`, `tests/e2e/walkthrough.spec.ts`

**Interfaces:**
- Consumes: everything above.

- [ ] **Step 1: Write failing e2e test** `walkthrough.spec.ts`, one test `visitor can dig to BOARD`: from `/`, find the footer Staff link → `/portal`; read the CREW clue text from the front (careers line + image alt combine to `BENNU-101955`); log in; open the CREW doc carrying the OFFICER clue, read `DEVIATION`; log in; open the OFFICER doc carrying the BOARD clue, read `AT ANY COST`; log in; a BOARD doc body is visible. The test reads clue elements by `data-clue` attributes so the owner can rewrite wording without breaking it.
- [ ] **Step 2:** `npm run build && npm run test:e2e -- walkthrough` → FAIL.
- [ ] **Step 3:** Add the placeholder clues (marked `data-clue` and `placeholder` comments): an understated footer "Staff" link; a careers line referencing the first target's catalogue number; the Bennu image alt naming "BENNU"; in-archive clues in one CREW and one OFFICER document. Clues must be findable by reading, not obvious "PASSWORD:" lines.
- [ ] **Step 4:** `npm run test:e2e` → PASS (full suite), `npm test` → PASS, `npm run build` → no warnings about content.
- [ ] **Step 5:** Write `README.md`: run locally; add an archive document (frontmatter fields with one full example); add a mission event; change passwords (hash command: `node -e` one-liner using `crypto.createHash('sha256')` on the normalized password) and where clues live (`grep -r data-clue src`); deploy (push to GitHub, import repo in Vercel, static output). Add `vercel.json` only if Astro static defaults need it.
- [ ] **Step 6:** Commit `feat: add placeholder clue trail, README and deploy config`.
