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
  expect((await page.locator('#ascii-asteroid').textContent())!.trim().length).toBeGreaterThan(100);
  await expect(page.getByRole('heading', { level: 1, name: 'Voyage 2030' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Join the journey' })).toBeVisible();
});
