import { test, expect } from '@playwright/test';
import { ROUTES } from './routes';

// Every public page: the front door and the corporate desktop.
for (const route of ['/', ...ROUTES]) {
  test(`no fiction disclosure: ${route}`, async ({ page }) => {
    await page.goto(route);
    const text = await page.locator('body').innerText();
    expect(text).not.toMatch(/fiction|fictional|not a real|parody/i);
  });

  test(`never links into the archive: ${route}`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator('a[href*="/portal/archive"]')).toHaveCount(0);
  });
}

test('the old v1 pages are gone', async ({ request }) => {
  for (const route of ['/vision', '/v2', '/v2/careers']) {
    expect((await request.get(route, { maxRedirects: 0 })).status(), route).toBe(404);
  }
});
