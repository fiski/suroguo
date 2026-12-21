import { test, expect } from '@playwright/test';
import { FRONT_ROUTES } from './routes';

test('home hero', async ({ page }) => {
  await page.goto('/corporate');
  await expect(page.getByRole('heading', { level: 1, name: 'Voyage 2030' })).toBeVisible();
  await expect(page.locator('.hero .type-line')).toHaveText('Recruiting starts now.');
  await expect(page.locator('main a[href="/apply"]').first()).toBeVisible();
  await expect(page.locator('main a[href="/missions/bennu"]').first()).toBeVisible();
  await expect(page.locator('main a[href="/missions/ryugu"]').first()).toBeVisible();
});

test('mission page', async ({ page }) => {
  await page.goto('/missions/ryugu');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('162173 Ryugu');
  await expect(page.locator('main')).toContainText('Deviation');
  await expect(page.locator('main')).toContainText('83');
  await expect(page.locator('#deviation')).toHaveCount(1);
});

test('missions index lists both targets', async ({ page }) => {
  await page.goto('/missions');
  await expect(page.locator('main')).toContainText('101955 Bennu');
  await expect(page.locator('main')).toContainText('162173 Ryugu');
});

test('vision', async ({ page }) => {
  await page.goto('/vision');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('The Mission & Vision');
  await expect(page.locator('main')).toContainText('at any cost');
});

test('careers', async ({ page }) => {
  await page.goto('/careers');
  const roles = page.locator('[data-role]');
  expect(await roles.count()).toBeGreaterThanOrEqual(3);
  for (const role of await roles.all()) {
    await expect(role.locator('a[href^="/apply"]')).toHaveCount(1);
  }
});

test('credits', async ({ page }) => {
  await page.goto('/credits');
  for (const source of ['ESO', 'NASA', 'JAXA']) await expect(page.locator('main')).toContainText(source);
  await expect(page.locator('main')).toContainText('Home page asteroid (3D model of 1I/ʻOumuamua)');
  await expect(page.locator('main')).toContainText('Operations page asteroid (3D model of 101955 Bennu)');
});

for (const route of FRONT_ROUTES) {
  test(`no fiction disclosure: ${route}`, async ({ page }) => {
    await page.goto(route);
    const text = await page.locator('body').innerText();
    expect(text).not.toMatch(/fiction|fictional|not a real|parody/i);
  });

  test(`front never links into archive: ${route}`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator('a[href*="/portal/archive"]')).toHaveCount(0);
  });
}
