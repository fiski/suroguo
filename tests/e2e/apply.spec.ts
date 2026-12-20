import { test, expect, type Page } from '@playwright/test';
import { RECITAL_KEY } from '../../src/lib/recital';

const THANKS = 'Suroguo Mining Corporation thanks you for your heroic contribution to mankind and self-actualization.';
const ON_FILE = 'Your application has been placed on file.';

/** Leaves a Recital result in the browser, as finishing /recital does. */
async function recited(page: Page, within = true) {
  const saved = JSON.stringify({ within, baselineMs: 900, deviations: within ? 0 : 5, measured: 7 });
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [RECITAL_KEY, saved]);
}

async function fillIn(page: Page) {
  await page.getByLabel('Full name').fill('Ada Test');
  await page.getByLabel('Role').selectOption({ index: 1 });
  await page.getByLabel(/serve mankind/).fill('Because someone has to go first.');
  await page.getByLabel(/deployment lasts several years/).check();
}

test.describe('after the Recital', () => {
  test.beforeEach(async ({ page }) => recited(page));

  test('submits without network', async ({ page }) => {
    await page.goto('/apply');
    await page.waitForLoadState('networkidle');
    const requests: string[] = [];
    page.on('request', (r) => requests.push(r.url()));
    await fillIn(page);
    await page.getByRole('button', { name: /sign up/i }).click();
    await expect(page.locator('#apply-confirmation')).toBeVisible();
    await expect(page.locator('#apply-confirmation')).toContainText(THANKS);
    expect(requests).toEqual([]);
  });

  test('no sensitive fields', async ({ page }) => {
    await page.goto('/apply');
    await expect(page.locator('#apply-form')).toHaveCount(1);
    await expect(page.locator('input[type=file], input[type=tel], input[type=password]')).toHaveCount(0);
    const labels = await page.locator('#apply-form label').allInnerTexts();
    const names = await page.locator('#apply-form [name]').evaluateAll((els) => els.map((e) => e.getAttribute('name') ?? ''));
    for (const text of [...labels, ...names]) {
      expect(text).not.toMatch(/address|passport|ssn|personnummer|card|iban|id number/i);
    }
  });

  test('no follow-up promise', async ({ page }) => {
    await page.goto('/apply');
    const text = await page.locator('#apply-confirmation').textContent();
    expect(text ?? '').toContain(THANKS);
    expect(text ?? '').not.toMatch(/we will contact|we'll email|you will hear/i);
  });

  test('required fields', async ({ page }) => {
    await page.goto('/apply');
    await page.getByRole('button', { name: /sign up/i }).click();
    await expect(page.locator('#apply-confirmation')).toBeHidden();
  });
});

test('role is preselected from careers link', async ({ page }) => {
  await page.goto('/apply?role=eva-specialist');
  await expect(page.getByLabel('Role')).toHaveValue('eva-specialist');
});

test('sign-up page heading', async ({ page }) => {
  await page.goto('/apply');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Join the journey');
});

test('the form stays locked until the Recital is taken', async ({ page }) => {
  await page.goto('/apply');
  await expect(page.locator('#recital-status')).toContainText('Every candidate takes the Recital');
  await expect(page.locator('#recital-status a[href="/recital"]')).toBeVisible();
  await expect(page.getByLabel('Full name')).toBeDisabled();
  await expect(page.getByRole('button', { name: /sign up/i })).toBeDisabled();
});

test('off baseline is placed on file, not thanked for heroism', async ({ page }) => {
  await recited(page, false);
  await page.goto('/apply');
  await fillIn(page);
  await page.getByRole('button', { name: /sign up/i }).click();
  const confirmation = page.locator('#apply-confirmation');
  await expect(confirmation).toBeVisible();
  await expect(confirmation).toContainText('Placed on file');
  await expect(confirmation).toContainText(ON_FILE);
  await expect(confirmation).not.toContainText(THANKS);
});

test('where storage is blocked the form is not locked', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
  });
  await page.goto('/apply');
  await expect(page.getByRole('button', { name: /sign up/i })).toBeEnabled();
});
