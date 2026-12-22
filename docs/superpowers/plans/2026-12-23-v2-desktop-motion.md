# v2 Desktop Motion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Console panes show when they hold more below, desktop tiles light the parts that belong to them, and `/v2` powers on once per session.

**Architecture:** Three independent changes on `main`. The overflow cue is CSS only (a scroll-driven animation in `v2-console.css`). Linked tiles add `data-link` tokens to the desktop markup, with one delegated listener (`src/scripts/v2-links.ts`) that toggles `.is-linked`. The power-on is an inline head script in `V2Base.astro` that adds `html.v2-boot` before first paint, CSS in `Desktop.astro` that plays it, and `v2-desktop.ts` taking the class off afterwards.

**Tech Stack:** Astro 5, TypeScript, plain CSS, Vitest (unit), Playwright (e2e on a prod build).

**Spec:** `docs/superpowers/specs/2026-12-23-v2-desktop-motion-design.md`

## Global Constraints

- Animate opacity and transform only. No mask-image over moving parts. No animejs for these.
- The document never scrolls at desktop size (`tests/e2e/v2.spec.ts` "desktop does not scroll" must keep passing).
- Desktop size means `(min-width: 64rem) and (min-height: 36rem)`, the media query already used in `V2Base.astro` and `v2-console.css`.
- Reduced motion is `html.reduced` (set in `BaseHead.astro` from `prefers-reduced-motion`). Under it there is no power-on and no transitions. Lighting stays, since it is a static state.
- Never use "·" in copy or comments. Code comments in this repo are full sentences that say why. Match that.
- E2E needs a prod build and local libs: `export LD_LIBRARY_PATH=~/.cache/ms-playwright/local-libs/root/usr/lib/x86_64-linux-gnu; npm run build && npx playwright test <file>`. Playwright serves `dist/` on 4322. The user's preview on 4330 also serves `dist/`, so a build refreshes it.
- Commit after each task with the repo's message style (`feat(v2): …`, `fix(v2): …`), ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Do not push or deploy unless the user asks.

## Review Focus

1. A window opened while the power-on is still playing. Expect the window to open normally, with no beam over it. Test in Task 3.
2. Pointing at an index row while a window is open. Expect nothing lit under the window and no errors. Test in Task 2.
3. Keyboard users. Focusing an index row or tile lights its partners the way hovering does, and blurring clears them. Test in Task 2.
4. A pane that fits, like Operations and Voyage at 1440×900. Expect no fade at all. Test in Task 1.
5. Back/forward cache: returning to `/v2` from another site mid-power-on must not leave `v2-boot` stuck on. `pageshow` with `persisted` removes it. Test in Task 3 (reload path) and in code review.

---

### Task 1: Overflow cue on console side panes

**Files:**
- Modify: `src/styles/v2-console.css` (the `.cn-left, .cn-right` block near line 22, and the desktop media block near line 139)
- Test: `tests/e2e/v2-desktop-motion.spec.ts` (create)

**Interfaces:**
- Produces: the spec file `tests/e2e/v2-desktop-motion.spec.ts`, with `test.use({ viewport: { width: 1440, height: 900 } })` and an `errorsOf(page)` helper copied from `tests/e2e/v2.spec.ts`. Tasks 2 and 3 append to it.

- [ ] **Step 1: Write the failing tests**

```ts
const fadeOf = (page: Page, sel: string) =>
  page.locator(sel).evaluate((el) => Number(getComputedStyle(el, '::after').opacity));

test('a pane with more below shows a fade until it is scrolled to the end', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/v2/missions');
  const pane = '.v2-window .cn-left';
  expect(await fadeOf(page, pane)).toBeGreaterThan(0.5);
  await page.locator(pane).evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await expect.poll(() => fadeOf(page, pane)).toBeLessThan(0.05);
  expect(errors).toEqual([]);
});

test('a pane that fits shows no fade', async ({ page }) => {
  await page.goto('/v2/operations');
  expect(await fadeOf(page, '.v2-window .cn-left')).toBeLessThan(0.05);
  expect(await fadeOf(page, '.v2-window .cn-right')).toBeLessThan(0.05);
});
```

- [ ] **Step 2: Run them and check that they fail**

Run: `npm run build && npx playwright test tests/e2e/v2-desktop-motion.spec.ts`
Expected: the first test FAILS (`::after` opacity is 1 with `content: none`, or the fade never drops). The second may pass by accident. That's fine.

- [ ] **Step 3: Implement the fade**

Inside the desktop media block, `.cn-left::after, .cn-right::after` is a sticky, `pointer-events: none` element about 2.5rem tall, pinned to the pane's bottom edge (`position: sticky; bottom: -1rem` covers the bottom padding). It gets `display: block`, a negative top margin of the same height so it overlays rather than adds height, and `flex: none` because `.cn-left` is a flex column. Its background is `linear-gradient(transparent, var(--bg))`. Base `opacity: 0`. Then `animation: cn-more linear both; animation-timeline: scroll(self);` with `@keyframes cn-more { 0%, 92% { opacity: 1 } 100% { opacity: 0 } }`. A pane that cannot scroll has an inactive timeline and keeps the base opacity 0. Wrap the animation in `@supports (animation-timeline: scroll())`. Without support the fade stays hidden, the same as today.

- [ ] **Step 4: Run the tests and check that they pass**

Run: `npm run build && npx playwright test tests/e2e/v2-desktop-motion.spec.ts tests/e2e/v2.spec.ts`
Expected: all PASS, including "a long pane scrolls inside the console". Take a screenshot of `/v2/missions` at 1440×900 and look at it: the brief should fade out above the mission log, not stop on a hard edge.

- [ ] **Step 5: Commit**

```bash
git add src/styles/v2-console.css tests/e2e/v2-desktop-motion.spec.ts
git commit -m "fix(v2): a console pane with more below fades at its foot until scrolled"
```

---

### Task 2: Linked tiles

**Files:**
- Create: `src/lib/links.ts`, `src/scripts/v2-links.ts`, `tests/unit/links.test.ts`
- Modify: `src/components/v2/Desktop.astro` (markup, plus `.is-linked` styles in its `<style>`), `src/components/v2/tiles/TelemetryTile.astro` (bars in five groups), `src/scripts/v2-desktop.ts` (one import line)
- Test: `tests/e2e/v2-desktop-motion.spec.ts`

**Interfaces:**
- Produces: `tokens(value: string | null | undefined): string[]` (splits on whitespace, drops empties) and `shares(a: string | null | undefined, b: string | null | undefined): boolean` in `src/lib/links.ts`.
- Produces markup tokens, space-separated in `data-link`:
  - index rows: `section:<key>` for each `INDEX` row;
  - careers tile `section:careers`; asteroid tile `section:missions mission:<rock.id>`; verse tile `section:about`; countdown tile `section:voyage`; missions tile `section:missions`; orbit tile `section:voyage`; operations tile `section:operations mission:bennu` (its label already says "/ Bennu"; a comment says so); telemetry tile `section:operations`;
  - each Missions tile row (its `<span>`): `mission:<m.id>`;
  - each Operations tile row: `stage:<s.n>` (`'01'`…`'05'`);
  - telemetry: the 80 bars split into 5 `<g data-link="stage:<STAGES[i].n>">` groups of 16, in order.
- Produces the class `.is-linked` on lit elements.

- [ ] **Step 1: Write the failing unit tests**

```ts
import { describe, it, expect } from 'vitest';
import { tokens, shares } from '../../src/lib/links';

describe('links', () => {
  it('splits tokens on any whitespace', () => {
    expect(tokens(' section:missions   mission:ryugu ')).toEqual(['section:missions', 'mission:ryugu']);
    expect(tokens(null)).toEqual([]);
  });
  it('shares when one token matches', () => {
    expect(shares('section:missions mission:ryugu', 'mission:ryugu')).toBe(true);
    expect(shares('section:missions', 'section:operations mission:bennu')).toBe(false);
    expect(shares('', 'section:about')).toBe(false);
  });
});
```

- [ ] **Step 2: Run them and check that they fail**

Run: `npm test -- tests/unit/links.test.ts`
Expected: FAIL, cannot resolve `../../src/lib/links`.

- [ ] **Step 3: Implement `tokens` and `shares` in `src/lib/links.ts`**

- [ ] **Step 4: Run them and check that they pass**

Run: `npm test -- tests/unit/links.test.ts`
Expected: PASS.

- [ ] **Step 5: Write the failing e2e tests** (append to `tests/e2e/v2-desktop-motion.spec.ts`)

```ts
const lit = (page: Page) => page.locator('.v2-desktop .is-linked');

test('an index row lights the tiles of its window', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/v2');
  await page.hover('.v2-index a[href="/v2/missions"]');
  await expect(page.locator('[data-tile=asteroid]')).toHaveClass(/is-linked/);
  await expect(page.locator('[data-tile=missions]')).toHaveClass(/is-linked/);
  await expect(page.locator('[data-tile=careers]')).not.toHaveClass(/is-linked/);
  await page.hover('.site-header .badge');
  await expect(lit(page)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a missions row lights the tile about that rock', async ({ page }) => {
  await page.goto('/v2');
  await page.hover('.t-missions [data-link="mission:bennu"]');
  await expect(page.locator('[data-tile=operations]')).toHaveClass(/is-linked/);
  await page.hover('.t-missions [data-link="mission:ryugu"]');
  await expect(page.locator('[data-tile=asteroid]')).toHaveClass(/is-linked/);
  await expect(page.locator('[data-tile=operations]')).not.toHaveClass(/is-linked/);
});

test('an operations row lights its telemetry segment', async ({ page }) => {
  await page.goto('/v2');
  await page.hover('.t-operations [data-link="stage:03"]');
  await expect(page.locator('.t-telemetry g[data-link="stage:03"]')).toHaveClass(/is-linked/);
  await expect(page.locator('.t-telemetry g.is-linked')).toHaveCount(1);
});

test('focus lights like hover, and blur clears', async ({ page }) => {
  await page.goto('/v2');
  await page.locator('.v2-index a[href="/v2/voyage"]').focus();
  await expect(page.locator('[data-tile=countdown]')).toHaveClass(/is-linked/);
  await expect(page.locator('[data-tile=orbit]')).toHaveClass(/is-linked/);
  await page.locator('.v2-index a[href="/v2/voyage"]').blur();
  await expect(lit(page)).toHaveCount(0);
});

test('nothing lights under an open window', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/v2/careers');
  await page.hover('.v2-index a[href="/v2/missions"]');
  await expect(lit(page)).toHaveCount(0);
  expect(errors).toEqual([]);
});
```

- [ ] **Step 6: Run them and check that they fail**

Run: `npm run build && npx playwright test tests/e2e/v2-desktop-motion.spec.ts -g "lights|clears"`
Expected: FAIL, no `data-link` attributes yet.

- [ ] **Step 7: Add the markup tokens and telemetry groups**

Put the tokens from the Interfaces block in `Desktop.astro`. In `TelemetryTile.astro`, import `STAGES` from `../../../lib/operations` and render the bars as five `<g data-link=…>` groups. Keep each bar's x position and animation exactly as now, so the strip looks unchanged at rest.

- [ ] **Step 8: Write `src/scripts/v2-links.ts` and import it from `v2-desktop.ts`**

One `pointerover` listener and one `focusin` listener on `document`. The source is `target.closest('.v2-desktop [data-link]')`. If `.v2-desktop.is-open` is present, or there is no source, clear all lit elements. Otherwise light every other `.v2-desktop [data-link]` that `shares()` a token with the source. Skip the work when the source hasn't changed. Also clear on `focusout` when `relatedTarget` is null or outside the desktop, on `pointerleave` of `document.documentElement`, on `v2:window`, and on `pagehide`. The router toggles `is-open` live (v2-router.ts:182), so check the class at event time and don't cache it.

- [ ] **Step 9: Style the lit state in `Desktop.astro`**

`.v2-tile.is-linked` gets the hover look (`background: var(--bg-raised)`, `.v2-label` colour `var(--fg)`). `.v2-index a.is-linked` and `.v2-rows > span.is-linked b` take colour `var(--scan)`. `.v2-wave g.is-linked` takes `fill: var(--fg)`, which needs a `:global` or a style block in TelemetryTile, because the `g` lives there. Reuse the tile's existing `transition: background-color 0.15s`. Under `html.reduced`, no transition.

- [ ] **Step 10: Run the tests and check that they pass**

Run: `npm run build && npx playwright test tests/e2e/v2-desktop-motion.spec.ts tests/e2e/v2.spec.ts && npm test`
Expected: all PASS.

- [ ] **Step 11: Commit**

```bash
git add src/lib/links.ts src/scripts/v2-links.ts src/scripts/v2-desktop.ts src/components/v2/Desktop.astro src/components/v2/tiles/TelemetryTile.astro tests/unit/links.test.ts tests/e2e/v2-desktop-motion.spec.ts
git commit -m "feat(v2): pointing at a part of the desktop lights the parts that belong to it"
```

---

### Task 3: Desktop power-on

**Files:**
- Modify: `src/layouts/V2Base.astro` (new inline head script after the existing one), `src/components/v2/Desktop.astro` (`--boot` order on panels, the beam element, the boot CSS), `src/scripts/v2-desktop.ts` (take the class off), `src/pages/index.astro:328` (`.alt` way: `arrives: true`, and update the comment at line 320 that says the v2 pages have their own entrance), `src/lib/door.ts` (doc comment: V2Base reads it too)
- Test: `tests/e2e/v2-desktop-motion.spec.ts`

**Interfaces:**
- Consumes: `DOOR_KEY` from `src/lib/door.ts`. The front page stores the path being entered (`'/v2'` for the v2 link once `arrives: true`).
- Produces: class `v2-boot` on `<html>`, sessionStorage key `BOOT_KEY = 'suroguo-v2-boot'` (export it from `src/lib/v2.ts`), and `BOOT_MS = 1600` in `v2-desktop.ts` (after this, the class is removed).

- [ ] **Step 1: Write the failing e2e tests** (append)

```ts
const booting = (page: Page) => page.evaluate(() => document.documentElement.classList.contains('v2-boot'));

test('the first /v2 load of a session powers on, then the class goes; a reload does not', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/v2');
  expect(await booting(page)).toBe(true);
  await expect.poll(() => booting(page), { timeout: 3000 }).toBe(false);
  await page.reload();
  expect(await booting(page)).toBe(false);
  expect(errors).toEqual([]);
});

test('window pages, small screens and reduced motion do not power on', async ({ page, browser }) => {
  await page.goto('/v2/missions');
  expect(await booting(page)).toBe(false);
  const small = await browser.newPage({ viewport: { width: 800, height: 900 } });
  await small.goto('/v2');
  expect(await small.evaluate(() => document.documentElement.classList.contains('v2-boot'))).toBe(false);
  const calm = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await calm.goto('/v2');
  expect(await calm.evaluate(() => document.documentElement.classList.contains('v2-boot'))).toBe(false);
});

test('the front page v2 link always powers on', async ({ page }) => {
  await page.goto('/v2'); // uses up the session's first power-on
  await page.goto('/');
  await page.click('a.alt');
  await page.waitForURL(/\/v2\/?$/);
  expect(await booting(page)).toBe(true);
});

test('a tile opens normally during the power-on', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/v2');
  await page.click('[data-tile=careers]');
  await expect(page).toHaveURL(/\/v2\/careers\/?$/);
  await expect(page.locator('.v2-window')).toBeVisible();
  await expect.poll(() => booting(page), { timeout: 3000 }).toBe(false);
  expect(errors).toEqual([]);
});
```

- [ ] **Step 2: Run them and check that they fail**

Run: `npm run build && npx playwright test tests/e2e/v2-desktop-motion.spec.ts -g "power"`
Expected: the first and third FAIL (no `v2-boot` class ever).

- [ ] **Step 3: Add the head script in `V2Base.astro`**

Use an `is:inline define:vars={{ doorKey: DOOR_KEY, bootKey: BOOT_KEY }}` script, the same pattern as `src/layouts/Base.astro:17`, placed after the existing head script. It adds `v2-boot` only when all of these hold: the path with trailing slashes trimmed is `/v2`; the desktop-size media query matches; `<html>` does not have `reduced` (BaseHead's script has already run by then); and either the door key equals `/v2` or the boot key is unset. Whenever the path is `/v2`, set the boot key and remove a door key equal to `/v2`. Wrap storage access in try/catch, the way the door code does.

- [ ] **Step 4: Front-page handoff**

In `src/pages/index.astro`, set `arrives: true` on the `.alt` way, so the door leaves `'/v2'` under `DOOR_KEY`. Update the comment above `ways` and the doc comment in `src/lib/door.ts` to say V2Base reads the key too.

- [ ] **Step 5: The power-on CSS and beam in `Desktop.astro`**

Give each panel an inline `style="--boot: N"`: index 0, asteroid 1, verse 2, countdown 3, missions 4, orbit 5, operations 6, telemetry 7, careers 8. Add `<span class="v2-beam" aria-hidden="true"></span>` as the desktop's first child, hidden unless `html.v2-boot`, with `pointer-events: none`. Give `.v2-desktop` `position: relative`. Under `html.v2-boot:not(.reduced)`:
- the beam is a clipped full-desktop box whose bright 1px line (`var(--fg)` with a soft glow) travels from top to bottom in about 700 ms with transform only, then fades;
- `:is(.v2-index, .v2-tile) > *` play a flicker-on, opacity only, with a few hard steps (for example 0 → 0.6 → 0.1 → 1), about 420 ms, `backwards` fill, delay `calc(250ms + var(--boot) * 80ms)`. The panel backgrounds stay, so the hairline grid shows from the first frame;
- the header (`.site-header`) fades in over the first 300 ms.
Keep everything inside 1.2 s. Put the beam below the window slot in z-order, so a window opened mid-boot covers it.

- [ ] **Step 6: Take the class off in `v2-desktop.ts`**

Export `const BOOT_MS = 1600`. When `<html>` has `v2-boot`, remove it after `BOOT_MS`. Also remove it in the existing `pageshow` handler when `e.persisted`.

- [ ] **Step 7: Run the tests and check that they pass**

Run: `npm run build && npx playwright test tests/e2e/v2-desktop-motion.spec.ts tests/e2e/v2.spec.ts tests/e2e/divider.spec.ts`
Expected: all PASS. Then watch it: open `http://127.0.0.1:4330/v2` in a fresh private window (or record a Playwright video) and check that the beam sweeps once, the panels come on in order, and nothing jumps when the asteroid and orbit canvases fade in.

- [ ] **Step 8: Commit**

```bash
git add src/layouts/V2Base.astro src/components/v2/Desktop.astro src/scripts/v2-desktop.ts src/pages/index.astro src/lib/door.ts src/lib/v2.ts tests/e2e/v2-desktop-motion.spec.ts
git commit -m "feat(v2): the desktop powers on once a session, and always from the front page's v2 link"
```

---

### Task 4: Full check and handoff

- [ ] **Step 1: Run everything**

Run: `npm run check && npm test && npm run build && npm run test:e2e`
Expected: all pass. `operations.spec` "moment dim eases" is known to be flaky under full-suite load. If it alone fails, rerun it by itself.

- [ ] **Step 2: GPU cost spot check**

Measure `/v2` idle cost before and after with the method in memory note `headless-render-cost-measurement`. Lighting and the cue should add nothing at idle, and the power-on only costs while it plays.

- [ ] **Step 3: Update the handoff memory**

Add a 2026-12-23 entry at the top of `handoff-2026-12-18.md` and its line in `MEMORY.md`: commits, pushed or not, deployed or not.
