import { test, expect, type Page } from '@playwright/test';
import { LINES } from '../../src/lib/operations';

const LIVE = { timeout: 15000 };
const BENNU = '**/models/bennu.glb';
type Ops = { stage: number; moment: boolean; frame: number };
const ops = (page: Page) => page.evaluate((): Ops | null => {
  const h = (window as unknown as { suroguoOps?: Ops }).suroguoOps;
  return h ? { stage: h.stage, moment: h.moment, frame: h.frame } : null;
});
const center = (page: Page, sel: string) => page.locator(sel).evaluate((e) => e.scrollIntoView({ block: 'center' }));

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
  await page.goto('/corporate');
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Operations', exact: true })).toHaveAttribute('href', '/operations');
});

test('scene goes live and follows the stages', async ({ page }) => {
  await page.goto('/operations');
  await page.locator('#survey').scrollIntoViewIfNeeded();
  await expect(page.locator('#ops-scene')).toHaveAttribute('data-state', 'live', LIVE);
  for (const [id, i] of [['landing', 1], ['extraction', 2], ['processing', 3], ['depot', 4]] as const) {
    await center(page, `#${id}`);
    await expect.poll(async () => (await ops(page))?.stage).toBe(i);
  }
});

test('jumping with scrollTo ends on the stage under the viewport, never a stale one', async ({ page }) => {
  await page.goto('/operations');
  await page.locator('#survey').scrollIntoViewIfNeeded();
  await expect(page.locator('#ops-scene')).toHaveAttribute('data-state', 'live', LIVE);
  const y = (sel: string) => page.locator(sel).evaluate((e) => e.getBoundingClientRect().top + scrollY - innerHeight / 2 + 10);
  for (const [sel, i] of [['#depot', 4], ['#landing', 1], ['#processing', 3], ['#survey', 0]] as const) {
    const top = await y(sel);
    await page.evaluate((t) => window.scrollTo(0, t), top);
    await expect.poll(async () => (await ops(page))?.stage).toBe(i);
  }
});

test('a cinematic line in the middle sets the moment and dims the scene, and it clears after', async ({ page }) => {
  await page.goto('/operations');
  await page.locator('#survey').scrollIntoViewIfNeeded();
  await expect(page.locator('#ops-scene')).toHaveAttribute('data-state', 'live', LIVE);
  await center(page, '[data-moment="0"]');
  await expect.poll(async () => (await ops(page))?.moment).toBe(true);
  await expect(page.locator('#ops-scene')).toHaveAttribute('data-moment', '');
  expect((await ops(page))!.stage).toBe(0); // the line keeps the previous stage underneath
  await center(page, '#landing');
  await expect.poll(async () => (await ops(page))?.moment).toBe(false);
  await expect(page.locator('#ops-scene')).not.toHaveAttribute('data-moment');
});

test('jumping straight to a late stage before 3D is up starts the scene there', async ({ page }) => {
  await page.route(BENNU, async (r) => { await new Promise((f) => setTimeout(f, 2500)); await r.continue(); });
  await page.goto('/operations#processing');
  await expect(page.locator('#ops-scene')).toHaveAttribute('data-state', 'live', LIVE);
  expect((await ops(page))!.stage).toBe(3);
});

test('model failure keeps the still, no page errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(BENNU, (r) => r.abort());
  await page.goto('/operations');
  await page.locator('#survey').scrollIntoViewIfNeeded();
  await page.waitForTimeout(1500);
  await expect(page.locator('#ops-scene')).toHaveAttribute('data-state', 'static');
  await expect(page.locator('#ops-scene img.still')).toBeVisible();
  expect(await page.locator('#ops-scene img.still').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('reduced motion: one frame, no scroll-driven changes, no moment dim', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/operations');
  await page.locator('#survey').scrollIntoViewIfNeeded();
  await expect(page.locator('#ops-scene')).toHaveAttribute('data-state', 'paused', LIVE);
  const a = (await ops(page))!.frame;
  await page.waitForTimeout(600);
  await center(page, '[data-moment="1"]');
  await page.waitForTimeout(300);
  await center(page, '#depot');
  await page.waitForTimeout(300);
  const b = (await ops(page))!;
  expect(b.frame).toBe(a);
  expect(b.moment).toBe(false);
  await expect(page.locator('#ops-scene')).not.toHaveAttribute('data-moment');
});

test('pauses off-screen', async ({ page }) => {
  await page.goto('/operations');
  await page.locator('#survey').scrollIntoViewIfNeeded();
  await expect(page.locator('#ops-scene')).toHaveAttribute('data-state', 'live', LIVE);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(page.locator('#ops-scene')).toHaveAttribute('data-state', 'paused');
});

test('resize between wide and tall keeps working', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/operations');
  await center(page, '#landing');
  await expect(page.locator('#ops-scene')).toHaveAttribute('data-state', 'live', LIVE);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const slot = await page.locator('.scene-slot').boundingBox();
  expect(slot!.height).toBeLessThan(844 * 0.5);
  const before = (await ops(page))!.frame;
  await page.waitForTimeout(300);
  expect((await ops(page))!.frame).toBeGreaterThan(before);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(400);
  expect(errors).toEqual([]);
});

test('WebGL context loss restores the still', async ({ page }) => {
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    const w = window as unknown as { __gls: unknown[] };
    w.__gls = [];
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: Parameters<typeof orig>) {
      const ctx = orig.apply(this, args);
      if (ctx && String(args[0]).startsWith('webgl')) w.__gls.push(ctx);
      return ctx;
    } as typeof orig;
  });
  await page.goto('/operations');
  await page.locator('#survey').scrollIntoViewIfNeeded();
  const stage = page.locator('#ops-scene');
  await expect(stage).toHaveAttribute('data-state', 'live', LIVE);
  await page.evaluate(() => {
    for (const gl of (window as unknown as { __gls: WebGL2RenderingContext[] }).__gls) gl.getExtension('WEBGL_lose_context')?.loseContext();
  });
  await expect(stage).toHaveAttribute('data-state', 'static');
  await expect(stage.locator('canvas')).toHaveCount(0);
  await expect(stage.locator('img.still')).toBeVisible();
});

const dotOpacities = (page: Page, sel: string) => page.locator(sel).evaluateAll((els) => els.map((e) => getComputedStyle(e).opacity));

test('dots fill in when their stage arrives (motion on)', async ({ page }) => {
  await page.goto('/operations');
  await page.waitForTimeout(500);
  const before = await dotOpacities(page, '#extraction .dot.on');
  expect(before.at(-1)).not.toBe('1');
  await page.locator('#extraction .dots').scrollIntoViewIfNeeded();
  await page.waitForTimeout(1500);
  expect((await dotOpacities(page, '#extraction .dot.on')).every((o) => o === '1')).toBe(true);
});

test('a cinematic line types in when it arrives, and reads in full to screen readers from the start', async ({ page }) => {
  await page.goto('/operations');
  const band = page.locator('[data-moment="1"]');
  expect(await band.ariaSnapshot()).toContain(LINES[1]);
  await band.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  const partial = await band.locator('.moment-line').textContent();
  expect(partial!.length).toBeLessThan(LINES[1].length);
  expect(await band.ariaSnapshot()).toContain(LINES[1]);
  await expect(band.locator('.moment-line')).toHaveText(LINES[1], { timeout: 4000 });
});

// ---- final review fixes
const effects = (page: Page) => page.evaluate(() => (window as unknown as { suroguoOps: { effects: number[] } }).suroguoOps.effects);

test('scrolling on while the model loads: the first live frame already shows the reached stage', async ({ page }) => {
  await page.route(BENNU, async (r) => { await new Promise((f) => setTimeout(f, 3000)); await r.continue(); });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/operations');
  await page.waitForTimeout(400); // the scene has started loading at the Survey stage
  await center(page, '#processing');
  await expect(page.locator('#ops-scene')).toHaveAttribute('data-state', 'live', LIVE);
  const fx = await effects(page);
  expect(fx[0]).toBeLessThan(0.1); // survey grid not shown
  expect(fx[3]).toBeGreaterThan(0.9); // fuel line already there
});

test('the moment dim eases rather than snapping', async ({ page }) => {
  await page.goto('/operations');
  await page.locator('#survey').scrollIntoViewIfNeeded();
  await expect(page.locator('#ops-scene')).toHaveAttribute('data-state', 'live', LIVE);
  await page.waitForTimeout(1200); // the canvas fade-in has finished
  const samples = await page.evaluate(async () => {
    const c = document.querySelector('#ops-scene canvas')!;
    document.getElementById('ops-scene')!.dataset.moment = '';
    const out: number[] = [];
    for (let i = 0; i < 12; i++) { await new Promise((r) => setTimeout(r, 30)); out.push(Number(getComputedStyle(c).opacity)); }
    return out;
  });
  expect(samples.some((o) => o > 0.4 && o < 0.95)).toBe(true);
});

test('labels dim with the scene during a moment', async ({ page }) => {
  await page.goto('/operations');
  await center(page, '#landing');
  await expect(page.locator('#ops-scene')).toHaveAttribute('data-state', 'live', LIVE);
  await center(page, '[data-moment="1"]');
  await expect.poll(async () => (await ops(page))?.moment).toBe(true);
  await expect.poll(() => page.locator('#ops-scene .labels').evaluate((e) => Number(getComputedStyle(e).opacity))).toBeLessThan(0.5);
});

test('reduced motion always draws the survey frame (matching the still), whatever stage the visitor lands on', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/operations#depot');
  await expect(page.locator('#ops-scene')).toHaveAttribute('data-state', 'paused', LIVE);
  const fx = await effects(page);
  expect(fx[0]).toBe(1);
  expect(fx[4]).toBe(0);
  expect((await ops(page))!.stage).toBe(0);
  expect(await page.locator('#ops-scene .ops-label').evaluate((e) => getComputedStyle(e).opacity)).toBe('0');
});

test('the stage rail lists the five stages as anchors and marks the one under the viewport middle', async ({ page }) => {
  await page.goto('/operations');
  const tabs = page.getByRole('navigation', { name: 'Stages' }).getByRole('link');
  await expect(tabs).toHaveText(['01 Survey', '02 Landing', '03 Extraction', '04 Processing', '05 Depot']);
  await expect(tabs.nth(2)).toHaveAttribute('href', '#extraction');
  for (const [id, i] of [['extraction', 2], ['landing', 1], ['depot', 4]] as const) {
    await center(page, `#${id}`);
    await expect(tabs.nth(i)).toHaveAttribute('aria-current', 'step');
    await expect(page.locator('.stage-rail a[aria-current]')).toHaveCount(1);
  }
});

for (const [w, h] of [[1440, 900], [375, 800]] as const) {
  test(`a rail tab jumps to its stage and the title lands clear of the rail and scene: ${w}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/operations');
    await page.locator('.stage-rail a[href="#processing"]').click();
    await expect(page).toHaveURL(/#processing$/);
    const rail = (await page.locator('.stage-rail').boundingBox())!;
    expect(rail.y).toBe(0); // stuck to the top
    const title = page.locator('#processing h2');
    await expect.poll(async () => (await title.boundingBox())!.y).toBeGreaterThanOrEqual(rail.height);
    const still = (await page.locator('.scene-slot').boundingBox())!;
    const t = (await title.boundingBox())!;
    if (w < 768) expect(t.y).toBeGreaterThanOrEqual(still.y + still.height - 1);
    await expect(page.locator('.stage-rail a[href="#processing"]')).toHaveAttribute('aria-current', 'step');
  });
}

test('stage docs read as panels: "03 / 05" index and a large numeral', async ({ page }) => {
  await page.goto('/operations');
  await expect(page.locator('#extraction .num')).toHaveText('Stage 03 / 05');
  await expect(page.locator('#extraction .big')).toHaveText('03');
});
