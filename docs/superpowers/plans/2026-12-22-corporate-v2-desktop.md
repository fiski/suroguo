# Corporate v2 Desktop Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A hidden second version of the corporate site at `/v2`: a fixed, non-scrolling desktop with an index column, a field of live tiles, and one window at a time that covers the tile field, where every window is a real URL.

**Architecture:** Every v2 URL is a prerendered Astro page that renders the whole desktop (header, index column, tile field) plus, when a section is open, a window over the tile field. Navigation between v2 pages is a normal page load, made seamless with **cross-document View Transitions** (`@view-transition { navigation: auto }`): the desktop is identical on both pages, so only the window visibly changes. Window contents reuse v1's content, moved out of the v1 pages into shared section components that both versions render.

**Tech Stack:** Astro 5 (static output), TypeScript, anime.js, three.js (existing scenes), Vitest (unit), Playwright (e2e, Chromium).

**Spec:** `docs/superpowers/specs/2026-12-22-corporate-v2-desktop-design.md`

**Deviation from the spec's approach, to confirm with the user:** the spec names Astro's `<ClientRouter />` with `transition:persist`. The router does not re-run component scripts after a swap. Every window's content depends on such scripts (MissionAsteroid, OperationsScene, SurveyGrid, OrbitDiagram, motion.ts, operations-page.ts), so each would need page-load and teardown hooks, and a missed teardown leaks a WebGL context. Cross-document View Transitions give the same visible result (the window swaps, the desktop stays put) with zero script rework. The cost: the grid asteroid restarts on every navigation. It is covered by the window whenever one is open, and it shows its still image until it is live, so the restart is only visible as the still fading to live after a close. Firefox has no cross-document transitions yet, so there the swap is instant.

## Global Constraints

- v1 must look and behave exactly as before. The only v1 change is the header toggle, which is off while `V2_PUBLIC` is `false`.
- v2 is hidden: every `/v2` page has `<meta name="robots" content="noindex, nofollow">`, and nothing in v1 links to `/v2` while `V2_PUBLIC` is `false`.
- At desktop sizes (`(min-width: 64rem) and (min-height: 36rem)`) the document never scrolls. Only `.v2-window-body` scrolls.
- At most one WebGL view runs at a time: the grid asteroid runs only on `/v2` (no window open). Each window holds at most one WebGL scene.
- One window at a time. Opening another section replaces it. Closing goes to `/v2`.
- Same copy as v1. Do not reword anything.
- Lore markers stay reachable in v2: `data-clue="crew-phrase"` (Careers window), `data-clue="crew-target"` (Ryugu still in its window), `data-clue="portal-entry"` (Staff link at the foot of the index column).
- Functional text is at least 11px.
- No "·" anywhere in copy or code comments. No "01 / LABEL ———" section rules. The numbered index column is allowed because it is a menu.
- Respect `html.reduced`: no tile flash, no wipe. Windows simply appear.
- Do not touch the uncommitted change in `src/pages/index.astro`. Stage files by name, never `git add -A`.
- Before e2e runs: `export LD_LIBRARY_PATH=~/.cache/ms-playwright/local-libs/root/usr/lib/x86_64-linux-gnu`. Playwright runs against `npm run preview` on port 4322, so run `npm run build` first. Don't run `npm run build` while an `astro dev` server is up (shared Vite cache).

## Review Focus

1. **Modifier-click or middle-click on a tile** (open in new tab): must not be delayed or hijacked by the click reaction. The browser handles it normally. Test in Task 4.
2. **Clicking a second tile during the ~300 ms reaction delay**: the last click wins, and exactly one navigation happens. Test in Task 4.
3. **Esc on `/v2` with no window open, or Esc while typing in a field**: nothing happens. Test in Task 4.
4. **Trailing-slash URLs** (`/v2/missions/`, `/missions/ryugu/`): the toggle mapping and the highlighted index row still work. Unit test in Task 1.
5. **Below the desktop breakpoint** (375 px phone, 1024×700 laptop): no horizontal scroll, and window content is reachable by scrolling the page. Test in Task 4 (and extended in Task 5).

---

## File structure

- `src/lib/v2.ts`: the v2 route table, `V2_PUBLIC`, `counterpart()`, `linkFor()`, `INDEX` rows. Pure; unit tested.
- `src/components/BaseHead.astro`: the shared `<head>` contents (fonts, meta, favicon, `js` and `reduced` classes) used by both layouts.
- `src/layouts/Base.astro` (modify): uses BaseHead; otherwise unchanged.
- `src/layouts/V2Base.astro`: v2 layout. BaseHead plus noindex, Header in v2 mode, no Starfield or Footer, a no-scroll body, the motion script and `src/scripts/v2-desktop.ts`.
- `src/components/Header.astro` (modify): `version` prop, v2 nav targets, the toggle.
- `src/components/v2/Desktop.astro`: the screen grid (index column plus tile field) and the window slot.
- `src/components/v2/Window.astro`: window chrome (crumbs, back step, X, status line, scrolling body).
- `src/components/v2/tiles/*.astro`: one file per tile that has its own script or markup weight (AsteroidTile, CountdownTile, VerseTile, OrbitTile, TelemetryTile). The plain text tiles live inline in Desktop.astro.
- `src/scripts/v2-desktop.ts`: tile click reaction, Esc to close.
- `src/components/sections/*.astro`: v1 page bodies moved out of the pages, with a `base` prop: VisionContent, CareersContent, OperationsContent, MissionDetail, MissionsList, CorporateClosing.
- `src/pages/v2/index.astro`, `about.astro`, `missions/index.astro`, `missions/[id].astro`, `operations.astro`, `careers.astro`, `voyage.astro`.
- `tests/unit/v2.test.ts`, `tests/e2e/v2.spec.ts`, `tests/e2e/routes.ts` (modify: add `V2_ROUTES`).

---

### Task 1: The v2 route table

**Files:**
- Create: `src/lib/v2.ts`
- Test: `tests/unit/v2.test.ts`

**Interfaces:**
- Produces:
  - `export const V2_PUBLIC = false`
  - `export type Base = '' | '/v2'`
  - `export function counterpart(path: string): string`: the same page in the other version. It tolerates trailing slashes, and returns paths without a trailing slash except `/`.
  - `export function linkFor(base: Base, v1Path: string): string`: with `base === '/v2'`, the v2 counterpart if `v1Path` has one, else `v1Path` unchanged. With `''`, `v1Path` unchanged.
  - `export type SectionKey = 'about' | 'missions' | 'operations' | 'careers' | 'voyage'`
  - `export const INDEX: readonly { key: SectionKey; n: string; label: string; href: string }[]`: in order, about `01` `About` `/v2/about`, missions `02` `Missions` `/v2/missions`, operations `03` `Operations` `/v2/operations`, careers `04` `Careers` `/v2/careers`, voyage `05` `Voyage 2030` `/v2/voyage`.
  - `export function sectionOf(path: string): SectionKey | null`: the index row a v2 path belongs to (`/v2/missions/ryugu` gives `missions`, `/v2` gives `null`).

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, it, expect } from 'vitest';
import { counterpart, linkFor, sectionOf, INDEX, V2_PUBLIC } from '../../src/lib/v2';

describe('v2 routes', () => {
  it('is hidden by default', () => expect(V2_PUBLIC).toBe(false));
  it.each([
    ['/corporate', '/v2'], ['/v2', '/corporate'],
    ['/vision', '/v2/about'], ['/v2/about', '/vision'],
    ['/missions', '/v2/missions'], ['/missions/ryugu', '/v2/missions/ryugu'], ['/v2/missions/bennu', '/missions/bennu'],
    ['/operations', '/v2/operations'], ['/careers', '/v2/careers'],
    ['/v2/voyage', '/corporate'],
    ['/apply', '/v2'], ['/recital', '/v2'], ['/credits', '/v2'], ['/', '/v2'],
    ['/missions/ryugu/', '/v2/missions/ryugu'], ['/v2/missions/', '/missions'],
  ])('counterpart(%s) is %s', (from, to) => expect(counterpart(from)).toBe(to));
  it('links into v2 only where a counterpart exists', () => {
    expect(linkFor('/v2', '/careers')).toBe('/v2/careers');
    expect(linkFor('/v2', '/missions/ryugu')).toBe('/v2/missions/ryugu');
    expect(linkFor('/v2', '/apply')).toBe('/apply');
    expect(linkFor('/v2', '/recital')).toBe('/recital');
    expect(linkFor('', '/careers')).toBe('/careers');
  });
  it('maps paths to index rows', () => {
    expect(sectionOf('/v2')).toBeNull();
    expect(sectionOf('/v2/missions/ryugu')).toBe('missions');
    expect(sectionOf('/v2/about/')).toBe('about');
    expect(INDEX.map((r) => r.n)).toEqual(['01', '02', '03', '04', '05']);
  });
});
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/v2.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement `src/lib/v2.ts`** with a single pair table (`['/corporate','/v2'], ['/vision','/v2/about'], ['/missions','/v2/missions'], ['/operations','/v2/operations'], ['/careers','/v2/careers']`) plus the `/missions/<id>` prefix rule. Unmapped v1 paths go to `/v2`, and `/v2/voyage` goes to `/corporate`.
- [ ] **Step 4: Run** `npx vitest run tests/unit/v2.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `git add src/lib/v2.ts tests/unit/v2.test.ts && git commit -m "feat(v2): route table and v1/v2 mapping"`

---

### Task 2: Move v1 page bodies into shared section components

v1 must render identically afterwards. Guard it with a temporary screenshot baseline.

**Files:**
- Create: `src/components/sections/VisionContent.astro`, `CareersContent.astro`, `OperationsContent.astro`, `MissionDetail.astro`, `MissionsList.astro`, `CorporateClosing.astro`; `tests/e2e/v1-baseline.spec.ts` (temporary, deleted in Step 8)
- Modify: `src/pages/vision.astro`, `careers.astro`, `operations.astro`, `missions/index.astro`, `missions/[id].astro`, `corporate.astro`; `src/components/MissionBlock.astro:20-22`, `src/components/OperationsTeaser.astro:19`

**Interfaces:**
- Consumes: `linkFor`, `Base` from Task 1.
- Produces: every section component takes `interface Props { base?: Base }` (default `''`) and passes internal links through `linkFor(base, …)`. `MissionDetail` also takes `mission: CollectionEntry<'missions'>`. `MissionBlock` gains `base?: Base`. Each component moves its page's markup, its `VALUES`-style constants, its `<style>` and its `<script>` imports (for example `OperationsContent` takes `import '../../scripts/operations-page'`) verbatim from the page.
- `CorporateClosing` is only the `.closing-grid` block of `corporate.astro` (the "Mankind was not made to stay home." heading, its paragraph and the `Join Voyage 2030` button), with its styles. The orbit band and countdown stay in `corporate.astro`.

- [ ] **Step 1: Write the baseline spec** `tests/e2e/v1-baseline.spec.ts`. For each of `/corporate`, `/vision`, `/careers`, `/operations`, `/missions`, `/missions/ryugu`, `/missions/bennu` at 1440×900 with `reducedMotion: 'reduce'`, wait for `networkidle`, then `await expect(page).toHaveScreenshot(name, { fullPage: true, mask: [page.locator('#hud-countdown')], maxDiffPixelRatio: 0.002 })`.
- [ ] **Step 2: Record the baseline:** `npm run build && npx playwright test v1-baseline --update-snapshots`. Expected: 7 snapshots written.
- [ ] **Step 3: Move the markup** into the section components and make each v1 page `<Base …><XContent /></Base>`. Page `title`/`description` stay in the pages.
- [ ] **Step 4: Run** `npm run build && npx playwright test v1-baseline`. Expected: 7 passed. A failure means v1 changed: fix it, never re-baseline.
- [ ] **Step 5: Run the existing suites:** `npm test && npx playwright test --grep-invert v1-baseline`. Expected: all pass.
- [ ] **Step 6: Run** `npm run check`. Expected: 0 errors.
- [ ] **Step 7: Commit** the section components, the modified pages and components: `git commit -m "refactor: v1 page bodies as shared section components"`
- [ ] **Step 8: Delete** `tests/e2e/v1-baseline.spec.ts` and its snapshot folder, but only after Task 6 (they guard Tasks 3 to 6 too). Note it in Task 7.

---

### Task 3: Header toggle and shared head

**Files:**
- Create: `src/components/BaseHead.astro`
- Modify: `src/layouts/Base.astro:18-29`, `src/components/Header.astro`
- Test: `tests/e2e/shell.spec.ts` (add a test)

**Interfaces:**
- Consumes: `V2_PUBLIC`, `counterpart` from Task 1.
- Produces:
  - `BaseHead.astro` Props: `{ title: string; description: string; noindex?: boolean }`. It renders the meta, favicon, title, font imports, `global.css` and the inline `js`/`reduced`/motion-failsafe script exactly as in Base today. The door script stays in Base.
  - `Header.astro` Props: `{ overlay?: boolean; version?: 'v1' | 'v2' }` (default `'v1'`). In v2, the brand goes to `/v2`, and the nav links are About `/v2/about`, Missions `/v2/missions`, Operations `/v2/operations`, Careers `/v2/careers`, with Sign up still `/apply`.
  - The toggle is `<a class="ver" href={counterpart(path)} data-v2-toggle>`, rendered as `v1 / v2` with the current one marked by `aria-current="true"` on an inner span. It renders when `version === 'v2' || V2_PUBLIC`.

- [ ] **Step 1: Write the failing test** in `shell.spec.ts`: `test('v1 header hides the v2 toggle while v2 is private')`. Go to `/corporate` and expect `page.locator('[data-v2-toggle]')` to have count 0.
- [ ] **Step 2: Run** `npm run build && npx playwright test shell`. Expected: the new test passes already (nothing renders one). This only guards the default. The toggle's v2 side is tested in Task 4.
- [ ] **Step 3: Implement** BaseHead and the Header changes.
- [ ] **Step 4: Run** `npm run build && npx playwright test shell v1-baseline`. Expected: all pass.
- [ ] **Step 5: Commit** `git add src/components/BaseHead.astro src/layouts/Base.astro src/components/Header.astro tests/e2e/shell.spec.ts && git commit -m "feat(v2): header version prop and hidden toggle"`

---

### Task 4: The desktop shell, the window and one section (Careers)

**Files:**
- Create: `src/layouts/V2Base.astro`, `src/components/v2/Desktop.astro`, `src/components/v2/Window.astro`, `src/scripts/v2-desktop.ts`, `src/pages/v2/index.astro`, `src/pages/v2/careers.astro`
- Modify: `tests/e2e/routes.ts` (add `export const V2_ROUTES = ['/v2', '/v2/careers']`, extended in Task 5)
- Test: `tests/e2e/v2.spec.ts`

**Interfaces:**
- Consumes: Tasks 1 to 3.
- Produces:
  - `V2Base.astro` Props: `{ title: string; description?: string }`. BaseHead with `noindex={!V2_PUBLIC}`, then `<Header version="v2" />`, `<main id="main" class="v2-main"><slot /></main>`, the motion script and `v2-desktop.ts`. Global CSS includes `@view-transition { navigation: auto; }`. At desktop size, `body` is a 100svh flex column with `overflow: hidden` and `.v2-main` is `flex: 1; min-height: 0`.
  - `Desktop.astro` Props: `{ open?: boolean }`. Slots: default (the window).
    - Layout B, from the approved mockup `.superpowers/brainstorm/14932-1797943586/content/v2-layout.html`. Columns `0.95fr 1.1fr 1fr 1fr`, rows `1.2fr 1fr 1fr .42fr`.
    - Left column: `.v2-index` (rows 1 to 3) and the careers tile (row 4).
    - Tile field (columns 2 to 4): asteroid 1/2/3/3, verse 1/3/2/5, countdown 2/3/3/4, missions 2/4/3/5, orbit 3/2/4/4, operations 3/4/4/5, telemetry 4/2/5/5.
    - The index column lists `INDEX` as links, with `aria-current="page"` on `sectionOf(path)`. Its foot holds `<a href="/credits">Credits</a>` and `<a href="/portal" data-clue="portal-entry">Staff</a>`.
    - Every tile is `<a class="v2-tile" href=… data-tile=…>` with a label row. In this task the tiles hold static text placeholders built from real data: mission names from the collection, `STAGES` titles, `ROLES.length` open roles, `HERO_LINES`. Live behaviour comes in Task 6.
    - Tile targets: asteroid and missions go to `/v2/missions`; verse goes to `/v2/about`; countdown and orbit go to `/v2/voyage`; operations and telemetry go to `/v2/operations`; careers goes to `/v2/careers`.
    - The window slot is positioned absolutely over the tile field (columns 2 to 4, all rows). When `open` is true, the field gets `inert` and `aria-hidden="true"`.
  - `Window.astro` Props: `{ crumbs: string[]; back?: { href: string; label: string }; status: string; close?: string }` (default `close = '/v2'`). It renders a `role="dialog"` and `aria-labelledby` region with `view-transition-name: v2-window`, containing:
    - a title bar with `SYS / ` plus the crumbs joined with ` / `, an optional back link and `<a class="v2-close" href={close} aria-label="Close window">X</a>`
    - `<div class="v2-window-body" data-scroller tabindex="0">` holding the slot
    - a status line with `status` (the window's path, for example `/v2/careers`) and `ESC CLOSE`
  - View transition CSS (in V2Base):
    - root old and new: `animation: none`
    - `::view-transition-new(v2-window)` on open: a 380 ms stepped wipe from the right (`clip-path: inset(0 0 0 100%)` to `inset(0)`, `steps(12)`)
    - `::view-transition-old(v2-window)` on close: the reverse
    - window to window: a 150 ms crossfade
    - all of it disabled under `html.reduced` and `prefers-reduced-motion`
  - `v2-desktop.ts`:
    - A click on `.v2-tile` with no modifier keys and `button === 0`, outside `html.reduced`: `preventDefault`, restart the `.hit` class (450 ms flash plus cyan `var(--scan)` sweep, as in the mockup) and `.active`, then `location.assign(href)` after 300 ms. A second tile click within that delay cancels the first timer.
    - `keydown` Escape, when `.v2-close` exists and the event target is not an `input`, `textarea`, `select` or contenteditable: `.v2-close.click()`.
  - `/v2/careers` renders `<V2Base title="Careers"><Desktop open><Window crumbs={['CAREERS']} status="/v2/careers"><CareersContent base="/v2" /><CorporateClosing base="/v2" /></Window></Desktop></V2Base>`.
  - Inside `.v2-window-body`, section components keep their own styles. Override only `.wrap` gutters to the window's padding.

- [ ] **Step 1: Write the failing e2e tests** in `tests/e2e/v2.spec.ts` (viewport 1440×900 unless stated; collect `pageerror`s and expect none):
  - `desktop does not scroll`: for each of `V2_ROUTES`, `document.documentElement.scrollHeight <= innerHeight` and `meta[name=robots]` content `noindex, nofollow`.
  - `index column lists the five sections and the staff clue`: on `/v2`, `.v2-index a[href^="/v2/"]` has count 5, `a[data-clue="portal-entry"]` and `a[href="/credits"]` are visible, and `[role=dialog]` has count 0.
  - `careers tile opens the careers window`: click `[data-tile=careers]`, expect URL `/v2/careers`, the dialog visible with text `SYS / CAREERS`, the index link Careers with `aria-current="page"`, `[data-clue="crew-phrase"]` attached and the text `Mankind was not made to stay home.` visible.
  - `window body scrolls, document does not`: on `/v2/careers`, `.v2-window-body` scrollHeight > clientHeight. After `mouse.wheel(0, 2000)` over it, its `scrollTop > 0` and `window.scrollY === 0`.
  - `Esc and X close the window`: on `/v2/careers`, press Escape and expect URL `/v2`. Go to `/v2/careers`, click `.v2-close`, expect `/v2`.
  - `back steps out of a window`: `/v2`, click the careers tile, `goBack()`, expect `/v2`.
  - `toggle maps v2 to v1`: on `/v2/careers`, `[data-v2-toggle]` has href `/careers`.
  - Review Focus 1, `modifier-click is left to the browser`: on `/v2`, `click('[data-tile=careers]', { modifiers: ['Control'] })`. The tile never gets `.hit`, and the page URL stays `/v2`.
  - Review Focus 2, `last tile click wins`: on `/v2`, click `[data-tile=careers]` then `[data-tile=missions]` within 100 ms, wait for navigation, expect URL `/v2/missions`. Until Task 5 that route 404s, so assert the URL only.
  - Review Focus 3, `Esc without a window does nothing`: on `/v2`, press Escape, wait 500 ms, expect URL `/v2`.
  - Review Focus 5, `small screens scroll the page instead`: at 375×800 and 1024×700, for each of `V2_ROUTES`, `scrollWidth <= innerWidth`. On `/v2/careers`, `[data-clue="crew-phrase"]` can be scrolled into view (`scrollIntoViewIfNeeded` then `toBeInViewport`).
  - `reduced motion opens without the flash`: with `reducedMotion: 'reduce'`, click the careers tile. URL `/v2/careers` is reached, and the tile never had `.hit` (record it with a MutationObserver injected before the click).
  - `text floor`: on `/v2/careers`, every element matching `.v2-tile, .v2-index a, .v2-window [class*=status], .v2-window [class*=bar]` has computed `font-size >= 11px`.
  - `no JS still opens windows`: with `javaScriptEnabled: false`, `/v2/careers` shows the dialog and `[data-clue="crew-phrase"]`.
- [ ] **Step 2: Run** `npm run build && npx playwright test v2`. Expected: FAIL (404s).
- [ ] **Step 3: Implement** V2Base, Desktop, Window, v2-desktop.ts and the two pages.
- [ ] **Step 4: Run** `npm run build && npx playwright test v2 v1-baseline shell`. Expected: all pass.
- [ ] **Step 5: Check by eye** on the preview at 1440×900: open and close a window, and confirm the wipe and the tile flash match the mockup's feel.
- [ ] **Step 6: Commit** the new files plus `tests/e2e/routes.ts` and `tests/e2e/v2.spec.ts`: `git commit -m "feat(v2): desktop shell, window chrome, careers window"`

---

### Task 5: About, Missions, mission detail and Voyage windows

**Files:**
- Create: `src/pages/v2/about.astro`, `src/pages/v2/missions/index.astro`, `src/pages/v2/missions/[id].astro`, `src/pages/v2/voyage.astro`
- Modify: `tests/e2e/routes.ts` (`V2_ROUTES` gains `/v2/about`, `/v2/missions`, `/v2/missions/ryugu`, `/v2/missions/bennu`, `/v2/voyage`), `tests/e2e/v2.spec.ts`

**Interfaces:**
- Consumes: Desktop, Window (Task 4); VisionContent, MissionsList, MissionDetail (Task 2); `SurveyGrid`, `OrbitDiagram`, `HudReadout` (existing).
- Windows:
  - **About:** crumbs `['ABOUT']`, body `<VisionContent base="/v2" />`.
  - **Missions:** crumbs `['MISSIONS']`, body `<MissionsList base="/v2" />` followed by `<SurveyGrid />` (the survey grid's v2 home, per the spec).
  - **Mission detail:** `getStaticPaths` from the missions collection, crumbs `['MISSIONS', m.name.toUpperCase()]`, `back={{ href: '/v2/missions', label: 'Missions' }}`, `close="/v2"`, body `<MissionDetail mission={mission} base="/v2" />`.
  - **Voyage:** crumbs `['VOYAGE 2030']`. The body is the countdown HUD (same `id="hud-countdown"` ticking script as `corporate.astro`, moved into a small `src/components/CountdownHud.astro` that corporate.astro also uses), then `<OrbitDiagram />` at full window width. This is the content of `/corporate`'s closing band. v1 has no voyage timeline, so the mockup's "timeline" is dropped: same content as v1.

- [ ] **Step 1: Write the failing tests** in `v2.spec.ts`:
  - `every window opens from its index row`: for each `INDEX` row, click it on `/v2`, then expect its URL, the dialog crumb text and `aria-current="page"` on that row.
  - `missions nest with a back step`: on `/v2/missions`, `a[href="/v2/missions/ryugu"]` exists (MissionBlock in v2 mode). Click it. Crumb `SYS / MISSIONS / 162173 RYUGU`. The back link goes to `/v2/missions`. `.mission-asteroid` reaches `data-state="live"` (timeout 15 s). `[data-clue="crew-target"]` is attached for the mission with `order === 1`, matching v1's rule.
  - `one WebGL view at a time`: on `/v2/missions/ryugu`, `document.querySelectorAll('canvas')` that have a WebGL context number at most 1. Count canvases inside `.v2-window` plus `.v2-asteroid-tile canvas`. The tile has none while a window is open.
  - `v2 links stay in v2`: on `/v2/about`, the "See the open roles" link has href `/v2/careers`, and "Take the Recital" has href `/recital`.
  - `voyage window ticks`: on `/v2/voyage`, `#hud-countdown` text changes within 2 s.
  - The desktop-no-scroll and small-screen tests from Task 4 now cover the new `V2_ROUTES` automatically.
- [ ] **Step 2: Run** `npm run build && npx playwright test v2`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement** the four pages and `CountdownHud.astro`.
- [ ] **Step 4: Run** `npm run build && npx playwright test v2 v1-baseline`. Expected: all pass.
- [ ] **Step 5: Commit** `git commit -m "feat(v2): about, missions, mission detail and voyage windows"`

---

### Task 6: Live tiles

**Files:**
- Create: `src/components/v2/tiles/AsteroidTile.astro`, `CountdownTile.astro`, `VerseTile.astro`, `OrbitTile.astro`, `TelemetryTile.astro`
- Modify: `src/components/v2/Desktop.astro` (replace the placeholders)
- Test: `tests/e2e/v2.spec.ts`

**Interfaces:**
- Consumes: `startMissionAsteroid(stage, url)` from `src/scripts/mission-asteroid.ts`, and the Ryugu model and still from the missions collection entry with `order === 1`. Also `countdown()`, `HERO_LINES` and `startTypewriter` (`src/scripts/typewriter.ts`).
- Tiles:
  - **AsteroidTile** Props `{ held: boolean }`. It renders the same markup as `MissionAsteroid` inside `.v2-asteroid-tile`, but starts the scene only when `held` is false. Desktop passes `held={open}`. Held shows the still.
  - **CountdownTile:** `T-<days>D` large, `HH:MM:SS` small, ticking every second, and `DEPARTED` when `departed`.
  - **VerseTile:** cycles `HERO_LINES` with `startTypewriter`. Under reduced motion it shows all lines static.
  - **OrbitTile:** a small SVG with Helios at the centre, Terra and the target on ellipses, moved by SMIL `animateMotion` (no JS), Terra 12 s and the target 30 s. Labels `HELIOS` and `TERRA`.
  - **TelemetryTile:** about 80 SVG bars animated with one CSS `scaleY` keyframe and staggered negative `animation-delay`. No per-frame JS. Static under reduced motion.
  - Every tile keeps its `<a class="v2-tile">` wrapper and target from Task 4.

- [ ] **Step 1: Write the failing tests:**
  - `grid asteroid runs only with no window`: on `/v2`, `.v2-asteroid-tile .mission-asteroid` reaches `data-state="live"` with 1 canvas. On `/v2/careers` it has 0 canvases and `data-state="static"`.
  - `countdown tile ticks`: on `/v2`, `[data-tile=countdown]` text changes within 2 s.
  - `tiles are still under reduced motion`: with reduced motion on `/v2`, `[data-tile=telemetry] rect` computed `animation-name` is `none`, and the verse tile shows all of `HERO_LINES`.
- [ ] **Step 2: Run** `npm run build && npx playwright test v2`. Expected: FAIL.
- [ ] **Step 3: Implement** the five tiles.
- [ ] **Step 4: Run** `npm run build && npx playwright test v2 v1-baseline`. Expected: all pass.
- [ ] **Step 5: Commit** `git commit -m "feat(v2): live tiles"`

---

### Task 7: Operations window with the live Bennu scroll story

**Files:**
- Create: `src/pages/v2/operations.astro`
- Modify: `src/scripts/operations-page.ts`, `tests/e2e/routes.ts` (`V2_ROUTES` gains `/v2/operations`), `tests/e2e/v2.spec.ts`

**Interfaces:**
- Consumes: OperationsContent (Task 2), Window (Task 4).
- `operations-page.ts` change: `const scroller = story.closest<HTMLElement>('[data-scroller]')`. When it exists:
  - listen for `scroll` on it instead of `window`
  - compute `mid` as `scroller.getBoundingClientRect().top + scroller.clientHeight / 2`
  - observe `story` with `IntersectionObserver({ root: scroller, rootMargin: '600px 0px' })`

  Without a scroller, the behaviour is exactly as today (v1). In OperationsContent, the sticky stage rail and scene keep working because sticky resolves against the nearest scroll container, which is the window body. Check by eye that `--rail-h` is still right.
- The window has crumbs `['OPERATIONS']` and body `<OperationsContent base="/v2" />`.

- [ ] **Step 1: Write the failing tests:**
  - `operations window maps its own scroll to the stage rail`: on `/v2/operations`, scroll `.v2-window-body` until the third `.stage-doc` top passes the body's middle. `.stage-rail a[aria-current="step"]` is the third link, and `window.scrollY` stays 0.
  - `operations scene goes live inside the window`: `#ops-scene` reaches its live state (same attribute and timeout as `tests/e2e/operations.spec.ts` uses).
  - The existing `tests/e2e/operations.spec.ts` must still pass unchanged (v1 guard).
- [ ] **Step 2: Run** `npm run build && npx playwright test v2 operations`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement** the scroller support and the page.
- [ ] **Step 4: Run** `npm run build && npx playwright test`. Expected: the full suite passes, including `v1-baseline`.
- [ ] **Step 5: Delete** `tests/e2e/v1-baseline.spec.ts` and its snapshots (from Task 2 Step 8). Commit them together with the page: `git commit -m "feat(v2): operations window with the scroll-driven Bennu scene"`

---

### Task 8: Verify, measure, hand back

- [ ] **Step 1: Run the full check:** `npm run check && npm test && npm run build && npx playwright test`. Expected: 0 errors, all pass.
- [ ] **Step 2: Measure GPU cost** of `/v2` against `/corporate` with the Playwright plus CDP `SystemInfo.getProcessInfo` method (memory "Headless render cost"). Record GPU-process CPU time over 10 s idle for each. Expected: `/v2` at most `/corporate`'s figure plus 20%. If it's over, find the tile responsible by disabling tiles one at a time with injected CSS.
- [ ] **Step 3: Scan** with `grep -rn "·" src/components/v2 src/pages/v2 src/components/sections src/lib/v2.ts`. Expected: no output.
- [ ] **Step 4: Confirm** `git status` shows `src/pages/index.astro` still modified and unstaged, and nothing else left over.
- [ ] **Step 5:** Report to the user: the `/v2` URL on the preview, the GPU numbers, and how to switch the toggle on (`V2_PUBLIC = true` in `src/lib/v2.ts`). Don't deploy or push without asking.
