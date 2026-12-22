import { test, expect } from '@playwright/test';
import { FRONT_ROUTES } from './routes';

test('home has header nav', async ({ page }) => {
  await page.goto('/corporate');
  const nav = page.getByRole('navigation', { name: 'Main' });
  for (const name of ['About', 'Missions', 'Operations', 'Careers', 'Sign up']) {
    await expect(nav.getByRole('link', { name, exact: true })).toBeVisible();
  }
});

test('footer has credits link', async ({ page }) => {
  await page.goto('/corporate');
  await expect(page.locator('footer a[href="/credits"]')).toHaveCount(1);
});

test('footer has plain link columns and keeps the staff clue', async ({ page }) => {
  await page.goto('/corporate');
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
  await page.goto('/corporate');
  await expect(page.locator('footer')).toContainText('Suroguo Mining Corporation');
  await expect(page.locator('footer')).toContainText('© 2027');
  await expect(page.locator('body')).not.toContainText('Deep Resource');
});

test('bennu timeline has the 2030 departure', async ({ page }) => {
  await page.goto('/missions/bennu');
  await expect(page.locator('#voyage-2030')).toContainText('Voyage 2030 departs');
});

test('header: heavy two-line wordmark and a solid sign-up button', async ({ page }) => {
  await page.goto('/missions');
  const brand = page.locator('.site-header .brand');
  await expect(brand).toContainText('Suroguo');
  await expect(brand).toContainText('Mining Corporation');
  const cta = page.locator('.site-header a.cta[href="/apply"]');
  await expect(cta).toBeVisible();
  await expect(cta).toHaveText(/Sign up/);
  expect(await cta.evaluate((e) => getComputedStyle(e).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)');
});

test('header: crew id under the button on desktop, not on phones', async ({ page }) => {
  await page.goto('/corporate');
  await expect(page.locator('.site-header .badge')).toHaveText(/SMC-2030-48/);
  await expect(page.locator('.site-header .badge')).toBeVisible();
  await page.setViewportSize({ width: 375, height: 800 });
  await expect(page.locator('.site-header .badge')).toBeHidden();
  for (const name of ['About', 'Missions', 'Operations', 'Careers', 'Sign up']) {
    await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name, exact: true })).toBeVisible();
  }
});

for (const width of [320, 375, 800, 896, 900, 1024, 1440]) {
  test(`header: links keep apart and nothing scrolls sideways at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/vision');
    const boxes = await page.locator('.site-header ul a').evaluateAll((as) => as.map((a) => a.getBoundingClientRect().toJSON()));
    for (let i = 1; i < boxes.length; i++) expect(boxes[i].left - boxes[i - 1].right).toBeGreaterThanOrEqual(4);
    const brand = page.locator('.site-header .name');
    expect(await brand.evaluate((e) => e.getClientRects().length && e.getBoundingClientRect().height)).toBeLessThan(50); // two lines, never three
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test('footer: poster masthead with the voyage rows and numbered columns', async ({ page }) => {
  await page.goto('/corporate');
  const mast = page.locator('footer .mast');
  for (const row of ['Voyage 2030', 'Crew selection open', 'Departs 01.09.2030']) await expect(mast).toContainText(row);
  await expect(page.locator('footer .cols .label')).toHaveText([/^01\s*Company/, /^02\s*Missions/, /^03\s*System/]);
});

test('v1 header offers the v2 toggle now that v2 is public', async ({ page }) => {
  await page.goto('/corporate');
  await expect(page.locator('[data-v2-toggle]')).toHaveAttribute('href', '/v2');
});
