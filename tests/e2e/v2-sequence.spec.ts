import { test, expect, type Page } from '@playwright/test';

// "Run the sequence" in the v2 operations console (ops-sequence.ts): plays the stages in order in place.
test.use({ viewport: { width: 1440, height: 900 } });

const errorsOf = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
};
const run = (page: Page) => page.locator('[data-ops-run]');

test('the sequence moves on to the next stage in place, without new history entries, and keeps focus', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/v2/operations');
  const before = await page.evaluate(() => history.length);
  await run(page).getByRole('button', { name: 'Run the sequence' }).click();
  await expect(run(page)).toHaveAttribute('data-playing', 'true');
  await expect(run(page).locator('button')).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/\/v2\/operations\/landing\/?$/, { timeout: 10000 });
  await expect(page.locator('.v2-window')).toContainText('SYS / OPERATIONS / LANDING');
  await expect(run(page).locator('[data-run-count]')).toHaveText('02 / 05');
  await expect(run(page).locator('[data-run-live]')).toHaveText('Stage 02, Landing');
  await expect(run(page).locator('button')).toBeFocused();
  expect(await page.evaluate(() => history.length)).toBe(before);
  expect(errors).toEqual([]);
});

test('picking a stage by hand stops the sequence', async ({ page }) => {
  await page.goto('/v2/operations');
  await run(page).locator('button').click();
  await expect(run(page)).toHaveAttribute('data-playing', 'true');
  await page.locator('.v2-window .stage-list a[href="/v2/operations/processing"]').click();
  await expect(page).toHaveURL(/\/v2\/operations\/processing\/?$/);
  await expect(run(page)).toHaveAttribute('data-playing', 'false');
  await page.waitForTimeout(7500);
  await expect(page).toHaveURL(/\/v2\/operations\/processing\/?$/);
});

test('the button stops it too', async ({ page }) => {
  await page.goto('/v2/operations/extraction');
  await run(page).locator('button').click();
  await run(page).getByRole('button', { name: 'Stop the sequence' }).click();
  await expect(run(page)).toHaveAttribute('data-playing', 'false');
  await page.waitForTimeout(7500);
  await expect(page).toHaveURL(/\/v2\/operations\/extraction\/?$/);
});

test('from the last stage it runs again from the survey', async ({ page }) => {
  await page.goto('/v2/operations/depot');
  await run(page).locator('button').click();
  await expect(page).toHaveURL(/\/v2\/operations\/?$/);
  await expect(run(page)).toHaveAttribute('data-playing', 'true');
  await expect(run(page).locator('[data-run-count]')).toHaveText('01 / 05');
});

test('closing the window mid-sequence stops it', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/v2/operations');
  await run(page).locator('button').click();
  await page.click('.v2-close');
  await expect(page).toHaveURL(/\/v2\/?$/);
  await page.waitForTimeout(7500);
  await expect(page).toHaveURL(/\/v2\/?$/);
  expect(errors).toEqual([]);
});
