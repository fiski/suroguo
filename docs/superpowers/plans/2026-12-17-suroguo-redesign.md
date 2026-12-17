# Suroguo Front Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle the public Suroguo site into a quiet mission-control look with a live ASCII-rendered asteroid hero, move the fiction to 2027 / Voyage 2030 under the name Suroguo Mining Corporation, and give archive documents a technical-document look.

**Architecture:** Same Astro static site. Pure logic (ASCII mapping, grid sizing, countdown, document numbers) lives in `src/lib/` with Vitest tests. The hero is an Astro component that ships a static ASCII fallback in HTML; a client script lazy-loads three.js, renders the asteroid GLB into a tiny render target and rewrites the `<pre>` each frame. anime.js drives page motion from one script keyed on `data-*` attributes. The web asset and the static fallback come from Blender via the existing socket.

**Tech Stack:** Astro 5, TypeScript, three.js, anime.js v4, Vitest, Playwright, Blender 5.2 (socket at `localhost:9876`, `~/Developer/Blender/scripts/bl.py`).

**Spec:** `docs/superpowers/specs/2026-12-17-suroguo-redesign-design.md` (builds on `docs/superpowers/specs/2026-12-17-suroguo-site-design.md`). Read both.

## Global Constraints

- Public name: **Suroguo Mining Corporation**. "Suroguo Deep Resource Corporation" appears only in the lore, as a subsidiary.
- In-world present: **2027**. Voyage: **Voyage 2030**, departure **2030-09-01**. Footer year fixed: **© 2027**.
- Sign-up confirmation, exact: `Suroguo Mining Corporation thanks you for your heroic contribution to mankind and self-actualization.`
- Hero asteroid designation: `SURVEY TARGET 09 · CANDIDATE`. Not Bennu, no new mission entry.
- `/apply` keeps its route, `#apply-form`, `#apply-confirmation`, field names and `?role=` preselect.
- No neon, glow, scanlines or glitch effects. Lines are 1px. Olive accent sparingly; cyan only in the existing scan motif.
- Site works with JS off, at 375px width with no horizontal scroll, and under `prefers-reduced-motion` (no tumble, no scroll motion, no intro animation).
- Headline and sign-up button are in the HTML and visible before three.js loads; three.js is imported only on `/`.
- Web asteroid asset total (GLB + textures it needs) ≤ 1.5 MB.
- The front never links into `/portal/archive`; no fiction disclosure anywhere (existing tests enforce both).
- Browser tests on this machine: run `source .superpowers/env.sh` first, then `npm run build && npm run test:e2e`.
- Work on branch `redesign/front` created from `build/site`. Commit after each task.

## Review Focus

1. **WebGL unavailable or the GLB fails to load** → the static ASCII fallback stays, no console-breaking error, page fully usable. Test in Task 5.
2. **Resize / phone rotation** → the ASCII grid recomputes and never causes horizontal scroll at 375px. Test in Task 5.
3. **Webfont not loaded when the grid is measured** → measure character cell size after `document.fonts.ready`, so the asteroid isn't stretched. Covered by Task 5 Step 3 and its aspect test in Task 3.
4. **Countdown at or after departure** → shows `DEPARTED` / zeros, never negative numbers. Test in Task 3.
5. **Hero off-screen or tab hidden** → rendering loop stops (no frames drawn) and resumes on return. Test in Task 5.

---

### Task 0: Branch

- [ ] **Step 1:** `git switch -c redesign/front` from `build/site`; commit the redesign spec and this plan (`docs: add redesign spec and plan`).

---

### Task 1: Name, timeline shift, Voyage 2030, subsidiary

**Files:**
- Create: `scripts/shift-dates.mjs` (one-off, kept for reference)
- Modify: `src/content/missions/*.md`, `src/content/archive/*.md`, `src/pages/index.astro`, `src/pages/apply.astro`, `src/pages/careers.astro`, `src/lib/roles.ts`, `src/components/Footer.astro`, `src/layouts/Base.astro`, `README.md`
- Test: `tests/e2e/front.spec.ts`, `tests/e2e/shell.spec.ts`

**Interfaces:**
- Produces: mission event id `voyage-2030` (date `2030-09-01`, title `Voyage 2030 departs`) in `src/content/missions/bennu.md`.

- [ ] **Step 1: Update tests first.** In `front.spec.ts` "home hero": expect h1 `Voyage 2030`. Add to `shell.spec.ts`:

```ts
test('footer names the company and in-world year', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('footer')).toContainText('Suroguo Mining Corporation');
  await expect(page.locator('footer')).toContainText('© 2027');
  await expect(page.locator('body')).not.toContainText('Deep Resource');
});

test('bennu timeline has the 2030 departure', async ({ page }) => {
  await page.goto('/missions/bennu');
  await expect(page.locator('#voyage-2030')).toContainText('Voyage 2030 departs');
});
```

- [ ] **Step 2:** Build + run those tests → FAIL.
- [ ] **Step 3: `scripts/shift-dates.mjs`** — adds 5 years to every `date: "YYYY-MM-DD"` in `src/content/archive/*.md` and every timeline `date:` in `src/content/missions/*.md`, **except** Bennu event `voyage-2022`, which becomes id `voyage-2030`, date `2030-09-01`, title `Voyage 2030 departs`. Run it once.
- [ ] **Step 4: Copy edits by hand.** Replace every remaining `Voyage 2022` (grep `src`) with `Voyage 2030`; `water-philanthropy.md` "starting in 2024" → "starting in 2029"; `Footer.astro` `const year = 2027` and name `Suroguo Mining Corporation`; home eyebrow → `Suroguo Mining Corporation`; README name. In `water-philanthropy.md`, change the author's role or sign-off to name "Suroguo Deep Resource Corporation, a subsidiary of Suroguo Mining Corporation" (it is already `placeholder: true` or mark it so). Apply page line: `Voyage 2030 departs in September 2030.`
- [ ] **Step 5:** `npm test && npm run build && npm run test:e2e` → all PASS (the build's lore-link check proves no archive doc pointed at the old event id).
- [ ] **Step 6:** Commit `feat: rename to Suroguo Mining Corporation, move fiction to 2027 / Voyage 2030`.

---

### Task 2: Web asteroid asset and static ASCII fallback (Blender)

**Files:**
- Create: `~/Developer/Blender/scripts/asteroid_09/10_web_export.py`, `~/Developer/Blender/scripts/asteroid_09/11_ascii_fallback.py`
- Create (outputs): `public/models/asteroid.glb`, `src/assets/asteroid-ascii.txt`

**Interfaces:**
- Produces: `/models/asteroid.glb` — one mesh, UVs, material whose normal texture is the baked normal map at 1024², Draco-compressed; colour texture omitted. `src/assets/asteroid-ascii.txt` — 96 columns × 40 rows, characters from `RAMP` (Task 3), the hero at rest pose.

- [ ] **Step 1: `10_web_export.py`** (run with `python3 bl.py asteroid_09/10_web_export.py` from `~/Developer/Blender/scripts`): in scene `Asteroid_09`, duplicate `Asteroid_09_low`, give it a material with only the normal map (`A09_normal` scaled to 1024, Non-Color) on a Principled BSDF, export selection with `export_draco_mesh_compression_enable=True`, `export_image_format='JPEG'` is **not** allowed for normals — use `'AUTO'`; write to `\\wsl.localhost\Ubuntu\home\maximilian\Developer\Suroguo\public\models\asteroid.glb`; delete the duplicate. Return file size.
- [ ] **Step 2: Verify** `ls -l public/models/asteroid.glb` ≤ 1.5 MB. If over, drop the normal map to 512².
- [ ] **Step 3: `11_ascii_fallback.py`**: render the low mesh with the scene's key light, no world, Workbench or EEVEE, camera matching the hero framing (same as `A09_Camera`), at 96×(40×2) px grayscale — 2 px tall per row to correct for character cells being about twice as tall as wide; average pixel pairs per cell; map luminance 0–1 to `RAMP` (copy the exact string from Task 3); write rows joined with `\n` to `src/assets/asteroid-ascii.txt`.
- [ ] **Step 4: Verify** the file has 40 lines of 96 chars and looks like the asteroid (`cat` it).
- [ ] **Step 5:** Commit `feat: add web asteroid model and static ASCII fallback` (the Blender scripts live in the Blender folder, not this repo; note their paths in the commit body).

---

### Task 3: Pure logic — ASCII mapping, grid size, countdown, document numbers

**Files:**
- Create: `src/lib/ascii.ts`, `src/lib/countdown.ts`
- Modify: `src/lib/archive.ts` (add `docNumber`)
- Test: `tests/unit/ascii.test.ts`, `tests/unit/countdown.test.ts`, `tests/unit/archive.test.ts`

**Interfaces:**
- Produces:
  - `export const RAMP = ' .,:;~i?7ISd$'` (dark → bright)
  - `lumaToChar(l: number, ramp = RAMP): string` — `l` in 0..1, clamped
  - `frameToText(luma: ArrayLike<number>, cols: number, rows: number, ramp = RAMP): string` — row 0 is the **top** line; input is bottom-up (WebGL readPixels order), so rows are flipped; lines joined with `\n`
  - `gridSize(boxW: number, boxH: number, cellW: number, cellH: number, maxCols = 140): { cols: number; rows: number }`
  - `export const DEPARTURE = new Date('2030-09-01T00:00:00Z')`
  - `countdown(now: Date, target = DEPARTURE): { days: number; hours: number; minutes: number; seconds: number; departed: boolean }`
  - `docNumber(id: string, date: string): string` → `SMC-<year>-<4 digits>`, digits a stable hash of `id`

- [ ] **Step 1: Write failing tests**

```ts
// ascii.test.ts
expect(lumaToChar(0)).toBe(' ');
expect(lumaToChar(1)).toBe('$');
expect(lumaToChar(-2)).toBe(' '); expect(lumaToChar(9)).toBe('$');
expect(frameToText([0, 0, 1, 1], 2, 2)).toBe('$$\n  ');          // bottom-up input → flipped
expect(gridSize(960, 400, 8, 16)).toEqual({ cols: 120, rows: 25 });
expect(gridSize(5000, 400, 8, 16).cols).toBe(140);              // capped
expect(gridSize(0, 0, 8, 16)).toEqual({ cols: 1, rows: 1 });     // never zero
// countdown.test.ts
expect(countdown(new Date('2030-08-31T23:59:59Z'))).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 1, departed: false });
expect(countdown(new Date('2030-09-01T00:00:00Z')).departed).toBe(true);
expect(countdown(new Date('2031-01-01T00:00:00Z'))).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0, departed: true });
expect(countdown(new Date('2027-09-01T00:00:00Z')).days).toBe(1096);
// archive.test.ts
expect(docNumber('crew-welcome', '2027-01-10')).toMatch(/^SMC-2027-\d{4}$/);
expect(docNumber('crew-welcome', '2027-01-10')).toBe(docNumber('crew-welcome', '2027-01-10'));
expect(docNumber('a', '2027-01-01')).not.toBe(docNumber('b', '2027-01-01'));
```

- [ ] **Step 2:** `npm test` → FAIL (modules missing).
- [ ] **Step 3:** Implement the functions with the signatures above.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: add ASCII, countdown and document-number helpers`.

---

### Task 4: Visual system — tokens, components, header, footer

**Files:**
- Modify: `src/styles/tokens.css`, `src/styles/global.css`, `src/components/Header.astro`, `src/components/Footer.astro`
- Create: `src/components/HudReadout.astro`, `src/components/BracketFrame.astro`, `src/components/SectionHeader.astro`, `src/components/Seal.astro`
- Test: `tests/e2e/shell.spec.ts`

**Interfaces:**
- Produces:
  - tokens `--hair: rgba(236,235,232,0.22)`, `--hair-strong: rgba(236,235,232,0.5)`, `--track: 0.18em`
  - `<HudReadout items={{label: string; value: string; id?: string}[]} align?: 'left'|'right' />` → `<dl class="hud">`; each value is a `<dd data-type>` (typed in by Task 6); `id` lets scripts update a value
  - `<BracketFrame>` slot wrapper drawing four 1px corner brackets (CSS pseudo-elements, no images)
  - `<SectionHeader index="01" label="Mission" />` → `<p class="section-header">01 / Mission</p>` with a hairline rule after it (an inline SVG `<line data-draw>` for Task 6)
  - `<Seal text: string />` → circular SVG, text on a `textPath`, one dashed inner ring; `role="img"` with `aria-label={text}`
  - utility class `.hairline-grid` (faint 1px grid background via `linear-gradient`, `--hair` at ~0.35 opacity), `.label` (mono, uppercase, `--track` tracking, `--step--1`)

- [ ] **Step 1: Failing test** in `shell.spec.ts`: footer has ≥3 link columns `footer nav ul` count ≥ 3 and still `footer a[href="/credits"]`; header nav labels become `About`, `Missions`, `Careers`, `Sign up` (update the existing nav test to `Sign up`).
- [ ] **Step 2:** Build + run → FAIL.
- [ ] **Step 3:** Implement components and styles. Header: wordmark `SUROGUO` in heavier Plex Sans Condensed (500) with wide tracking; nav label `Sign up` → `/apply`. Footer: plain mono columns (`System`, `Missions`, `Company`) like the particle-site reference, the name line, `© 2027 Suroguo Mining Corporation`, credits link, and the existing hidden `Staff` clue link unchanged (grep `data-clue` to confirm it survives).
- [ ] **Step 4:** Build + `npm run test:e2e` → PASS (including phone-width no-scroll for all routes).
- [ ] **Step 5:** Commit `feat: add hairline HUD components and restyle header and footer`.

---

### Task 5: ASCII asteroid hero

**Files:**
- Create: `src/components/AsciiAsteroid.astro`, `src/scripts/ascii-asteroid.ts`
- Modify: `src/pages/index.astro`, `package.json` (add `three`, `@types/three`)
- Test: `tests/e2e/hero.spec.ts`, `tests/e2e/nojs.spec.ts`

**Interfaces:**
- Consumes: `RAMP`, `frameToText`, `gridSize` (Task 3); `countdown` (Task 3); `/models/asteroid.glb`, `src/assets/asteroid-ascii.txt` (Task 2); `HudReadout`, `BracketFrame` (Task 4).
- Produces:
  - DOM: `<pre id="ascii-asteroid" aria-hidden="true" data-state="static|live|paused">` containing the fallback text at build time; `role="img"` wrapper with `aria-label="ASCII rendering of survey target 09, an elongated cratered asteroid"`.
  - `startAsciiAsteroid(pre: HTMLPreElement): { setScroll(p: number): void; stop(): void } | null` — returns `null` (leaving the fallback) when WebGL is unavailable or the model fails to load.
  - Countdown readout element `#hud-countdown`, updated once per second from `countdown(new Date())`; shows `DEPARTED` when `departed`.

- [ ] **Step 1: Failing tests** `tests/e2e/hero.spec.ts`:

```ts
test('headline and sign-up visible before 3D loads', async ({ page }) => {
  await page.route('**/models/asteroid.glb', () => {}); // never resolves
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Voyage 2030' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Join the journey' })).toHaveAttribute('href', '/apply');
  await expect(page.locator('#ascii-asteroid')).toHaveAttribute('data-state', 'static');
});
test('goes live and animates', async ({ page }) => {
  await page.goto('/');
  const pre = page.locator('#ascii-asteroid');
  await expect(pre).toHaveAttribute('data-state', 'live', { timeout: 15000 });
  const a = await pre.textContent(); await page.waitForTimeout(600);
  expect(await pre.textContent()).not.toBe(a);
});
test('model failure keeps fallback', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/models/asteroid.glb', (r) => r.abort());
  await page.goto('/');
  await page.waitForTimeout(1500);
  await expect(page.locator('#ascii-asteroid')).toHaveAttribute('data-state', 'static');
  expect((await page.locator('#ascii-asteroid').textContent())!.trim().length).toBeGreaterThan(100);
  expect(errors).toEqual([]);
});
test('reduced motion: one still frame', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const pre = page.locator('#ascii-asteroid');
  await expect(pre).toHaveAttribute('data-state', 'paused', { timeout: 15000 });
  const a = await pre.textContent(); await page.waitForTimeout(800);
  expect(await pre.textContent()).toBe(a);
});
test('pauses off-screen', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#ascii-asteroid')).toHaveAttribute('data-state', 'live', { timeout: 15000 });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(page.locator('#ascii-asteroid')).toHaveAttribute('data-state', 'paused');
});
test('resize to phone keeps no horizontal scroll', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#ascii-asteroid')).toHaveAttribute('data-state', 'live', { timeout: 15000 });
  await page.setViewportSize({ width: 375, height: 800 });
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});
test('countdown shows days to departure', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#hud-countdown')).toHaveText(/T-\d+D \d{2}:\d{2}:\d{2}/);
});
```

Add `'/'` to the JS-off list in `nojs.spec.ts` with a separate test: the `#ascii-asteroid` text is non-empty and the h1 and `Join the journey` link are visible.

- [ ] **Step 2:** Build + run → FAIL.
- [ ] **Step 3: Implement.**
  - `AsciiAsteroid.astro`: imports the fallback with `?raw`, renders it in the `<pre>`, wraps in `BracketFrame`, includes the client script.
  - `ascii-asteroid.ts`: after `document.fonts.ready`, measure one character cell (hidden span in the same font) and call `gridSize` on the `<pre>`'s box; dynamic `import('three')` and `GLTFLoader` + `DRACOLoader` (decoder from `three/examples/jsm/libs/draco/` copied to `public/draco/` or the gstatic CDN path — pick one, keep it local if possible); `WebGLRenderer` with a `WebGLRenderTarget(cols, rows*2)`; one `DirectionalLight` raking from upper-left plus very dim ambient; `MeshStandardMaterial` with the GLB's normal map, roughness 1, colour white. Each frame: render to target, `readRenderTargetPixels`, average row pairs to luma, `frameToText`, set `pre.textContent`. Tumble ~0.08 rad/s about the long axis plus slow yaw; pointer position (normalised −1..1) eases the light direction ±25°. `IntersectionObserver` + `visibilitychange` set `data-state="paused"` and stop the loop. `ResizeObserver` recomputes the grid and reallocates the target. Reduced motion: render one frame, `data-state="paused"`, no loop. Any failure → `console.warn` once, return `null`, leave `data-state="static"`.
  - `index.astro` hero: replace the ʻOumuamua photo with `AsciiAsteroid`; HUD corners — top-left `HudReadout` (`DESIGNATION` = `SURVEY TARGET 09 · CANDIDATE`, `LENGTH` = `5.1 KM`, `STATUS` = `SURVEYED`), top-right (`RA 14h 29m 43s`, `DEC −62° 40′ 46″`, `T-MINUS` with `id: 'hud-countdown'`); eyebrow `Suroguo Mining Corporation`, h1 `Voyage 2030`, lede `Recruiting starts now.`, sub line unchanged, primary button `Join the journey` → `/apply`, ghost `Our missions`.
- [ ] **Step 4:** Build + `npm run test:e2e` → PASS. Also check that the `three` chunk is requested on `/` only: load `/missions` and assert no request URL contains `three` (add to `hero.spec.ts`).
- [ ] **Step 5:** Screenshot `/` at 1440×900 and 375×800 (`node .superpowers/shot.mjs …`) and look at them: the asteroid must read as a cratered rock, not noise. Tune ramp/light if not.
- [ ] **Step 6:** Commit `feat: live ASCII asteroid hero with static fallback`.

---

### Task 6: Motion (anime.js)

**Files:**
- Create: `src/scripts/motion.ts`
- Modify: `src/layouts/Base.astro` (include script; add `js` class to `<html>` inline before paint), `src/scripts/ascii-asteroid.ts` (accept scroll), `package.json` (add `animejs@^4`)
- Test: `tests/e2e/motion.spec.ts`

**Interfaces:**
- Consumes: `startAsciiAsteroid(...).setScroll` (Task 5); `data-draw` lines and `data-type` values (Task 4).
- Produces: attributes any page can use — `data-draw` (SVG line draws in), `data-type` (text types in), `data-count="<number>"` (number ticks up to its text), `data-reveal` (fades/rises in on scroll). Hidden initial states apply only under `html.js:not(.reduced)`.

- [ ] **Step 1: Failing tests**: (a) after load + 3 s, every `[data-reveal]` in viewport after scrolling through the page has computed opacity `1`; (b) with JS off, `[data-reveal]` elements have opacity `1` immediately; (c) under reduced motion, `[data-type]` text equals its final text right after `DOMContentLoaded`.
- [ ] **Step 2:** Build + run → FAIL.
- [ ] **Step 3: Implement** with anime.js v4: one `createTimeline()` on load (draw `[data-draw]` via `svg.createDrawable`, then `splitText` + `stagger` on `[data-type]`, then `[data-count]` from 0), `onScroll` for `[data-reveal]` and for the hero (`setScroll(progress)` rotates ≤ 0.6 rad and scales down ≤ 15%). All durations ≤ 900 ms. Under reduced motion add `html.reduced` and do nothing else.
- [ ] **Step 4:** Build + test → PASS; full e2e suite PASS.
- [ ] **Step 5:** Commit `feat: anime.js instrument-style motion`.

---

### Task 7: Restyle public pages and sign-up

**Files:**
- Modify: `src/pages/index.astro` (below the hero), `src/pages/missions/index.astro`, `src/pages/missions/[id].astro`, `src/components/MissionBlock.astro`, `src/components/Timeline.astro`, `src/pages/vision.astro`, `src/pages/careers.astro`, `src/pages/credits.astro`, `src/pages/apply.astro`
- Test: `tests/e2e/apply.spec.ts`, `tests/e2e/front.spec.ts`

**Interfaces:**
- Consumes: all Task 4 components; Task 6 attributes.

- [ ] **Step 1: Update tests first.** `apply.spec.ts`: the confirmation contains the exact Global Constraints line (replace both `under review` assertions); submit button found by `{ name: /sign up/i }` (both places). `front.spec.ts`: `/apply` h1 is `Join the journey`; `/vision` still `Our Mission & Vision` and `at any cost`; credits still lists ESO, NASA, JAXA.
- [ ] **Step 2:** Build + run → FAIL.
- [ ] **Step 3: Implement.**
  - Home sections get `SectionHeader` (`01 / Targets`, `02 / Survey`, `03 / Join`); MissionBlock images in `BracketFrame` with a `HudReadout` (label, value, crew, status from mission data); closing section adds `<Seal text="SUROGUO MINING CORPORATION · FOR MANKIND · " />` beside the button `Join Voyage 2030`.
  - `Timeline.astro`: Ceres-poster style — vertical hairline with tick marks and dates in mono on the left, event titles right; `li:target` keeps the olive highlight; keep each `li`'s `id`.
  - Vision: ʻOumuamua image moves here in a `BracketFrame` (so the ESO credit stays true); hairline rules between paragraphs.
  - Careers: role cards as framed rows with `HudReadout`-style meta; `data-role` and `/apply?role=` links unchanged.
  - Apply: h1 `Join the journey`; button `Sign up`; label/field names unchanged; confirmation shows only the exact Global Constraints line in a framed callout plus `Seal`.
  - **Hairline drawings:** `npm i @lucasmarkes/hairline`, render 3–4 candidates white-on-black. Use them on Vision and Careers only if strokes are ≤1.5px and drawn as technical figures; otherwise uninstall and draw 2–3 inline SVGs (drill head, survey probe) in the same 1px style. Note the choice in the commit message.
- [ ] **Step 4:** Build + full e2e → PASS. Screenshots of every front route at 1440 and 375; check no glows, consistent hairlines, nothing clipped.
- [ ] **Step 5:** Commit `feat: restyle public pages and sign-up flow`.

---

### Task 8: Archive document look

**Files:**
- Modify: `src/pages/portal/archive/[id].astro`, `src/components/PortalShell.astro` (only if shared styles need it)
- Test: `tests/e2e/portal.spec.ts`

**Interfaces:**
- Consumes: `docNumber` (Task 3), `BracketFrame` (Task 4).

- [ ] **Step 1: Failing test** in `portal.spec.ts`: after CREW login, a CREW document page shows text matching `/SMC-\d{4}-\d{4}/` in its header and still shows the "Public record" link test unchanged.
- [ ] **Step 2:** Build + run → FAIL.
- [ ] **Step 3: Implement** Tesla-poster/HUD header: top hairline rule with `docNumber` left and clearance tag right; a small mono meta block (date, from, mission, type) as a grid like the poster's corner block; title below; corner brackets around the body; page number-style footer rule `SUROGUO MINING CORPORATION · INTERNAL`. Locked/unlocked logic, `hidden` handling and `data-clearance` unchanged.
- [ ] **Step 4:** Build + full e2e → PASS (portal and walkthrough tests guard the clearance logic).
- [ ] **Step 5:** Commit `feat: technical-document look for archive records`.

---

### Task 9: Final verification and README

**Files:**
- Modify: `README.md`

- [ ] **Step 1:** README: new name, 2027/Voyage 2030 note, how to regenerate `public/models/asteroid.glb` and `src/assets/asteroid-ascii.txt` (the two Blender script paths and `python3 bl.py …`), and that the hero falls back to static ASCII.
- [ ] **Step 2:** `npm run check && npm test && npm run build && source .superpowers/env.sh && npm run test:e2e` → all PASS, zero `astro check` errors.
- [ ] **Step 3:** `du -sh dist/models dist/_astro` and confirm the model ≤ 1.5 MB and the `three` chunk is the only large JS file.
- [ ] **Step 4:** `grep -rn "Deep Resource" src` → only the lore mention; `grep -rn "2022" src/pages src/components src/lib` → nothing.
- [ ] **Step 5:** Commit `docs: README for redesign`.
