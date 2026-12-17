import { test, expect } from '@playwright/test';

const LIVE = { timeout: 15000 };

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
  await expect(pre).toHaveAttribute('data-state', 'live', LIVE);
  const a = await pre.textContent();
  await page.waitForTimeout(600);
  expect(await pre.textContent()).not.toBe(a);
});

test('model failure keeps fallback', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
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
  await expect(pre).toHaveAttribute('data-state', 'paused', LIVE);
  const a = await pre.textContent();
  await page.waitForTimeout(800);
  expect(await pre.textContent()).toBe(a);
});

test('pauses off-screen', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#ascii-asteroid')).toHaveAttribute('data-state', 'live', LIVE);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(page.locator('#ascii-asteroid')).toHaveAttribute('data-state', 'paused');
});

test('resize to phone keeps no horizontal scroll', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#ascii-asteroid')).toHaveAttribute('data-state', 'live', LIVE);
  await page.setViewportSize({ width: 375, height: 800 });
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test('countdown shows days to departure', async ({ page }) => {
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

test('WebGL context loss restores the static frame', async ({ page }) => {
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
  const pre = page.locator('#ascii-asteroid');
  await expect(pre).toHaveAttribute('data-state', 'live', LIVE);
  await page.evaluate(() => {
    for (const gl of (window as unknown as { __gls: WebGL2RenderingContext[] }).__gls) gl.getExtension('WEBGL_lose_context')?.loseContext();
  });
  await expect(pre).toHaveAttribute('data-state', 'static');
  await page.waitForTimeout(300);
  expect((await pre.textContent())!.trim().length).toBeGreaterThan(100);
});
