import { test, expect } from '@playwright/test';

const opacities = (page: import('@playwright/test').Page, sel: string) =>
  page.locator(sel).evaluateAll((els) => els.map((e) => getComputedStyle(e).opacity));

test('revealed sections end fully visible after scrolling through', async ({ page }) => {
  await page.goto('/');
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
  await page.goto('/');
  await page.waitForTimeout(500);
  const last = page.locator('[data-reveal]').last();
  expect(await last.evaluate((e) => getComputedStyle(e).opacity)).not.toBe('1');
});

test.describe('without javascript', () => {
  test.use({ javaScriptEnabled: false });
  test('everything is visible', async ({ page }) => {
    await page.goto('/');
    expect((await opacities(page, '[data-reveal]')).every((o) => o === '1')).toBe(true);
  });
});

test('reduced motion: no hidden states and no split text', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  expect((await opacities(page, '[data-reveal]')).every((o) => o === '1')).toBe(true);
  await expect(page.locator('[data-type] span')).toHaveCount(0);
});

// Task 3 re-homes the readouts
test.fixme('typed labels keep their final text for eyes and screen readers', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(2000);
  const dd = page.locator('.hud-tl dd').first();
  // splitText keeps one visually-hidden copy for assistive tech and hides the animated letters from it
  const parts = await dd.evaluate((el) => {
    const spoken = el.firstElementChild?.textContent ?? ''; // the visually-hidden copy comes first
    return { spoken, seen: (el.textContent ?? '').slice(spoken.length) };
  });
  expect(parts.spoken).toBe('Survey target 09 · Candidate');
  expect(parts.seen).toBe('Survey target 09 · Candidate');
});

test('a runtime error in the motion script still reveals everything', async ({ page }) => {
  await page.addInitScript(() => {
    // break something motion.ts needs after it has started running
    (window as unknown as { IntersectionObserver: unknown }).IntersectionObserver = function () { throw new Error('boom'); };
  });
  await page.goto('/');
  await page.waitForTimeout(3200);
  expect((await opacities(page, '[data-reveal]')).every((o) => o === '1')).toBe(true);
});
