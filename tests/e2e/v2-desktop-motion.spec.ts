import { test, expect, type Page } from '@playwright/test';

test.use({ viewport: { width: 1440, height: 900 } });

const errorsOf = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
};

// ---- the overflow cue on console side panes ----

const fadeOf = (page: Page, sel: string) =>
  page.locator(sel).evaluate((el) => Number(getComputedStyle(el, '::after').opacity));

test('a pane with more below shows a fade until it is scrolled to the end', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/missions');
  const pane = '.v2-window .cn-left';
  expect(await fadeOf(page, pane)).toBeGreaterThan(0.5);
  await page.locator(pane).evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await expect.poll(() => fadeOf(page, pane)).toBeLessThan(0.05);
  expect(errors).toEqual([]);
});

test('a pane that fits shows no fade', async ({ page }) => {
  await page.goto('/operations');
  expect(await fadeOf(page, '.v2-window .cn-left')).toBeLessThan(0.05);
  expect(await fadeOf(page, '.v2-window .cn-right')).toBeLessThan(0.05);
});

// ---- linked tiles ----

const lit = (page: Page) => page.locator('.v2-desktop .is-linked');

test('an index row lights the tiles of its window', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/corporate');
  await page.hover('.v2-index a[href="/missions"]');
  await expect(page.locator('[data-tile=asteroid]')).toHaveClass(/is-linked/);
  await expect(page.locator('[data-tile=missions]')).toHaveClass(/is-linked/);
  await expect(page.locator('[data-tile=careers]')).not.toHaveClass(/is-linked/);
  await page.hover('.site-header .badge');
  await expect(lit(page)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a missions row lights the tile about that rock', async ({ page }) => {
  await page.goto('/corporate');
  await page.hover('.t-missions [data-link="mission:bennu"]');
  await expect(page.locator('[data-tile=operations]')).toHaveClass(/is-linked/);
  await page.hover('.t-missions [data-link="mission:ryugu"]');
  await expect(page.locator('[data-tile=asteroid]')).toHaveClass(/is-linked/);
  await expect(page.locator('[data-tile=operations]')).not.toHaveClass(/is-linked/);
});

test('an operations row lights its telemetry segment', async ({ page }) => {
  await page.goto('/corporate');
  await page.hover('.t-operations [data-link="stage:03"]');
  await expect(page.locator('.t-telemetry [data-link="stage:03"]')).toHaveClass(/is-linked/);
  await expect(page.locator('.t-telemetry .is-linked')).toHaveCount(1);
});

test('a telemetry stretch lights its operations row', async ({ page }) => {
  await page.goto('/corporate');
  await page.hover('.t-telemetry [data-link="stage:01"]');
  await expect(page.locator('.t-operations [data-link="stage:01"]')).toHaveClass(/is-linked/);
});

test('focus lights like hover, and blur clears', async ({ page }) => {
  await page.goto('/corporate');
  await page.locator('.v2-index a[href="/voyage"]').focus();
  await expect(page.locator('[data-tile=countdown]')).toHaveClass(/is-linked/);
  await expect(page.locator('[data-tile=orbit]')).toHaveClass(/is-linked/);
  await page.locator('.v2-index a[href="/voyage"]').blur();
  await expect(lit(page)).toHaveCount(0);
});

test('nothing lights under an open window', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/careers');
  await page.hover('.v2-index a[href="/missions"]');
  await expect(lit(page)).toHaveCount(0);
  expect(errors).toEqual([]);
});

// ---- the power-on ----

const booting = (page: Page) => page.evaluate(() => document.documentElement.classList.contains('v2-boot'));

test('the first /corporate load of a session powers on, then the class goes; a reload does not', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/corporate');
  expect(await booting(page)).toBe(true);
  await expect.poll(() => booting(page), { timeout: 3000 }).toBe(false);
  await page.reload();
  expect(await booting(page)).toBe(false);
  expect(errors).toEqual([]);
});

test('window pages, small screens and reduced motion do not power on', async ({ page, browser }) => {
  await page.goto('/missions');
  expect(await booting(page)).toBe(false);
  const small = await browser.newPage({ viewport: { width: 800, height: 900 } });
  await small.goto('/corporate');
  expect(await small.evaluate(() => document.documentElement.classList.contains('v2-boot'))).toBe(false);
  const calm = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await calm.goto('/corporate');
  expect(await calm.evaluate(() => document.documentElement.classList.contains('v2-boot'))).toBe(false);
});

test('the front page corporate door always powers on', async ({ page }) => {
  await page.goto('/corporate'); // uses up the session's first power-on
  await page.goto('/');
  await page.click('a.door.corp');
  await page.waitForURL(/\/corporate\/?$/);
  expect(await booting(page)).toBe(true);
});

test('a tile opens normally during the power-on', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/corporate');
  await page.click('[data-tile=careers]');
  await expect(page).toHaveURL(/\/careers\/?$/);
  await expect(page.locator('.v2-window')).toBeVisible();
  await expect.poll(() => booting(page), { timeout: 3000 }).toBe(false);
  expect(errors).toEqual([]);
});

test('a window swap during the power-on ends it, so the new header and index do not replay it', async ({ page }) => {
  // hold the power-on open, so the swap is sure to land inside it
  await page.addInitScript(() => {
    const st = window.setTimeout;
    window.setTimeout = ((f: TimerHandler, ms?: number, ...a: unknown[]) => (ms === 1600 ? 0 : st(f, ms, ...a))) as typeof window.setTimeout;
  });
  await page.goto('/corporate');
  expect(await booting(page)).toBe(true);
  await page.click('[data-tile=careers]');
  await expect(page.locator('.v2-window')).toBeVisible();
  expect(await booting(page)).toBe(false);
  const replays = await page.evaluate(() =>
    [...document.querySelectorAll('.site-header, .v2-index > *')].flatMap((el) => el.getAnimations()).length);
  expect(replays).toBe(0);
});
