import { test, expect } from '@playwright/test';
import { login, PASSWORDS, DOCS } from './portal-helpers';

test('wrong password', async ({ page }) => {
  await page.goto('/portal');
  await page.locator('#login input[name=password]').fill('wrong');
  await page.locator('#login button[type=submit]').click();
  await expect(page.locator('#login-error')).toBeVisible();
  await expect(page).toHaveURL(/\/portal\/?$/);
});

test('crew login shows crew docs and locks the rest', async ({ page }) => {
  await login(page, PASSWORDS.CREW);
  const crew = page.locator('li[data-clearance=CREW]');
  await expect(crew.first().locator('.title')).toBeVisible();
  for (const level of ['OFFICER', 'BOARD']) {
    const row = page.locator(`li[data-clearance=${level}]`).first();
    await expect(row).toBeVisible();
    await expect(row.locator('.title-redacted')).toBeVisible();
    await expect(row.locator('.title')).toBeHidden();
    await expect(row).toContainText(level);
  }
});

test('level persists across reload', async ({ page }) => {
  await login(page, PASSWORDS.CREW);
  await page.reload();
  await expect(page.locator('li[data-clearance=CREW] .title').first()).toBeVisible();
});

test('no downgrade', async ({ page }) => {
  await login(page, PASSWORDS.OFFICER);
  await login(page, PASSWORDS.CREW);
  await page.goto(`/portal/archive/${DOCS.OFFICER}`);
  await expect(page.locator('.doc-body')).toBeVisible();
});

test('deep link to a BOARD doc without clearance stays locked', async ({ page }) => {
  await page.goto(`/portal/archive/${DOCS.BOARD}`);
  await expect(page.locator('.doc-body')).toBeHidden();
  await expect(page.locator('.doc-locked')).toBeVisible();
  await expect(page.locator('.doc-locked a[href="/portal"]')).toHaveCount(1);
});

test('deep link to a BOARD doc with CREW clearance stays locked', async ({ page }) => {
  await login(page, PASSWORDS.CREW);
  await page.goto(`/portal/archive/${DOCS.BOARD}`);
  await expect(page.locator('.doc-body')).toBeHidden();
  await expect(page.locator('.doc-locked')).toBeVisible();
});

test('archive without clearance asks to log in', async ({ page }) => {
  await page.goto('/portal/archive');
  await expect(page.locator('.title').first()).toBeHidden();
  await expect(page.locator('a[href="/portal"]').first()).toBeVisible();
});

test('filters empty state', async ({ page }) => {
  await login(page, PASSWORDS.BOARD);
  await page.selectOption('select[name=mission]', 'bennu');
  await page.selectOption('select[name=clearance]', 'OFFICER');
  await expect(page.locator('#no-results')).toBeVisible();
  await page.selectOption('select[name=clearance]', '');
  await expect(page.locator('#no-results')).toBeHidden();
});

test('public record link', async ({ page }) => {
  await login(page, PASSWORDS.CREW);
  await page.goto(`/portal/archive/${DOCS.CREW}`);
  await expect(page.locator('.doc-body a[href="/missions/ryugu#deviation"]')).toBeVisible();
});

test('record shows a document number and internal marking', async ({ page }) => {
  await login(page, PASSWORDS.CREW);
  await page.goto(`/portal/archive/${DOCS.CREW}`);
  await expect(page.locator('.doc-body header')).toContainText(/SMC-\d{4}-\d{4}/);
  await expect(page.locator('.doc-body')).toContainText('SUROGUO MINING CORPORATION · INTERNAL');
});

test('storage blocked still unlocks', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } });
  });
  await login(page, PASSWORDS.CREW);
  await expect(page.locator('li[data-clearance=CREW] .title').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test.describe('without javascript', () => {
  test.use({ javaScriptEnabled: false });
  test('doc body is not shown', async ({ page }) => {
    await page.goto(`/portal/archive/${DOCS.CREW}`);
    await expect(page.locator('.doc-body')).toBeHidden();
  });
});

test('storage blocked: no downgrade after a lower password', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } });
  });
  await login(page, PASSWORDS.OFFICER);
  // Same as following a link inside the portal: the #k hand-off travels with it.
  await page.goto(`/portal/archive/${DOCS.BOARD}${new URL(page.url()).hash}`);
  await page.locator('.doc-locked a[href^="/portal#"]').first().click();
  await page.locator('#login input[name=password]').fill(PASSWORDS.CREW);
  await page.locator('#login button[type=submit]').click();
  await expect(page).toHaveURL(/\/portal\/archive/);
  await page.locator('li[data-clearance=OFFICER] a.title').first().click();
  await expect(page.locator('.doc-body')).toBeVisible();
});
