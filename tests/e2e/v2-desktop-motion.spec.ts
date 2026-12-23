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
  await page.goto('/v2/missions');
  const pane = '.v2-window .cn-left';
  expect(await fadeOf(page, pane)).toBeGreaterThan(0.5);
  await page.locator(pane).evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await expect.poll(() => fadeOf(page, pane)).toBeLessThan(0.05);
  expect(errors).toEqual([]);
});

test('a pane that fits shows no fade', async ({ page }) => {
  await page.goto('/v2/operations');
  expect(await fadeOf(page, '.v2-window .cn-left')).toBeLessThan(0.05);
  expect(await fadeOf(page, '.v2-window .cn-right')).toBeLessThan(0.05);
});
