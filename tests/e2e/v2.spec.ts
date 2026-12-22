import { test, expect, type Page } from '@playwright/test';
import { V2_ROUTES } from './routes';

test.use({ viewport: { width: 1440, height: 900 } });

const errorsOf = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
};
const path = (page: Page) => new URL(page.url()).pathname.replace(/\/+$/, '') || '/';

test('desktop does not scroll', async ({ page }) => {
  const errors = errorsOf(page);
  for (const route of V2_ROUTES) {
    await page.goto(route);
    const { sh, ih } = await page.evaluate(() => ({ sh: document.documentElement.scrollHeight, ih: innerHeight }));
    expect(sh, route).toBeLessThanOrEqual(ih);
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex, nofollow');
  }
  expect(errors).toEqual([]);
});

test('index column lists the five sections and the staff clue', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/v2');
  await expect(page.locator('.v2-index a[href^="/v2/"]')).toHaveCount(5);
  await expect(page.locator('a[data-clue="portal-entry"]')).toBeVisible();
  await expect(page.locator('a[href="/credits"]')).toBeVisible();
  await expect(page.locator('[role=dialog]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('careers tile opens the careers window', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/v2');
  await page.click('[data-tile=careers]');
  await expect(page).toHaveURL(/\/v2\/careers\/?$/);
  const dialog = page.locator('[role=dialog]');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('SYS / CAREERS');
  await expect(page.locator('.v2-index a', { hasText: 'Careers' })).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('[data-clue="crew-phrase"]')).toBeAttached();
  await expect(page.getByText('Mankind was not made to stay home.')).toBeVisible();
  expect(errors).toEqual([]);
});

test('window body scrolls, document does not', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/v2/careers');
  const body = page.locator('.v2-window-body');
  const { sh, ch } = await body.evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight }));
  expect(sh).toBeGreaterThan(ch);
  const box = (await body.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, 2000);
  await expect.poll(() => body.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(errors).toEqual([]);
});

test('Esc and X close the window', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/v2/careers');
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/v2\/?$/);
  await page.goto('/v2/careers');
  await page.click('.v2-close');
  await expect(page).toHaveURL(/\/v2\/?$/);
  expect(errors).toEqual([]);
});

test('back steps out of a window', async ({ page }) => {
  await page.goto('/v2');
  await page.click('[data-tile=careers]');
  await expect(page).toHaveURL(/\/v2\/careers\/?$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/v2\/?$/);
});

test('toggle maps v2 to v1', async ({ page }) => {
  await page.goto('/v2/careers');
  await expect(page.locator('[data-v2-toggle]')).toHaveAttribute('href', '/careers');
});

test('modifier-click is left to the browser', async ({ page, context }) => {
  await page.goto('/v2');
  await page.evaluate(() => {
    const w = window as unknown as { __hit: boolean };
    w.__hit = false;
    const tile = document.querySelector('[data-tile=careers]')!;
    new MutationObserver(() => { if (tile.classList.contains('hit')) w.__hit = true; }).observe(tile, { attributes: true });
  });
  const popup = context.waitForEvent('page', { timeout: 3000 }).catch(() => null);
  await page.click('[data-tile=careers]', { modifiers: ['Control'] });
  await popup;
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as unknown as { __hit: boolean }).__hit)).toBe(false);
  expect(path(page)).toBe('/v2');
});

test('last tile click wins', async ({ page }) => {
  await page.goto('/v2');
  await page.click('[data-tile=careers]');
  await page.click('[data-tile=missions]');
  await page.waitForURL(/\/v2\/missions\/?$/);
  await page.waitForTimeout(600);
  expect(path(page)).toBe('/v2/missions');
});

test('Esc without a window does nothing', async ({ page }) => {
  await page.goto('/v2');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  expect(path(page)).toBe('/v2');
});

for (const vp of [{ width: 375, height: 800 }, { width: 1024, height: 700 }]) {
  test(`small screens scroll the page instead: ${vp.width}x${vp.height}`, async ({ page }) => {
    const errors = errorsOf(page);
    await page.setViewportSize(vp);
    for (const route of V2_ROUTES) {
      await page.goto(route);
      const sw = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(sw, route).toBeLessThanOrEqual(vp.width);
    }
    const clue = page.locator('[data-clue="crew-phrase"]');
    await clue.scrollIntoViewIfNeeded();
    await expect(clue).toBeInViewport();
    expect(errors).toEqual([]);
  });
}

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('reduced motion opens without the flash', async ({ page }) => {
    await page.goto('/v2');
    await page.evaluate(() => {
      const tile = document.querySelector('[data-tile=careers]')!;
      sessionStorage.setItem('hit', '0');
      new MutationObserver(() => { if (tile.classList.contains('hit')) sessionStorage.setItem('hit', '1'); }).observe(tile, { attributes: true });
    });
    await page.click('[data-tile=careers]');
    await expect(page).toHaveURL(/\/v2\/careers\/?$/);
    expect(await page.evaluate(() => sessionStorage.getItem('hit'))).toBe('0');
  });
});

test('text floor', async ({ page }) => {
  await page.goto('/v2/careers');
  const sizes = await page.evaluate(() =>
    [...document.querySelectorAll('.v2-tile, .v2-index a, .v2-window [class*=status], .v2-window [class*=bar]')].map((el) => ({
      el: el.className || el.tagName, size: parseFloat(getComputedStyle(el).fontSize),
    })));
  expect(sizes.length).toBeGreaterThan(0);
  for (const s of sizes) expect(s.size, String(s.el)).toBeGreaterThanOrEqual(11);
});

test.describe('no JS', () => {
  test.use({ javaScriptEnabled: false });
  test('no JS still opens windows', async ({ page }) => {
    await page.goto('/v2/careers');
    await expect(page.locator('[role=dialog]')).toBeVisible();
    await expect(page.locator('[data-clue="crew-phrase"]')).toBeAttached();
  });
});
