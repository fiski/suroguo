import { test, expect } from '@playwright/test';

test.use({ javaScriptEnabled: false });

for (const route of ['/apply', '/portal']) {
  test(`form cannot submit before its script runs: ${route}`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator('form button[type=submit]')).toBeDisabled();
  });
}
