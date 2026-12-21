import { test, expect } from '@playwright/test';
import { LINES } from '../../src/lib/operations';

test.use({ javaScriptEnabled: false });

for (const route of ['/apply', '/portal']) {
  test(`form cannot submit before its script runs: ${route}`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator('form button[type=submit]')).toBeDisabled();
  });
}

test('home hero works without javascript', async ({ page }) => {
  await page.goto('/corporate');
  await expect(page.locator('#hero-asteroid img.still')).toBeVisible();
  await page.locator('#survey-grid').scrollIntoViewIfNeeded();
  await expect(page.locator('#survey-grid img.still')).toBeVisible();
  await expect(page.locator('.orbit').getByText('Voyage 2030')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Voyage 2030' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Join the journey' })).toBeVisible();
  await expect(page.locator('.hero .type-line')).toHaveText('Recruiting starts now.');
});

test('operations page is complete without javascript', async ({ page }) => {
  await page.goto('/operations');
  for (const doc of await page.locator('.stage-doc').all()) {
    await doc.scrollIntoViewIfNeeded();
    await expect(doc).toBeVisible();
  }
  await expect(page.locator('.moment-line')).toHaveText([...LINES]);
  await page.locator('.story').scrollIntoViewIfNeeded();
  await expect(page.locator('#ops-scene img.still')).toBeVisible();
});

test('operations: on a phone the still never covers the first stage title', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/operations');
  const h2 = page.locator('.stage-doc h2').first();
  await h2.scrollIntoViewIfNeeded();
  const a = (await page.locator('#ops-scene img.still').boundingBox())!;
  const b = (await h2.boundingBox())!;
  const overlap = a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  expect(overlap).toBe(false);
});
