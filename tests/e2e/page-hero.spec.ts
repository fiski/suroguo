import { test, expect } from '@playwright/test';

// Pages that open with the full-height PageHero: title, statement, and the id the arrow scrolls to.
const HEROES = [
  { route: '/vision', h1: 'Our Mission & Vision', target: 'charter' },
  { route: '/careers', h1: 'Careers', target: 'roles' },
  { route: '/missions', h1: 'Missions', target: 'targets' },
  { route: '/apply', h1: 'Join the journey', target: 'sign-up' },
] as const;

for (const { route, h1, target } of HEROES) {
  test(`${route}: the hero fills the first screen and its arrow leads to #${target}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(route);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(h1);
    const bottom = await page.locator('.page-hero').evaluate((e) => e.getBoundingClientRect().bottom);
    expect(bottom).toBeGreaterThan(900 * 0.8);
    expect(bottom).toBeLessThanOrEqual(900);
    const arrow = page.locator('.page-hero .ph-down');
    await expect(arrow).toHaveAttribute('href', `#${target}`);
    await expect(page.locator(`#${target}`)).toHaveCount(1);
    await arrow.click();
    // at the top, or as near as a short page allows
    await expect.poll(() => page.locator(`#${target}`).evaluate((e) => e.getBoundingClientRect().top)).toBeLessThan(900 * 0.25);
  });

  test(`${route}: no horizontal scroll at phone width with the hero`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto(route);
    await expect(page.locator('.page-hero h1')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  });
}

test('vision: the charter image gets its 21:9 crop and muted grade', async ({ page }) => {
  await page.goto('/vision');
  const img = page.locator('.hero-img img');
  const style = await img.evaluate((e) => ({ filter: getComputedStyle(e).filter, ratio: getComputedStyle(e).aspectRatio }));
  expect(style.filter).toContain('grayscale(0.7)');
  expect(style.ratio).toBe('21 / 9');
});

test('role links from careers land on the sign-up form with the role chosen', async ({ page }) => {
  await page.goto('/careers');
  const link = page.locator('[data-role] a[href^="/apply"]').first();
  const role = await link.locator('xpath=ancestor::li').getAttribute('data-role');
  await link.click();
  await expect(page).toHaveURL(new RegExp(`/apply\\?role=${role}#sign-up$`));
  await expect(page.getByLabel('Role')).toHaveValue(role!);
  await expect(page.getByLabel('Full name')).toBeInViewport();
});
