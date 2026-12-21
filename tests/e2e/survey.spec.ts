import { test, expect, type Page } from '@playwright/test';

const LIVE = { timeout: 15000 };
const frames = (page: Page) => page.evaluate(() => (window as unknown as { suroguoSurvey: { frame: number } }).suroguoSurvey.frame);

test('survey grid goes live when scrolled to and animates', async ({ page }) => {
  await page.goto('/corporate');
  const stage = page.locator('#survey-grid');
  await stage.scrollIntoViewIfNeeded();
  await expect(stage).toHaveAttribute('data-state', 'live', LIVE);
  await expect(stage.locator('.cell-label').first()).toContainText(/\d\.\d{2} Mt/);
  const a = await frames(page);
  await page.waitForTimeout(600);
  expect(await frames(page)).toBeGreaterThan(a);
});

test('survey grid pauses off-screen', async ({ page }) => {
  await page.goto('/corporate');
  const stage = page.locator('#survey-grid');
  await stage.scrollIntoViewIfNeeded();
  await expect(stage).toHaveAttribute('data-state', 'live', LIVE);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(stage).toHaveAttribute('data-state', 'paused');
});

test('model failure keeps the survey still', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/models/asteroid.glb', (r) => r.abort());
  await page.goto('/corporate');
  const stage = page.locator('#survey-grid');
  await stage.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1500);
  await expect(stage).toHaveAttribute('data-state', 'static');
  const still = stage.locator('img.still');
  await expect(still).toBeVisible();
  await expect.poll(() => still.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('orbit chart labels the voyage and draws in', async ({ page }) => {
  await page.goto('/corporate');
  const chart = page.locator('.orbit');
  await chart.scrollIntoViewIfNeeded();
  await expect(chart.getByText('Voyage 2030')).toBeVisible();
  await expect(chart.getByText('Survey target 09')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Join Voyage 2030' })).toHaveAttribute('href', '/apply');
});

test('orbit chart plays the voyage on screen and pauses off it', async ({ page }) => {
  await page.goto('/corporate');
  const chart = page.locator('.orbit');
  await chart.scrollIntoViewIfNeeded();
  const readout = chart.locator('.readout');
  await expect(readout).toHaveText(/^Day \d{3} \/ \d{2}\.\d{2}\.\d{4}$/);
  await expect.poll(() => readout.textContent(), { timeout: 8000 }).not.toBe('Day 000 / 01.09.2030');
  const craft = chart.locator('path.craft');
  await expect.poll(() => craft.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  const held = await readout.textContent();
  await page.waitForTimeout(800);
  expect(await readout.textContent()).toBe(held);
});

test('orbit chart holds still under reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/corporate');
  const chart = page.locator('.orbit');
  await chart.scrollIntoViewIfNeeded();
  await expect(chart.locator('.readout')).toBeEmpty();
  await expect(chart.getByText('Survey target 09')).toBeVisible();
});

test('target readouts live in the survey section', async ({ page }) => {
  await page.goto('/corporate');
  await expect(page.locator('.survey .survey-hud')).toContainText('Survey target 09 / Candidate');
  await expect(page.locator('.survey .survey-hud')).toContainText('−62° 40′ 46″');
});

test('survey target sits in a HUD frame: corners, SMC tag and a live UTC clock', async ({ page }) => {
  await page.goto('/corporate');
  const hud = page.locator('#survey-grid .hud');
  await expect(hud.locator('.corner')).toHaveCount(4);
  await expect(hud.locator('.smc')).toHaveText('SMC');
  await expect(hud).toContainText('Survey target 09');
  const clock = hud.locator('.clock');
  await expect(clock).toHaveText(/^\d{2}:\d{2}:\d{2} UTC$/);
  const a = await clock.textContent();
  await page.waitForTimeout(1300);
  expect(await clock.textContent()).not.toBe(a);
});
