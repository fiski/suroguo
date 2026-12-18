# /operations — Opening Bennu: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A public `/operations` page that walks through opening a mine on Bennu in five stage documents beside a pinned live 3D Bennu, with cinematic lines between stages, role sign-up links, a home teaser and a header link.

**Architecture:** Same Astro static site. Page content (stages, dots, roles, lines, facts) is typed data in `src/lib/operations.ts`; the active-stage rule is a pure function. Stage documents, dot grids and cinematic lines are Astro components that render complete, readable HTML. A client scene script (`src/scripts/operations-scene.ts`) mirrors the hero's machinery (loader, still fallback, pause, reduced-motion still, context loss) and exposes `setStage` / `setMoment`; a small page script maps scroll (IntersectionObserver) to those calls. The NASA model is prepared in Blender with the existing bake tooling.

**Tech Stack:** Astro 5, TypeScript, three.js, anime.js v4, Vitest, Playwright, Blender 5.2 (Windows, headless via blender-agent-skills `run_in_blender.py` incl. `--tool bake_maps`), Pillow.

**Spec:** `docs/superpowers/specs/2026-12-18-operations-page-design.md` (builds on the redesign and hero specs). Read it; its tables hold the exact copy and numbers.

## Global Constraints

- Every stage's words, numbers and links are plain HTML, readable with JS off, before 3D loads and under reduced motion.
- Native scrolling only; no scroll-jacking or snap.
- No neon, glow, glitch, pulsing. Lines are 1px.
- Bennu model ≲ 500 KB; three.js only on `/` and `/operations`.
- Works at 375px with no horizontal scroll; under reduced motion no scroll-driven changes, dots drawn filled, cinematic lines complete.
- WebGL missing, model failure or context loss → the still image, no console errors. Loop pauses off-screen / tab hidden.
- No stay length or return promise anywhere on the page (no "years on station", "come home", "return to Earth").
- Roles used: only those in `src/lib/roles.ts` whose `place` is "Bennu surface station" or "Voyage 2030". Role places are not shown.
- Stage titles, in order: `Survey`, `Landing`, `Extraction`, `Processing`, `Depot`.
- Verify: `source .superpowers/env.sh && npm test && npm run build && npm run test:e2e`; `npx tsc --noEmit` (only the pre-existing `playwright.config.ts` error allowed). Commit after each task.

## Review Focus

1. **Fast scrolling or jumping via anchor/back-forward** → the scene ends on the stage matching the viewport, never a stale one. Test in Task 5 (jump with `scrollTo`).
2. **Model still loading while the visitor is already at stage 4** → when the scene goes live it starts at the current stage, not stage 1. Test in Task 5.
3. **Resizing / rotating between wide and tall layouts on the page** → sticky slot and scene reframe, no horizontal scroll, no errors. Test in Task 5.
4. **Cinematic line partly visible at the same time as a stage document** → the scene shows the moment only while the line's band covers the viewport middle; the dim never sticks after the line leaves. Test in Task 5.
5. **Reduced motion or JS off on a phone** → the still sits in the sticky slot and never covers text. Test in Task 3/5 (`nojs` and reduced checks at 375px).

---

### Task 0: Commit design and plan

- [ ] **Step 1:** `git add docs/superpowers/specs/2026-12-18-operations-page-design.md docs/superpowers/plans/2026-12-18-operations-page.md && git commit -m "docs: operations page design and plan"`.

---

### Task 1: Bennu web model and credit

**Files:**
- Create (outside repo): `~/Developer/Blender/scripts/bennu/01_prepare.py`, `~/Developer/Blender/scripts/bennu/02_export.py`
- Create: `public/models/bennu.glb`
- Modify: `src/scripts/asteroid-model.ts` (add `BENNU_MODEL`), `src/pages/credits.astro`
- Test: `tests/e2e/front.spec.ts` (credits)

**Interfaces:**
- Produces: `export const BENNU_MODEL = '/models/bennu.glb'` in `asteroid-model.ts`. The GLB: one mesh, centred, largest extent 2 units, **spin axis (shortest principal axis) = glTF Y**, ~24k triangles, UVs, material with near-black base colour (≈ 0.045), `normalTexture`, `occlusionTexture` (both 1024² WebP after shrinking), Draco, ≲ 500 KB.

- [ ] **Step 1: Failing test** in `front.spec.ts` "credits": `await expect(page.locator('main')).toContainText('Operations page asteroid (3D model of 101955 Bennu)');` → build + run → FAIL.
- [ ] **Step 2:** Add the credit line to `credits.astro`: dt `Operations page asteroid (3D model of 101955 Bennu)`, dd `NASA/Goddard/University of Arizona (OSIRIS-REx)`. Run → PASS.
- [ ] **Step 3: `01_prepare.py`** (pattern: `~/Developer/Blender/scripts/oumuamua/01_prepare.py`): import `assets-src/bennu/bennu_OLA_v21_PTM_very-high.glb` (17.9M triangles; expect a slow import), apply transforms, align principal axes so the **shortest → Blender Z** (glTF Y-up), the other two on X/Y, scale largest extent to 2, centre; keep as `bennu_high`; copy, decimate to 24k as `bennu_low`; **Smart UV Project** on `bennu_low` (island margin ~0.003); save `~/Developer/Blender/out/bennu/matched.blend`. Print JSON (tris, extents).
- [ ] **Step 4: Bake** with `run_in_blender.py --blend matched.blend --tool bake_maps -- --low bennu_low --high bennu_high --maps normal ao --res 512 --samples 8 --margin-px 4 --out //test_maps`; look at both images (no black holes, AO not uniform). Then `--res 2048 --samples 32 --margin-px 16 --out //maps`.
- [ ] **Step 5: `02_export.py`**: remove `bennu_high`; material on `bennu_low`: Principled base colour (0.045, 0.043, 0.042), roughness 0.95, normal map (Non-Color) via Normal Map node, AO image into a "glTF Material Output" node group's Occlusion input (create the group if absent, as the glTF exporter expects); export GLB with Draco + WebP (same exporter settings as `oumuamua/02_export.py`); then `python3 -I ~/Developer/Blender/scripts/asteroid_library/02_glb_textures.py 1024 ~/Developer/Blender/out/bennu/bennu.glb`. Expected: GLB has `normalTexture` and `occlusionTexture`, ≤ 500 KB, POSITION extent Y smallest.
- [ ] **Step 6:** Copy to `public/models/bennu.glb`; add `BENNU_MODEL` export. Commit `feat: NASA Bennu web model and credit` (body: Blender script paths and commands).

---

### Task 2: Page content data and the active-stage rule

**Files:**
- Create: `src/lib/operations.ts`
- Test: `tests/unit/operations.test.ts`

**Interfaces:**
- Produces:
  - `export interface Stage { id: 'survey' | 'landing' | 'extraction' | 'processing' | 'depot'; n: string; title: string; sentence: string; dots: { total: number; filled: number; label: string }; spec: { label: string; value: string }[]; roles: string[] }`
  - `export const STAGES: readonly Stage[]` — the spec's table, exact titles/sentences/numbers; `n` = `'01'..'05'`; `spec` two rows each (builder's wording, facts from the spec); `roles` = role ids.
  - `export const LINES: readonly string[]` — the four cinematic lines from the spec, in order (line i sits between stage i and i+1).
  - `export const FACTS: readonly { label: string; value: string }[]` — `Diameter 490 m`, `Mass 7.3 × 10⁷ t`, `Crew 48`, `Departs 01.09.2030`.
  - `export function activeStage(tops: readonly number[], mid: number): number` — index of the last stage whose top ≤ `mid`; `0` if none has reached it yet (the scene shows stage 1 before the first document arrives).

- [ ] **Step 1: Failing tests**:

```ts
expect(STAGES.map((s) => s.title)).toEqual(['Survey', 'Landing', 'Extraction', 'Processing', 'Depot']);
expect(STAGES.map((s) => s.n)).toEqual(['01', '02', '03', '04', '05']);
for (const s of STAGES) {
  expect(s.dots.filled).toBeLessThanOrEqual(s.dots.total);
  expect(s.roles.length).toBeGreaterThan(0);
  for (const id of s.roles) {
    const r = ROLES.find((x) => x.id === id);
    expect(r, id).toBeTruthy();
    expect(['Bennu surface station', 'Voyage 2030']).toContain(r!.place);
  }
}
expect(STAGES[2].dots).toMatchObject({ total: 100, filled: 82 });
expect(LINES).toHaveLength(4);
const all = JSON.stringify({ STAGES, LINES, FACTS }).toLowerCase();
for (const banned of ['years on station', 'come home', 'return to earth']) expect(all).not.toContain(banned);
expect(activeStage([100, 900, 1700, 2500, 3300], 50)).toBe(0);
expect(activeStage([100, 900, 1700, 2500, 3300], 950)).toBe(1);
expect(activeStage([-3000, -2200, -1400, -600, 200], 450)).toBe(4);
```

- [ ] **Step 2:** `npm test` → FAIL (module missing). **Step 3:** Implement. **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: operations page content and active-stage rule`.

---

### Task 3: The page, readable without 3D

**Files:**
- Create: `src/pages/operations.astro`, `src/components/StageDoc.astro`, `src/components/DotGrid.astro`, `src/components/CinematicLine.astro`, `src/components/OperationsScene.astro` (markup + still only in this task; script in Task 5)
- Modify: `src/components/Header.astro` (add `{ href: '/operations', label: 'Operations' }` between Missions and Careers), `tests/e2e/routes.ts` (add `'/operations'`)
- Test: `tests/e2e/operations.spec.ts` (new), `tests/e2e/shell.spec.ts`, `tests/e2e/nojs.spec.ts`

**Interfaces:**
- Consumes: `STAGES`, `LINES`, `FACTS` (Task 2); `ROLES`; `Seal`, `SectionHeader`.
- Produces:
  - `<DotGrid total filled label />` → `<figure class="dots" data-dots>` with `total` `<span class="dot">` (the first `filled` have class `on`) and `<figcaption class="label">{label}</figcaption>`; dots are 1px rings, `.on` filled `--fg`.
  - `<StageDoc stage={Stage} />` → `<article class="stage-doc" id={stage.id} data-stage={index}>` with `<p class="label">{n} / {title}</p>` + 1px rule, `<h2>{title}</h2>`, `<p>{sentence}</p>`, `DotGrid`, a `dl` of `spec`, and "Who does this" with links `<a href="/apply?role={id}">Sign up as {role.title}</a>`.
  - `<CinematicLine text index />` → `<section class="moment" data-moment={index}><p class="moment-line">{text}</p></section>` (≈ 70svh band, centred, full width).
  - `<OperationsScene />` → `<div id="ops-scene" class="stage" data-state="static">` containing `<img class="still" src="/images/bennu-still.webp" alt="" aria-hidden="true">` and `<div class="labels" aria-hidden="true">`; `role="img"` with an aria-label describing Bennu.
  - Page layout: intro (`h1` "Opening Bennu", lede, `FACTS` row), story section `.story` = two-column grid (documents left ~45%, `.scene-slot` right ~55% `position: sticky; top: 0; height: 100svh`) with moments as full-width bands **over** the sticky slot (`.moment` spans both columns, `position: relative; z-index: 2`); on the tall layout (`(max-width: 48rem), (orientation: portrait)`) the slot is sticky at the top, `height: 45svh`, documents full width beneath. Close: `h2` "Your place is on the station.", button "Join the journey" → `/apply`, `<Seal text="SUROGUO MINING CORPORATION · FOR MANKIND · " />`.
  - Until Task 7, `public/images/bennu-still.webp` may be a placeholder copied from a quick reduced-motion screenshot; Task 7 regenerates it.

- [ ] **Step 1: Failing tests** in `operations.spec.ts`:

```ts
test('page tells the five stages in order with dots and role links', async ({ page }) => {
  await page.goto('/operations');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Opening Bennu');
  await expect(page.locator('.stage-doc h2')).toHaveText(['Survey', 'Landing', 'Extraction', 'Processing', 'Depot']);
  for (const doc of await page.locator('.stage-doc').all()) {
    await expect(doc.locator('.dots .dot').first()).toBeVisible();
    expect(await doc.locator('a[href^="/apply?role="]').count()).toBeGreaterThan(0);
  }
  await expect(page.locator('#extraction .dots .dot')).toHaveCount(100);
  await expect(page.locator('#extraction .dots .dot.on')).toHaveCount(82);
  await expect(page.locator('.moment-line')).toHaveCount(4);
  await expect(page.getByRole('link', { name: 'Join the journey' })).toHaveAttribute('href', '/apply');
});
test('no stay length or return promise', async ({ page }) => {
  await page.goto('/operations');
  const text = (await page.locator('main').textContent())!.toLowerCase();
  for (const banned of ['years on station', 'come home', 'return to earth']) expect(text).not.toContain(banned);
});
test('the header links to operations', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Operations', exact: true })).toHaveAttribute('href', '/operations');
});
```

Add to `nojs.spec.ts`: on `/operations` with JS off, every `.stage-doc` is visible, `.moment-line` texts are complete (equal to `LINES`), `#ops-scene img.still` is visible, and at 375px the still's box doesn't overlap the first `.stage-doc h2` (compare bounding boxes). Extend `shell.spec.ts` "home has header nav" names with `'Operations'`.
- [ ] **Step 2:** Build + run → FAIL. **Step 3:** Implement. **Step 4:** Build + full e2e → PASS (phone no-scroll now covers `/operations`).
- [ ] **Step 5:** Screenshot `/operations` at 1440×900 and 375×800 (static); check DoT look: thin rules, dot rings, mono labels, generous space. Commit `feat: operations page with stage documents and dot grids`.

---

### Task 4: Home teaser and renumbering

**Files:**
- Create: `src/components/OperationsTeaser.astro`
- Modify: `src/pages/index.astro`
- Test: `tests/e2e/hero.spec.ts` (the "remaining sections are numbered" test)

**Interfaces:**
- Consumes: `STAGES` (Task 2).
- Produces: a section `.ops-teaser` after `.targets`: `SectionHeader index="01" label="Operations"`, one-line pitch (e.g. "From first survey to first fuel: how we open Bennu."), five tiny dot tracks (one row per stage: `n / title` + 12 dots with `round(filled/total*12)` on), link `See how we open Bennu →` to `/operations`. Survey becomes `02`, Join `03`.

- [ ] **Step 1:** Change the test to expect `[/01\s*\/\s*Operations/i, /02\s*\/\s*Survey/i, /03\s*\/\s*Join/i]` and add `await expect(page.locator('.ops-teaser a[href="/operations"]')).toBeVisible();` → FAIL.
- [ ] **Step 2:** Implement → full e2e PASS (the 80%-hero tests must still pass). Commit `feat: operations teaser on the home page`.

---

### Task 5: The live scene, driven by scroll

**Files:**
- Create: `src/scripts/operations-scene.ts`, `src/scripts/operations-page.ts`
- Modify: `src/components/OperationsScene.astro` (script), `src/pages/operations.astro` (page script, scene dim CSS)
- Test: `tests/e2e/operations.spec.ts`, `tests/e2e/hero.spec.ts` (three.js check)

**Interfaces:**
- Consumes: `BENNU_MODEL`, `loadAsteroid` (Task 1); `activeStage` (Task 2); DOM from Task 3.
- Produces:
  - `export interface OpsHandle { setStage(i: number): void; setMoment(on: boolean): void; stop(): void; readonly frame: number; readonly stage: number; readonly moment: boolean }`
  - `export async function startOperationsScene(stage: HTMLElement, labels: HTMLElement, initialStage: number): Promise<OpsHandle | null>` — same contract as the hero/survey scenes: `data-state` static/live/paused, still until live, pause off-screen/hidden, reduced motion = one frame `paused`, failure/context loss → `static` + still, no page errors. Starts at `initialStage`.
  - Scene per stage (spec table): 0 survey cell grid on the lit hemisphere; 1 station marker on the equatorial ridge + label `STATION · RIDGE`; 2 work point + faint plume + label `EXTRACTION · 412 t/day`; 3 fuel line off the station + label `H₂O → H₂ + O₂`; 4 camera eases back, Bennu smaller, dashed route arc + label `FUEL · TO EARTH ORBIT`. Effects ease in/out (expo-out, ≤ 900 ms) on stage change; slow rotation about the spin axis (Y); hero-like lighting (AgX, warm key behind-left, cold rim). Moment on: canvas wrapper gets `data-moment` (CSS dims to ~0.35 opacity), camera pushes in ~8% and the key light sweeps; off: eases back.
  - `operations-page.ts`: starts the scene when `.story` is within 600px of the viewport; on scroll/resize (rAF-throttled) computes `activeStage(docTops, innerHeight / 2)` and whether any `.moment` band covers the viewport middle, calls `setStage` / `setMoment`; exposes the handle as `window.suroguoOps` for tests.

- [ ] **Step 1: Failing tests** in `operations.spec.ts`:

```ts
const ops = (page: Page) => page.evaluate(() => { const h = (window as any).suroguoOps; return h && { stage: h.stage, moment: h.moment, frame: h.frame }; });
test('scene goes live and follows the stages', async ({ page }) => {
  await page.goto('/operations');
  await page.locator('#survey').scrollIntoViewIfNeeded();
  await expect(page.locator('#ops-scene')).toHaveAttribute('data-state', 'live', { timeout: 15000 });
  for (const [id, i] of [['landing', 1], ['extraction', 2], ['processing', 3], ['depot', 4]] as const) {
    await page.locator(`#${id}`).evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await expect.poll(async () => (await ops(page))?.stage).toBe(i);
  }
});
test('a cinematic line in the middle sets the moment and dims the scene, and it clears after', async ({ page }) => {
  await page.goto('/operations');
  await page.locator('[data-moment="0"]').evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await expect.poll(async () => (await ops(page))?.moment).toBe(true);
  await page.locator('#landing').evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await expect.poll(async () => (await ops(page))?.moment).toBe(false);
});
test('jumping straight to a late stage before 3D is up starts the scene there', async ({ page }) => {
  await page.route('**/models/bennu.glb', async (r) => { await new Promise((f) => setTimeout(f, 2500)); await r.continue(); });
  await page.goto('/operations#processing');
  await expect(page.locator('#ops-scene')).toHaveAttribute('data-state', 'live', { timeout: 15000 });
  expect((await ops(page))!.stage).toBe(3);
});
test('model failure keeps the still, no page errors', async ({ page }) => { /* route abort; still visible; data-state static; errors [] */ });
test('reduced motion: one frame, stage changes redraw once each, no moment dim', async ({ page }) => { /* emulate reduce; paused; frame count stable while idle */ });
test('pauses off-screen', async ({ page }) => { /* scroll to footer → data-state paused */ });
test('resize between wide and tall keeps working', async ({ page }) => { /* live at 1440, set 390x844, no errors, scrollWidth ≤ 390 */ });
```

Fill in the three stubbed bodies following the hero tests' patterns (`page.on('pageerror')`, `toHaveAttribute('data-state', …)`). In `hero.spec.ts` "three.js loads on the home page only": keep `/missions` empty and add the same assertion for `/careers`.
- [ ] **Step 2:** Build + run → FAIL. **Step 3:** Implement. **Step 4:** Build + full e2e → PASS.
- [ ] **Step 5:** Look at it: screenshots at each stage (1440×900 and 375×800) and one mid-moment frame; effects are 1px/no-glow, labels legible, Bennu reads as Bennu (dark, bouldered spinning top). Commit `feat: live Bennu scene driven by the stages`.

---

### Task 6: Motion — dots fill and lines type in

**Files:**
- Modify: `src/scripts/motion.ts`, `src/styles/global.css`, `src/scripts/typewriter.ts`, `src/scripts/operations-page.ts`
- Test: `tests/e2e/operations.spec.ts`, `tests/e2e/motion.spec.ts`

**Interfaces:**
- Produces: `[data-dots]` — under `html.js:not(.reduced):not(.motion-off)` its `.dot.on` start dim (CSS) and fill in with an anime.js stagger (≤ 900 ms) the first time the figure enters the viewport (IntersectionObserver, like `[data-reveal]`). `export function typeIn(el: HTMLElement, text: string, ms?: number): Promise<void>` in `typewriter.ts` (types `text` into `el` once, using `typeFrames('', text)`); `operations-page.ts` types each `.moment-line` the first time its band enters, keeping a visually hidden full copy for screen readers or setting `aria-label` on the band.

- [ ] **Step 1: Failing tests:** with JS, after scrolling the extraction figure into view and waiting 1.5 s, `#extraction .dot.on` all have computed opacity `1`, and before scrolling the last one is not `1`; under reduced motion and with JS off, all `.dot.on` are opacity `1` at load and `.moment-line` texts equal `LINES` at load; with JS, a moment line scrolled into view ends equal to its `LINES` entry within 4 s; the band's accessible text equals the full line from the start.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** full suite PASS (existing motion tests too). Commit `feat: dots fill and cinematic lines type in on the operations page`.

---

### Task 7: Stills, docs, verification

**Files:**
- Modify: `scripts/render-hero-still.mjs` (add `/operations` shot → `public/images/bennu-still.webp`, scene at stage 0, reduced motion, hide `.labels`), `README.md`, `docs/superpowers/plans/2026-12-18-asteroid-hero.md` (tick step 4)

- [ ] **Step 1:** Add the shot (navigate to `BASE + 'operations'`, scroll `.story` into view, wait for `#ops-scene[data-state="paused"] canvas`), regenerate stills against a preview, look at `bennu-still.webp`.
- [ ] **Step 2:** README: the page, the Bennu model pipeline (scripts + commands), credits, how the stage/scene mapping works, the no-return-promise rule.
- [ ] **Step 3:** Full verification from Global Constraints → PASS; `ls -l public/models/bennu.glb` ≤ 500 KB. Commit `docs: operations page README and plan`.
