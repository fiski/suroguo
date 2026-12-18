import { test, expect } from '@playwright/test';

test.use({ javaScriptEnabled: false });

for (const route of ['/apply', '/portal']) {
  test(`form cannot submit before its script runs: ${route}`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator('form button[type=submit]')).toBeDisabled();
  });
}

test('home hero works without javascript', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#hero-asteroid img.still')).toBeVisible();
  await page.locator('#survey-grid').scrollIntoViewIfNeeded();
  await expect(page.locator('#survey-grid img.still')).toBeVisible();
  await expect(page.locator('.orbit').getByText('Voyage 2030')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Voyage 2030' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Join the journey' })).toBeVisible();
  await expect(page.locator('.hero .type-line')).toHaveText('Recruiting starts now.');
});
