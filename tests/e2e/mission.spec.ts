import { test, expect } from '@playwright/test';

const LIVE = { timeout: 15000 };

test('Ryugu mission page: the 3D asteroid goes live and turns', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/missions/ryugu');
  const stage = page.locator('.mission-asteroid');
  await expect(stage).toHaveAttribute('role', 'img');
  await expect(stage).toHaveAttribute('aria-label', /Ryugu/);
  await expect(stage).toHaveAttribute('data-state', 'live', LIVE);
  await expect(stage.locator('canvas')).toHaveCount(1);
  const frame = () => page.evaluate(() => (window as unknown as { suroguoMission?: { frame: number } }).suroguoMission?.frame ?? 0);
  const f0 = await frame();
  await expect.poll(frame).toBeGreaterThan(f0);
  expect(errors).toEqual([]);
});

test('Ryugu mission page, reduced motion: one frame, paused', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/missions/ryugu');
  const stage = page.locator('.mission-asteroid');
  await expect(stage).toHaveAttribute('data-state', 'paused', LIVE);
  await expect(stage.locator('canvas')).toHaveCount(1);
});

test('Ryugu model failing to load keeps the still', async ({ page }) => {
  await page.route('**/models/ryugu.glb', (r) => r.abort());
  await page.goto('/missions/ryugu');
  const stage = page.locator('.mission-asteroid');
  await expect(stage.locator('img.still')).toBeVisible();
  await page.waitForTimeout(1000);
  await expect(stage).toHaveAttribute('data-state', 'static');
  await expect(stage.locator('canvas')).toHaveCount(0);
});

test('Bennu mission page keeps its photo and loads no 3D', async ({ page }) => {
  const urls: string[] = [];
  page.on('request', (r) => urls.push(r.url()));
  await page.goto('/missions/bennu');
  await page.waitForLoadState('networkidle');
  await expect(page.locator('.head img[data-clue="crew-target"]')).toBeVisible();
  expect(urls.filter((u) => /three|\.glb|draco/.test(u))).toEqual([]);
});

test.describe('without javascript', () => {
  test.use({ javaScriptEnabled: false });
  test('Ryugu mission page shows the still', async ({ page }) => {
    await page.goto('/missions/ryugu');
    await expect(page.locator('.mission-asteroid img.still')).toBeVisible();
  });
});
