import { test, expect } from '@playwright/test';

test('the line cycles to the next one', async ({ page }) => {
  await page.goto('/corporate');
  await expect(page.locator('.hero .type-line')).toHaveText('Forty-eight places.', { timeout: 10000 });
});

test('screen readers get all four lines once', async ({ page }) => {
  await page.goto('/corporate');
  await expect(page.locator('.hero .lede .sr-only')).toHaveText('Recruiting starts now. Forty-eight places. One asteroid. Leaving September 2030.');
  await expect(page.locator('.hero .type-line')).toHaveAttribute('aria-hidden', 'true');
});

test('reduced motion: no cycling', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/corporate');
  await page.waitForTimeout(6500);
  await expect(page.locator('.hero .type-line')).toHaveText('Recruiting starts now.');
});

test('pauses off-screen and resumes cleanly', async ({ page }) => {
  await page.goto('/corporate');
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
    await page.goto('/corporate');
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
