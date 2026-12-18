# Home Hero: The Long Asteroid — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the home hero into one huge, long, mostly shadowed asteroid on a rising diagonal, with a quiet bottom-left text block, a cycling typewriter line, an 80%-height hero, and the instrument readouts moved further down the page.

**Architecture:** Same Astro static site and the same live three.js hero (`src/scripts/hero-asteroid.ts`) with a still-image fallback. The stretched model is baked in Blender with the existing conversion scripts. Typewriter frame logic is a pure function in `src/lib/` with Vitest tests; a small client script drives it. Readouts reuse `HudReadout`. Browser behaviour is pinned with Playwright.

**Tech Stack:** Astro 5, TypeScript, three.js, anime.js v4, Vitest, Playwright, Blender 5.2 (Windows install, headless from WSL via the blender-agent-skills `run_in_blender.py`), Pillow.

**Spec:** `docs/superpowers/specs/2026-12-18-hero-asteroid-design.md` (builds on `docs/superpowers/specs/2026-12-17-suroguo-redesign-design.md`). Read both. Approved mood still: `assets-src/hero-mockups/A_portrait-page.jpg`.

## Global Constraints

- "Voyage 2030" and "Join the journey" are visible as soon as the HTML renders, with or without JS.
- No neon, glow, scanlines, glitch effects, pulsing/blinking elements. Lines are 1px.
- Works with JS off, at 375px width with no horizontal scroll, and under `prefers-reduced-motion` (no motion; one still, fully lit frame).
- three.js loads on `/` only. The render loop pauses when the hero is off-screen or the tab is hidden.
- WebGL missing, model failure or WebGL context loss → the still image shows, with no console errors.
- Hero model ≲ 400 KB by default; up to ~1 MB only if soft live (normal map to 2048² first, colour only if still needed), with before/after screenshots. Nothing above ~1 MB.
- Typewriter lines, exact, in order: `Recruiting starts now.` → `Forty-eight places.` → `One asteroid.` → `Leaving September 2030.`
- Sunrise: ~3 s, easing `cubic-bezier(0.19, 1, 0.22, 1)`, once per page load, only when the canvas is live before the still has appeared.
- Still fallback timeout: 2.5 s.
- The front never links into `/portal/archive`; no fiction disclosure.
- Verify with `source .superpowers/env.sh && npm test && npm run build && npm run test:e2e` and `npx tsc --noEmit` (`npm run check` crashes on every `.astro` file because of a pre-existing tooling fault; don't try to fix it here). `tsc` has one pre-existing error in `playwright.config.ts` (`process`); no new errors allowed.
- Commit after each task (Task 0 needs the owner's OK first).

## Review Focus

1. **3D arrives after the still has faded in (slow phone)** → still first, then the canvas fades in already lit; never a dark canvas over a lit still. Test in Task 5.
2. **Hero scrolled away or tab hidden during the sunrise** → the sunrise pauses with the loop and continues on return instead of having jumped to the end or restarted. Test in Task 5.
3. **Typewriter while the hero is off-screen or the tab is hidden** → it stops mid-cycle and resumes cleanly; no garbled or doubled text. Test in Task 4.
4. **Longest typewriter line at 375px** → stays on one line; the button never moves while lines cycle. Test in Task 4.
5. **Resizing or rotating between desktop and phone while live** → framing switches without errors, no horizontal scroll. Covered by the existing resize test plus a page-error assertion added in Task 5.

---

### Task 0: Baseline commit

The branch has uncommitted earlier hero work (`HeroAsteroid`, `SurveyGrid`, `OrbitDiagram`, `Starfield`, `asteroid-model.ts`, stills, A2 as `hero-asteroid.glb`, test and README edits) plus the new docs. Everything below builds on it.

- [ ] **Step 1:** Ask the owner for OK to commit the current working tree as a baseline. Don't add `assets-src/` (gitignored) or anything outside the repo.
- [ ] **Step 2:** Run the full verification from Global Constraints → all pass (78 e2e, 42 unit at the time of writing).
- [ ] **Step 3:** Commit `feat: live 3D hero and survey grid; A2 hero model; asteroid plans and hero spec`.

---

### Task 1: Stretched hero model (Blender)

**Files:**
- Modify: `~/Developer/Blender/scripts/asteroid_library/01_convert.py` (outside the repo)
- Output: `~/Developer/Blender/out/asteroid_library/hero.glb` → copied to `public/models/hero-asteroid.glb`

**Interfaces:**
- Produces: `public/models/hero-asteroid.glb` — one mesh, centred, longest side 2 units **before** the stretch; in glTF axes the long axis is **X**, the middle axis **Y (up)**, the shortest **Z**; long axis stretched ×1.75 (principal long:short ≈ 3.3–3.7); colour + normal maps 1024² WebP; Draco.

- [ ] **Step 1:** Add CLI args to `01_convert.py`, read from `sys.argv` after `--`: `--only <ids,comma-separated>` (replaces the `ONLY` env var, which doesn't reach Windows Blender). Add a job `("hero", <A2 source path>, "ASTEROID_LOW_POLY_2_")` with options `align=True, stretch=1.75`. For `align`, rotate the baked mesh so principal axes map Blender long→X, mid→Z, short→Y (glTF export turns Blender Z into Y-up), using the same SVD approach as `03_render_sheet.py`; then scale X by `stretch`, then re-centre on bounds. Record `stretch` in the JSONL line.
- [ ] **Step 2:** Run `python3 <run_in_blender.py> 01_convert.py -- --only hero`, then `python3 -I 02_glb_textures.py 1024 ../../out/asteroid_library/hero.glb`. Expected: `convert.jsonl` has a `hero` line with `long_to_short` between 3.3 and 3.7; `hero.glb` ≤ 400 KB.
- [ ] **Step 3:** `cp ~/Developer/Blender/out/asteroid_library/hero.glb public/models/hero-asteroid.glb`; `npm run build && npx playwright test tests/e2e/hero.spec.ts` → PASS (same tests, new asset).
- [ ] **Step 4:** Commit `feat: stretched hero asteroid model` (body: the Blender script path and the command used).

---

### Task 2: Hero layout — 80% height, header over the hero, one button

**Files:**
- Modify: `src/pages/index.astro` (hero markup + styles), `src/layouts/Base.astro`, `src/components/Header.astro`
- Test: `tests/e2e/hero.spec.ts`, `tests/e2e/front.spec.ts`

**Interfaces:**
- Produces: `Base` prop `overlayHeader?: boolean` → `Header` prop `overlay?: boolean`, which adds class `overlay` (absolute, transparent, full width, above the hero; wordmark, nav and hairline unchanged). Hero markup: `section.hero` > `div.hero-asteroid` (canvas box filling the hero) + `div.wrap.hero-text` containing `p.eyebrow.label`, `h1`, `p.lede` (Task 4 fills it), `a.button[href="/apply"]` "Join the journey". The `.hud-tl` / `.hud-tr` readouts, the "Our missions" button and `p.sub` are removed from the hero (Task 3 re-homes the readouts in the same commit series; this task may leave them deleted).

- [ ] **Step 1: Failing tests** in `hero.spec.ts`:

```ts
for (const [w, h] of [[1440, 900], [375, 800]] as const) {
  test(`hero is about 80% of the viewport and Targets peeks in: ${w}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    const bottom = await page.locator('.hero').evaluate((e) => e.getBoundingClientRect().bottom);
    expect(bottom).toBeGreaterThanOrEqual(h * 0.74);
    expect(bottom).toBeLessThanOrEqual(h * 0.86);
    const targets = await page.locator('.targets .section-header').first().evaluate((e) => e.getBoundingClientRect().top);
    expect(targets).toBeLessThan(h);
  });
}
test('hero is calm: no readouts, one button', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.hero dl.hud')).toHaveCount(0);
  await expect(page.locator('.hero a.button')).toHaveCount(1);
  await expect(page.locator('.hero a[href="/missions"]')).toHaveCount(0);
});
test('header overlays the hero on the home page only', async ({ page }) => {
  await page.goto('/');
  const [hdr, hero] = await Promise.all([
    page.locator('.site-header').evaluate((e) => e.getBoundingClientRect().top),
    page.locator('.hero').evaluate((e) => e.getBoundingClientRect().top),
  ]);
  expect(hero).toBe(hdr);
  await page.goto('/missions');
  await expect(page.locator('.site-header')).not.toHaveClass(/overlay/);
});
```

- [ ] **Step 2:** `npm run build && npx playwright test tests/e2e/hero.spec.ts` → the new tests FAIL.
- [ ] **Step 3: Implement.** `index.astro` passes `overlayHeader` to `Base`. `.hero` height `80svh` with a sensible floor/ceiling (e.g. `clamp(32rem, 80svh, 56rem)`; the 375×800 test must still pass), text block pinned bottom left with bottom padding, `h1` keeps a soft dark text-shadow for legibility over the rock. On ≤ 48rem the canvas box covers the upper part of the hero and the text sits below it. Keep the countdown `<script>` in `index.astro`; it already no-ops when `#hud-countdown` is missing, and Task 3 re-homes the element.
- [ ] **Step 4:** Run `npm run build && npm run test:e2e` → all PASS except tests that reference `.hud-tl`/`#hud-countdown` (`motion.spec.ts` "typed labels…", `hero.spec.ts` "countdown…"), which Task 3 fixes; mark them `test.fixme` with a `// Task 3` comment if they fail.
- [ ] **Step 5:** Commit `feat: calmer 80% hero with header over the rock`.

---

### Task 3: Readouts move down; copied text no longer doubles

**Files:**
- Modify: `src/components/SurveyGrid.astro`, `src/pages/index.astro` (closing section + countdown script), `src/scripts/motion.ts`
- Test: `tests/e2e/hero.spec.ts`, `tests/e2e/motion.spec.ts`, `tests/e2e/survey.spec.ts`

**Interfaces:**
- Consumes: `HudReadout` (`items: {label, value, id?}[]`, `align?`, `class?`).
- Produces: `.survey-hud` (in `SurveyGrid.astro` intro, after `.title-sub`) with Designation `Survey target 09 · Candidate`, Length `5.1 km`, Status `Surveyed`, RA `14h 29m 43s`, Dec `−62° 40′ 46″`. `.countdown-hud` in the closing "03 / Join" section beside the orbit band, one item `T-minus` with `id: 'hud-countdown'`; the existing per-second countdown script keeps targeting `#hud-countdown`.

- [ ] **Step 1: Failing tests.** In `survey.spec.ts`:

```ts
test('target readouts live in the survey section', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.survey .survey-hud')).toContainText('Survey target 09 · Candidate');
  await expect(page.locator('.survey .survey-hud')).toContainText('−62° 40′ 46″');
});
```

In `hero.spec.ts`, change the countdown test to `page.locator('.closing #hud-countdown')` with the same regex `/T-\d+D \d{2}:\d{2}:\d{2}/`. In `motion.spec.ts`, replace "typed labels keep their final text…" with:

```ts
test('typed labels hold their text once after typing in', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(2500);
  const dd = page.locator('.survey-hud dd').first();
  expect(await dd.evaluate((el) => el.textContent)).toBe('Survey target 09 · Candidate');
  await expect(dd.locator('span')).toHaveCount(0);
});
```

- [ ] **Step 2:** Build + run these three files → FAIL.
- [ ] **Step 3: Implement.** Add the two `HudReadout`s. In `motion.ts`, keep each `splitText` result and call `.revert()` on all of them when the intro timeline completes (`onComplete` or `.then()`), so each `[data-type]` element ends as plain text. Reduced-motion path unchanged (no split).
- [ ] **Step 4:** `npm run build && npm run test:e2e` → all PASS (remove any `test.fixme` from Task 2).
- [ ] **Step 5:** Commit `feat: readouts move to survey and join sections; fix doubled copy text`.

---

### Task 4: Typewriter line

**Files:**
- Create: `src/lib/typewriter.ts`, `src/scripts/typewriter.ts`
- Modify: `src/pages/index.astro` (lede markup + script), `src/styles/global.css` only if a shared rule is needed
- Test: `tests/unit/typewriter.test.ts`, `tests/e2e/typewriter.spec.ts` (new), `tests/e2e/front.spec.ts`, `tests/e2e/nojs.spec.ts`

**Interfaces:**
- Produces:
  - `export const HERO_LINES: readonly string[]` = the four Global Constraints lines, in order.
  - `export function typeFrames(from: string, to: string): string[]` — every intermediate text from `from` to `to`: delete one character at a time down to `''`, then add one at a time up to `to`. Excludes `from`, ends with `to`.
  - `export interface TypeTiming { typeMs: number; deleteMs: number; holdMs: number; firstHoldMs: number }`, defaults `{ typeMs: 50, deleteMs: 25, holdMs: 3000, firstHoldMs: 4000 }`.
  - `export function startTypewriter(el: HTMLElement, lines: readonly string[], timing?: Partial<TypeTiming>): { stop(): void }` in `src/scripts/typewriter.ts`. Starts with `lines[0]` already shown, holds `firstHoldMs`, then cycles forever. Sets `el.dataset.typing = ''` while deleting/typing and removes it while holding. Pauses (clears its timer) when `el` leaves the viewport (`IntersectionObserver`) or `document.visibilityState !== 'visible'`, and resumes from the same frame.
  - Markup: `<p class="lede"><span class="sr-only">{HERO_LINES.join(' ')}</span><span class="type-line" aria-hidden="true">{HERO_LINES[0]}</span></p>`. `.type-line` has a fixed height and `white-space: nowrap`; `[data-typing]::after` draws a 1px caret; no caret at rest. The button sits on its own row below.
  - `index.astro` script: start only when `html` lacks class `reduced`.

- [ ] **Step 1: Failing unit test** `tests/unit/typewriter.test.ts`:

```ts
expect(HERO_LINES).toEqual(['Recruiting starts now.', 'Forty-eight places.', 'One asteroid.', 'Leaving September 2030.']);
expect(typeFrames('ab', 'xy')).toEqual(['a', '', 'x', 'xy']);
expect(typeFrames('', 'ab')).toEqual(['a', 'ab']);
expect(typeFrames('ab', '')).toEqual(['a', '']);
```

- [ ] **Step 2:** `npm test` → FAIL (module missing).
- [ ] **Step 3:** Implement `src/lib/typewriter.ts`. `npm test` → PASS.
- [ ] **Step 4: Failing browser tests** `tests/e2e/typewriter.spec.ts`:

```ts
test('the line cycles to the next one', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.hero .type-line')).toHaveText('Forty-eight places.', { timeout: 10000 });
});
test('screen readers get all four lines once', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.hero .lede .sr-only')).toHaveText('Recruiting starts now. Forty-eight places. One asteroid. Leaving September 2030.');
  await expect(page.locator('.hero .type-line')).toHaveAttribute('aria-hidden', 'true');
});
test('reduced motion: no cycling', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.waitForTimeout(6500);
  await expect(page.locator('.hero .type-line')).toHaveText('Recruiting starts now.');
});
test('pauses off-screen and resumes cleanly', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(6500);
  await page.evaluate(() => window.scrollTo(0, 0));
  const line = page.locator('.hero .type-line');
  expect(await line.textContent()).toBe('Recruiting starts now.'); // nothing advanced while away
  await expect(line).toHaveText('Forty-eight places.', { timeout: 10000 });
});
for (const [w, h] of [[1440, 900], [375, 800]] as const) {
  test(`button never moves and the line never wraps: ${w}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    const btn = page.locator('.hero a.button');
    const line = page.locator('.hero .type-line');
    const y0 = (await btn.boundingBox())!.y;
    const h0 = (await line.boundingBox())!.height;
    for (let i = 0; i < 12; i++) {
      await page.waitForTimeout(1000);
      expect((await btn.boundingBox())!.y).toBe(y0);
      expect((await line.boundingBox())!.height).toBe(h0);
    }
  });
}
```

In `front.spec.ts` "home hero", replace `getByText('Recruiting starts now')` with `expect(page.locator('.hero .type-line')).toHaveText('Recruiting starts now.')`. In `nojs.spec.ts` "home hero works without javascript", add the same assertion.
- [ ] **Step 5:** Build + run → the new browser tests FAIL.
- [ ] **Step 6:** Implement `src/scripts/typewriter.ts` and the markup/script in `index.astro`.
- [ ] **Step 7:** `npm test && npm run build && npm run test:e2e` → all PASS.
- [ ] **Step 8:** Commit `feat: typewriter line under the hero headline`.

---

### Task 5: The scene — framing, light, sunrise, still handling

**Files:**
- Modify: `src/scripts/hero-asteroid.ts`, `src/components/HeroAsteroid.astro`, `scripts/render-hero-still.mjs`
- Create (outputs): `public/images/asteroid-hero.webp` (desktop), `public/images/asteroid-hero-phone.webp`
- Test: `tests/e2e/hero.spec.ts`

**Interfaces:**
- Consumes: `public/models/hero-asteroid.glb` (Task 1 axes: long X, mid Y-up, short Z); `loadAsteroid(HERO_MODEL)` from `src/scripts/asteroid-model.ts`.
- Produces:
  - `AsteroidHandle` gains `readonly sunrise: boolean` (true if this load plays the sunrise) and `readonly sunriseProgress: number` (0..1; 1 when no sunrise).
  - `#hero-asteroid` gains `data-still="wait" | "shown"`. Markup default `wait`. CSS: under `html.js:not(.reduced)`, `.stage[data-still="wait"] .still` has `opacity: 0`; otherwise the still is visible while `data-state="static"` (existing rule).
  - An `is:inline` script in `HeroAsteroid.astro` sets `data-still="shown"` after 2500 ms if `data-state` is still `static` (inline so it runs even if the module bundle fails). The module sets `shown` on any failure.
  - The still is a `<picture>`: `asteroid-hero-phone.webp` for `(max-width: 48rem)`, `asteroid-hero.webp` otherwise, `object-fit: cover`, framed like the live canvas.

- [ ] **Step 1: Failing tests** in `hero.spec.ts` (keep all existing tests; they must still pass):

```ts
type H = { sunrise: boolean; sunriseProgress: number; frame: number };
const handle = (page: Page) => page.evaluate(() => {
  const h = (window as unknown as { suroguoAsteroid: H }).suroguoAsteroid;
  return { sunrise: h.sunrise, sunriseProgress: h.sunriseProgress, frame: h.frame };
});

test('fast load: sunrise from dark, still never shown', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#hero-asteroid')).toHaveAttribute('data-state', 'live', LIVE);
  expect((await handle(page)).sunrise).toBe(true);
  await expect(page.locator('#hero-asteroid')).toHaveAttribute('data-still', 'wait');
});
test('slow load: still first, then a lit canvas without sunrise', async ({ page }) => {
  await page.route(HERO_MODEL, async (r) => { await new Promise((f) => setTimeout(f, 4000)); await r.continue(); });
  await page.goto('/');
  await expect(page.locator('#hero-asteroid')).toHaveAttribute('data-still', 'shown', { timeout: 3500 });
  await expect(page.locator('#hero-asteroid img.still')).toBeVisible();
  await expect(page.locator('#hero-asteroid')).toHaveAttribute('data-state', 'live', LIVE);
  const h = await handle(page);
  expect(h.sunrise).toBe(false);
  expect(h.sunriseProgress).toBe(1);
});
test('sunrise pauses off-screen and continues on return', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#hero-asteroid')).toHaveAttribute('data-state', 'live', LIVE);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(page.locator('#hero-asteroid')).toHaveAttribute('data-state', 'paused');
  const away = (await handle(page)).sunriseProgress;
  expect(away).toBeLessThan(1);
  await page.waitForTimeout(3500);
  expect((await handle(page)).sunriseProgress).toBe(away);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(async () => (await handle(page)).sunriseProgress, { timeout: 8000 }).toBe(1);
});
test('model failure shows the still at once', async ({ page }) => {
  await page.route(HERO_MODEL, (r) => r.abort());
  await page.goto('/');
  await expect(page.locator('#hero-asteroid')).toHaveAttribute('data-still', 'shown', { timeout: 1500 });
});
```

Also add `page.on('pageerror', …)` collection to the existing "resize to phone…" test and assert no errors. The existing "headline and sign-up visible before 3D loads" test additionally asserts `data-still="shown"` within 3500 ms. The JS-off test (`nojs.spec.ts`) already asserts the still is visible.
- [ ] **Step 2:** Build + run `hero.spec.ts` → the new tests FAIL.
- [ ] **Step 3: Implement** in `hero-asteroid.ts`:
  - Remove the old-model pose (`pivot.rotation.x = 1.1 …`) and the ±25° pointer swing. New rest pose: rock rolled about X so a craggy face shows, tilted onto a rising diagonal of ~17–25°, upper-right end running off the canvas, lower-left end above the text block; on aspect < 1 (phone) steeper and larger so it crosses the box diagonally. Framing is computed from the canvas aspect in `layout()`.
  - Lights: warm key `DirectionalLight` from upper left and slightly behind the rock (terminator along the length); weak cold rim from behind right; ambient ≈ 0.
  - Sunrise: `sunriseProgress` advances with the loop's own `t` (so it pauses with the loop) over 3 s with an expo-out curve matching `cubic-bezier(0.19, 1, 0.22, 1)`; it drives key intensity from ~0 and swings the key direction along the long axis into the rest pose. `sunrise = stage.dataset.still !== 'shown'` when the canvas first goes live; if false, start at progress 1.
  - After the sunrise: slow autonomous light drift; the pointer nudges the key by up to ±15°; a barely visible roll about X; `setScroll` keeps easing the rock away.
  - Reduced motion: one frame at progress 1, `data-state="paused"` (as today).
  - On any failure, **including WebGL context loss**: `stage.dataset.still = 'shown'`, `data-state="static"` (as today plus the attribute). Otherwise the existing context-loss test would find the still hidden.
- [ ] **Step 4:** `npm run build && npx playwright test tests/e2e/hero.spec.ts` → PASS.
- [ ] **Step 5: Look at it.** With `npm run preview -- --port 4322` running, screenshot `/` at 1440×900 and 375×800 (reduced motion for the lit pose, plus one normal-motion shot ~0.5 s after live to see the sunrise start). Compare with `assets-src/hero-mockups/A_portrait-page.jpg` and tune pose/light until it reads the same: huge diagonal rock, mostly shadow, lit spine, text in the dark below. If the surface looks soft, follow the size rule in Global Constraints and keep before/after screenshots.
- [ ] **Step 6:** Update `scripts/render-hero-still.mjs` for the new markup (hide `.site-header`, `.hero-text`, starfield, etc.) and two shots: desktop stage at a 1600×1000 viewport → `public/images/asteroid-hero.webp`; phone stage at 390×844, DPR 2 → `public/images/asteroid-hero-phone.webp`. Run it against the preview; check both files by eye (lit, matching the canvas framing).
- [ ] **Step 7:** `npm run build && npm run test:e2e` → all PASS.
- [ ] **Step 8:** Commit `feat: long-asteroid hero scene with sunrise and still handling`.

---

### Task 6: Docs and final verification

**Files:**
- Modify: `README.md`, `docs/superpowers/plans/2026-12-18-asteroid-hero.md`

- [ ] **Step 1:** README "The home hero asteroid": stretched model and its regeneration command (`01_convert.py -- --only hero`, `02_glb_textures.py`, copy), the two stills and `render-hero-still.mjs`, the 2.5 s still fallback and late-3D behaviour, the typewriter lines, where the readouts live now, the TurboSquid licence check before launch.
- [ ] **Step 2:** Tick plan step 3 in `docs/superpowers/plans/2026-12-18-asteroid-hero.md` and link this plan.
- [ ] **Step 3:** Full verification from Global Constraints → all PASS; `npx tsc --noEmit` shows only the pre-existing `playwright.config.ts` error; `ls -l public/models/hero-asteroid.glb` within the size rule.
- [ ] **Step 4:** Commit `docs: README and plan for the long-asteroid hero`.
