import { test, expect } from '@playwright/test';
import { FRONT_ROUTES } from './routes';

test('home has header nav', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Main' });
  for (const name of ['About', 'Missions', 'Careers', 'Sign up']) {
    await expect(nav.getByRole('link', { name, exact: true })).toBeVisible();
  }
});

test('footer has credits link', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('footer a[href="/credits"]')).toHaveCount(1);
});

test('footer has plain link columns and keeps the staff clue', async ({ page }) => {
  await page.goto('/');
  expect(await page.locator('footer nav ul').count()).toBeGreaterThanOrEqual(3);
  await expect(page.locator('footer a[data-clue="portal-entry"]')).toHaveCount(1);
});

for (const route of FRONT_ROUTES) {
  test(`no horizontal scroll at phone width: ${route}`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto(route);
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width).toBeLessThanOrEqual(375);
  });
}

test('footer names the company and in-world year', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('footer')).toContainText('Suroguo Mining Corporation');
  await expect(page.locator('footer')).toContainText('© 2027');
  await expect(page.locator('body')).not.toContainText('Deep Resource');
});

test('bennu timeline has the 2030 departure', async ({ page }) => {
  await page.goto('/missions/bennu');
  await expect(page.locator('#voyage-2030')).toContainText('Voyage 2030 departs');
});
