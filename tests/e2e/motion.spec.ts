import { test, expect } from '@playwright/test';
import { LINES } from '../../src/lib/operations';

const opacities = (page: import('@playwright/test').Page, sel: string) =>
  page.locator(sel).evaluateAll((els) => els.map((e) => getComputedStyle(e).opacity));

test('revealed sections end fully visible after scrolling through', async ({ page }) => {
  await page.goto('/corporate');
  expect(await page.locator('[data-reveal]').count()).toBeGreaterThan(0);
  const h = await page.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y <= h; y += 400) {
    await page.evaluate((y) => window.scrollTo(0, y), y);
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(1200);
  expect((await opacities(page, '[data-reveal]')).every((o) => o === '1')).toBe(true);
});

test('starts hidden before scrolling in (motion is on)', async ({ page }) => {
  await page.goto('/corporate');
  await page.waitForTimeout(500);
  const last = page.locator('[data-reveal]').last();
  expect(await last.evaluate((e) => getComputedStyle(e).opacity)).not.toBe('1');
});

test.describe('without javascript', () => {
  test.use({ javaScriptEnabled: false });
  test('everything is visible', async ({ page }) => {
    await page.goto('/corporate');
    expect((await opacities(page, '[data-reveal]')).every((o) => o === '1')).toBe(true);
  });
});

test('reduced motion: no hidden states and no split text', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/corporate');
  expect((await opacities(page, '[data-reveal]')).every((o) => o === '1')).toBe(true);
  await expect(page.locator('[data-type] span')).toHaveCount(0);
});

test('typed labels hold their text once after typing in', async ({ page }) => {
  await page.goto('/corporate');
  await page.waitForTimeout(2500);
  const dd = page.locator('.survey-hud dd').first();
  expect(await dd.evaluate((el) => el.textContent)).toBe('Survey target 09 / Candidate');
  await expect(dd.locator('span')).toHaveCount(0);
});

test('a runtime error in the motion script still reveals everything', async ({ page }) => {
  await page.addInitScript(() => {
    // break something motion.ts needs after it has started running
    (window as unknown as { IntersectionObserver: unknown }).IntersectionObserver = function () { throw new Error('boom'); };
  });
  await page.goto('/corporate');
  await page.waitForTimeout(3200);
  expect((await opacities(page, '[data-reveal]')).every((o) => o === '1')).toBe(true);
});

test('operations, reduced motion: dots drawn and cinematic lines complete at load', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/operations');
  await page.waitForTimeout(500);
  expect((await opacities(page, '.dot.on')).every((o) => o === '1')).toBe(true);
  await expect(page.locator('.moment-line')).toHaveText([...LINES]);
});

test.describe('operations without javascript', () => {
  test.use({ javaScriptEnabled: false });
  test('dots drawn and cinematic lines complete at load', async ({ page }) => {
    await page.goto('/operations');
    expect((await opacities(page, '.dot.on')).every((o) => o === '1')).toBe(true);
    await expect(page.locator('.moment-line')).toHaveText([...LINES]);
  });
});
