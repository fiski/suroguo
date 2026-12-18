import { test, expect, type Page } from '@playwright/test';

const LIVE = { timeout: 15000 };
const HERO_MODEL = '**/models/hero-asteroid.glb';
const frames = (page: Page) => page.evaluate(() => (window as unknown as { suroguoAsteroid: { frame: number } }).suroguoAsteroid.frame);

test('headline and sign-up visible before 3D loads', async ({ page }) => {
  await page.route(HERO_MODEL, () => {}); // never resolves
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Voyage 2030' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Join the journey' })).toHaveAttribute('href', '/apply');
  await expect(page.locator('#hero-asteroid')).toHaveAttribute('data-state', 'static');
});

test('goes live and animates', async ({ page }) => {
  const heroModel = page.waitForResponse((r) => r.url().endsWith('/models/hero-asteroid.glb') && r.ok());
  await page.goto('/');
  await heroModel;
  await expect(page.locator('#hero-asteroid')).toHaveAttribute('data-state', 'live', LIVE);
  const a = await frames(page);
  await page.waitForTimeout(600);
  expect(await frames(page)).toBeGreaterThan(a);
});

test('model failure keeps fallback', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(HERO_MODEL, (r) => r.abort());
  await page.goto('/');
  await page.waitForTimeout(1500);
  await expect(page.locator('#hero-asteroid')).toHaveAttribute('data-state', 'static');
  await expect(page.locator('#hero-asteroid img.still')).toBeVisible();
  expect(await page.locator('#hero-asteroid img.still').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('reduced motion: one still frame', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('#hero-asteroid')).toHaveAttribute('data-state', 'paused', LIVE);
  const a = await frames(page);
  await page.waitForTimeout(800);
  expect(await frames(page)).toBe(a);
});

test('pauses off-screen', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#hero-asteroid')).toHaveAttribute('data-state', 'live', LIVE);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(page.locator('#hero-asteroid')).toHaveAttribute('data-state', 'paused');
});

test('resize to phone keeps no horizontal scroll', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#hero-asteroid')).toHaveAttribute('data-state', 'live', LIVE);
  await page.setViewportSize({ width: 375, height: 800 });
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

// Task 3 re-homes the readouts
test.fixme('countdown shows days to departure', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#hud-countdown')).toHaveText(/T-\d+D \d{2}:\d{2}:\d{2}/);
});

test('three.js loads on the home page only', async ({ page }) => {
  const urls: string[] = [];
  page.on('request', (r) => urls.push(r.url()));
  await page.goto('/missions');
  await page.waitForLoadState('networkidle');
  expect(urls.filter((u) => /three|asteroid\.glb|draco/.test(u))).toEqual([]);
});

test('WebGL context loss restores the still image', async ({ page }) => {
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
  await page.goto('/');
  const stage = page.locator('#hero-asteroid');
  await expect(stage).toHaveAttribute('data-state', 'live', LIVE);
  await page.evaluate(() => {
    for (const gl of (window as unknown as { __gls: WebGL2RenderingContext[] }).__gls) gl.getExtension('WEBGL_lose_context')?.loseContext();
  });
  await expect(stage).toHaveAttribute('data-state', 'static');
  await expect(stage.locator('canvas')).toHaveCount(0);
  await expect(stage.locator('img.still')).toBeVisible();
});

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
