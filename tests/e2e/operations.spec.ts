import { test, expect } from '@playwright/test';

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
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Operations', exact: true })).toHaveAttribute('href', '/operations');
});
