import { test, expect, type Page } from '@playwright/test';

const LIVE = { timeout: 15000 };
const HERO_MODEL = '**/models/hero-asteroid.glb';
const frames = (page: Page) => page.evaluate(() => (window as unknown as { suroguoAsteroid: { frame: number } }).suroguoAsteroid.frame);

test('headline and sign-up visible before 3D loads', async ({ page }) => {
  await page.route(HERO_MODEL, () => {}); // never resolves
  await page.goto('/corporate');
  await expect(page.getByRole('heading', { level: 1, name: 'Voyage 2030' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Join the journey' })).toHaveAttribute('href', '/apply');
  await expect(page.locator('#hero-asteroid')).toHaveAttribute('data-state', 'static');
  await expect(page.locator('#hero-asteroid')).toHaveAttribute('data-still', 'shown', { timeout: 3500 });
  await expect(page.locator('#hero-asteroid img.still')).toBeVisible();
});

test('goes live and animates', async ({ page }) => {
  const heroModel = page.waitForResponse((r) => r.url().endsWith('/models/hero-asteroid.glb') && r.ok());
  await page.goto('/corporate');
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
  await page.goto('/corporate');
  await page.waitForTimeout(1500);
  await expect(page.locator('#hero-asteroid')).toHaveAttribute('data-state', 'static');
  await expect(page.locator('#hero-asteroid img.still')).toBeVisible();
  expect(await page.locator('#hero-asteroid img.still').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('reduced motion: one still frame', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/corporate');
  await expect(page.locator('#hero-asteroid')).toHaveAttribute('data-state', 'paused', LIVE);
  const a = await frames(page);
  await page.waitForTimeout(800);
  expect(await frames(page)).toBe(a);
});

test('pauses off-screen', async ({ page }) => {
  await page.goto('/corporate');
  await expect(page.locator('#hero-asteroid')).toHaveAttribute('data-state', 'live', LIVE);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(page.locator('#hero-asteroid')).toHaveAttribute('data-state', 'paused');
});

test('resize to phone keeps no horizontal scroll', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/corporate');
  await expect(page.locator('#hero-asteroid')).toHaveAttribute('data-state', 'live', LIVE);
  await page.setViewportSize({ width: 375, height: 800 });
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(400);
  expect(errors).toEqual([]);
});

test('countdown shows days to departure', async ({ page }) => {
  await page.goto('/corporate');
  await expect(page.locator('.closing #hud-countdown')).toHaveText(/T-\d+D \d{2}:\d{2}:\d{2}/);
});

test('three.js loads only on the home, operations and 3D mission pages', async ({ page }) => {
  const urls: string[] = [];
  page.on('request', (r) => urls.push(r.url()));
  await page.goto('/missions');
  await page.waitForLoadState('networkidle');
  expect(urls.filter((u) => /three|asteroid\.glb|draco/.test(u))).toEqual([]);
  urls.length = 0;
  await page.goto('/careers');
  await page.waitForLoadState('networkidle');
  expect(urls.filter((u) => /three|asteroid\.glb|bennu\.glb|draco/.test(u))).toEqual([]);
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
  await page.goto('/corporate');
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
    await page.goto('/corporate');
    const bottom = await page.locator('.hero').evaluate((e) => e.getBoundingClientRect().bottom);
    expect(bottom).toBeGreaterThanOrEqual(h * 0.74);
    expect(bottom).toBeLessThanOrEqual(h * 0.86);
    const targets = await page.locator('.targets').evaluate((e) => e.getBoundingClientRect().top + parseFloat(getComputedStyle(e).paddingTop));
    expect(targets).toBeLessThan(h);
  });
}

test('hero is calm: no readouts, one button', async ({ page }) => {
  await page.goto('/corporate');
  await expect(page.locator('.hero dl.hud')).toHaveCount(0);
  await expect(page.locator('.hero a.button')).toHaveCount(1);
  await expect(page.locator('.hero a[href="/missions"]')).toHaveCount(0);
});

test('header overlays the hero on the home page only', async ({ page }) => {
  await page.goto('/corporate');
  const [hdr, hero] = await Promise.all([
    page.locator('.site-header').evaluate((e) => e.getBoundingClientRect().top),
    page.locator('.hero').evaluate((e) => e.getBoundingClientRect().top),
  ]);
  expect(hero).toBe(hdr);
  await page.goto('/missions');
  await expect(page.locator('.site-header')).not.toHaveClass(/overlay/);
});

type H = { sunrise: boolean; sunriseProgress: number; frame: number };
const handle = (page: Page) => page.evaluate(() => {
  const h = (window as unknown as { suroguoAsteroid: H }).suroguoAsteroid;
  return { sunrise: h.sunrise, sunriseProgress: h.sunriseProgress, frame: h.frame };
});

test('fast load: sunrise from dark, still never shown', async ({ page }) => {
  await page.goto('/corporate');
  await expect(page.locator('#hero-asteroid')).toHaveAttribute('data-state', 'live', LIVE);
  expect((await handle(page)).sunrise).toBe(true);
  await expect(page.locator('#hero-asteroid')).toHaveAttribute('data-still', 'wait');
});

test('slow load: still first, then a lit canvas without sunrise', async ({ page }) => {
  await page.route(HERO_MODEL, async (r) => { await new Promise((f) => setTimeout(f, 4000)); await r.continue(); });
  await page.goto('/corporate');
  await expect(page.locator('#hero-asteroid')).toHaveAttribute('data-still', 'shown', { timeout: 3500 });
  await expect(page.locator('#hero-asteroid img.still')).toBeVisible();
  await expect(page.locator('#hero-asteroid')).toHaveAttribute('data-state', 'live', LIVE);
  const h = await handle(page);
  expect(h.sunrise).toBe(false);
  expect(h.sunriseProgress).toBe(1);
});

test('sunrise pauses off-screen and continues on return', async ({ page }) => {
  await page.goto('/corporate');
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
  await page.goto('/corporate');
  await expect(page.locator('#hero-asteroid')).toHaveAttribute('data-still', 'shown', { timeout: 1500 });
});

test('reduced motion draws exactly one frame', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/corporate');
  await expect(page.locator('#hero-asteroid')).toHaveAttribute('data-state', 'paused', LIVE);
  await page.waitForTimeout(1000); // let the resize observer's first callback run
  expect((await handle(page)).frame).toBe(1);
});

test('countdown never jumps back to its build-time value', async ({ page }) => {
  await page.goto('/corporate');
  const secs = (s: string) => {
    const m = /T-(\d+)D (\d{2}):(\d{2}):(\d{2})/.exec(s);
    return m ? ((+m[1] * 24 + +m[2]) * 60 + +m[3]) * 60 + +m[4] : NaN;
  };
  const seen: number[] = [];
  for (let i = 0; i < 30; i++) {
    seen.push(secs((await page.locator('#hud-countdown').textContent()) ?? ''));
    await page.waitForTimeout(100);
  }
  // after the first live tick, time to departure only goes down
  const live = seen.slice(seen.findIndex((v, i) => i > 0 && v !== seen[0]) >= 0 ? 1 : 0);
  for (let i = 1; i < live.length; i++) expect(live[i]).toBeLessThanOrEqual(live[i - 1]);
});

for (const [w, h, mode] of [[1440, 900, 'wide'], [1024, 768, 'wide'], [820, 1180, 'tall'], [768, 1024, 'tall'], [375, 800, 'tall']] as const) {
  test(`3D framing, still and layout agree: ${w}x${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/corporate');
    await expect(page.locator('#hero-asteroid')).toHaveAttribute('data-state', 'live', LIVE);
    expect(await page.evaluate(() => (window as unknown as { suroguoAsteroid: { framing: string } }).suroguoAsteroid.framing)).toBe(mode);
    const src = await page.locator('#hero-asteroid img.still').evaluate((i: HTMLImageElement) => i.currentSrc);
    expect(src.endsWith(mode === 'tall' ? '/asteroid-hero-phone.webp' : '/asteroid-hero.webp')).toBe(true);
    const box = await page.locator('.hero-asteroid').evaluate((e) => e.getBoundingClientRect().height);
    const hero = await page.locator('.hero').evaluate((e) => e.getBoundingClientRect().height);
    if (mode === 'tall') expect(box).toBeLessThan(hero);
    else expect(box).toBe(hero);
  });
}

test('no header line cuts across the hero; other pages keep it', async ({ page }) => {
  const border = () => page.locator('.site-header').evaluate((e) => getComputedStyle(e).borderBottomWidth);
  await page.goto('/corporate');
  expect(await border()).toBe('0px');
  await page.goto('/missions');
  expect(await border()).toBe('1px');
});

test('no numbered section rules on the home page; the operations teaser links through', async ({ page }) => {
  await page.goto('/corporate');
  await expect(page.locator('.section-header')).toHaveCount(0);
  await expect(page.locator('.ops-teaser a[href="/operations"]')).toBeVisible();
});
