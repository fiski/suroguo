import { test, expect, type Page } from '@playwright/test';
import { PROMPTS, RECITAL_KEY } from '../../src/lib/recital';

// The Recital and the sign-up form as v2 windows (RecitalConsole, ApplyConsole).
test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });

const errorsOf = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
};
const path = (page: Page) => new URL(page.url()).pathname.replace(/\/+$/, '') || '/';

async function recite(page: Page, answer: (word: string, i: number) => string) {
  await page.getByRole('button', { name: 'Begin the Recital' }).click();
  const input = page.getByLabel('Your answer', { exact: true });
  for (const [i, p] of PROMPTS.entries()) {
    await expect(page.locator('[data-r="line"]')).toHaveText(p.line);
    await expect(input).toBeEnabled();
    await input.fill(answer(p.word, i));
    await input.press('Enter');
  }
}

async function recited(page: Page, within = true) {
  const saved = JSON.stringify({ within, baselineMs: 900, deviations: within ? 0 : 5, measured: 7 });
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [RECITAL_KEY, saved]);
}

test('the Recital panel opens its window in place and reads as current', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/v2');
  await page.evaluate(() => { (window as unknown as { alive: boolean }).alive = true; });
  await page.click('.v2-recital');
  await expect(page).toHaveURL(/\/v2\/recital\/?$/);
  await expect(page.locator('.v2-window')).toContainText('SYS / RECITAL');
  await expect(page.locator('.v2-recital')).toHaveAttribute('aria-current', 'page');
  expect(await page.evaluate(() => (window as unknown as { alive?: boolean }).alive)).toBe(true);
  expect(errors).toEqual([]);
});

test('a steady subject is within baseline and goes on to sign up without leaving the desktop', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/v2/recital');
  await page.evaluate(() => { (window as unknown as { alive: boolean }).alive = true; });
  await recite(page, (w) => w.toLowerCase());
  const result = page.locator('[data-r="result"]');
  await expect(result).toBeVisible();
  await expect(result).toContainText('Within baseline');
  await expect(result).toContainText('You are suited for the journey.');
  await expect(page.locator('[data-r="log"] li')).toHaveCount(PROMPTS.length);
  await expect(page.locator('.trace .bar.done')).toHaveCount(PROMPTS.length);
  await expect(page.locator('[data-r="limit"]')).toHaveClass(/on/);

  await result.getByRole('link', { name: /sign up/i }).click();
  await expect(page).toHaveURL(/\/v2\/apply\/?$/);
  expect(await page.evaluate(() => (window as unknown as { alive?: boolean }).alive)).toBe(true);
  await expect(page.locator('[data-a="rs-verdict"]')).toHaveText('Within baseline');
  await expect(page.getByLabel('Full name')).toBeEnabled();
  expect(errors).toEqual([]);
});

test('answering with questions is off baseline, and the form files the record without thanks', async ({ page }) => {
  await page.goto('/v2/recital');
  await recite(page, (w, i) => (i < 3 ? w : 'Why?'));
  const result = page.locator('[data-r="result"]');
  await expect(result).toContainText('Off baseline');
  await expect(result.getByRole('link', { name: /sign up for/i })).toBeHidden();
  await result.getByRole('link', { name: /file your application anyway/i }).click();
  await expect(page).toHaveURL(/\/v2\/apply\/?$/);
  await expect(page.locator('[data-a="rs-verdict"]')).toHaveText('Off baseline');
});

test('closing the window mid-Recital stops it; opening it again starts fresh', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/v2/recital');
  await page.getByRole('button', { name: 'Begin the Recital' }).click();
  await expect(page.getByLabel('Your answer', { exact: true })).toBeEnabled();
  await page.click('.v2-close');
  await expect(page).toHaveURL(/\/v2\/?$/);
  await expect(page.locator('.v2-recital')).toBeFocused();
  await page.click('.v2-recital');
  await expect(page.getByRole('button', { name: 'Begin the Recital' })).toBeEnabled();
  await expect(page.locator('[data-r="count"]')).toHaveText('00 / 10');
  expect(errors).toEqual([]);
});

test('clicking the Recital panel while the Recital runs keeps it running', async ({ page }) => {
  await page.goto('/v2/recital');
  await page.getByRole('button', { name: 'Begin the Recital' }).click();
  const input = page.getByLabel('Your answer', { exact: true });
  await expect(input).toBeEnabled();
  await input.fill('Strive');
  await input.press('Enter');
  await expect(page.locator('[data-r="answered"]')).toHaveText('1');
  await page.click('.v2-recital');
  await page.waitForTimeout(400);
  await expect(page.locator('[data-r="answered"]')).toHaveText('1');
});

test('the sign-up form stays locked until the Recital is taken', async ({ page }) => {
  await page.goto('/v2/apply');
  await expect(page.getByLabel('Full name')).toBeDisabled();
  await expect(page.getByRole('button', { name: /sign up/i }).last()).toBeDisabled();
  await expect(page.locator('input[name="role"]').first()).toBeDisabled();
  await expect(page.locator('.booth .lock a[href="/v2/recital"]')).toBeVisible();
});

test.describe('after the Recital', () => {
  test.beforeEach(async ({ page }) => recited(page));

  test('the desktop Recital panel shows the result and leads to sign up, across window swaps', async ({ page }) => {
    await page.goto('/v2');
    const panel = page.locator('.v2-index a.v2-recital');
    await expect(panel).toHaveAttribute('href', '/v2/apply');
    await expect(panel).toContainText('Within baseline');
    await expect(panel).toContainText('Sign up for Voyage 2030');
    await expect(panel.locator('.v2-recital-verse')).toBeHidden();
    await page.click('.v2-index a[href="/v2/about"]');
    await expect(page).toHaveURL(/\/v2\/about\/?$/);
    await expect(page.locator('.v2-index a.v2-recital')).toContainText('Within baseline'); // the index came in fresh
    await page.locator('.v2-index a.v2-recital').click();
    await expect(page).toHaveURL(/\/v2\/apply\/?$/);
    await expect(page.locator('.v2-index a.v2-recital')).toHaveAttribute('aria-current', 'page');
  });

  test('a role link preselects the role', async ({ page }) => {
    await page.goto('/v2/careers/medical-officer');
    await page.locator('.cn-left').getByRole('link', { name: /sign up/i }).click();
    await expect(page).toHaveURL(/\/v2\/apply\?role=medical-officer$/);
    await expect(page.locator('#v2-role-medical-officer')).toBeChecked();
    await expect(page.locator('[data-a="f-role"]')).toHaveText('Medical Officer');
  });

  test('the crew file prints what is typed, and filing sends nothing', async ({ page }) => {
    const errors = errorsOf(page);
    await page.goto('/v2/apply');
    await page.waitForLoadState('networkidle');
    const requests: string[] = [];
    page.on('request', (r) => requests.push(r.url()));

    await page.getByRole('button', { name: /sign up/i }).click();
    await expect(page.locator('[data-a="error"]')).toHaveText('Choose a role.');

    await page.click('label[for="v2-role-eva-specialist"]');
    await page.getByLabel('Full name').fill('Ada Test');
    await page.getByLabel(/serve mankind/).fill('Because someone has to go first.');
    await expect(page.locator('[data-a="f-name"]')).toHaveText('Ada Test');
    await expect(page.locator('[data-a="file-no"]')).toHaveText(/^SMC-2030-\d{4}$/);
    await expect(page.locator('[data-a="contour"] path')).toHaveCount(7);
    await expect(page.locator('[data-a="steps-done"]')).toHaveText('4 / 6');

    await page.getByRole('button', { name: /sign up/i }).click();
    await expect(page.locator('[data-a="error"]')).toHaveText('Confirm that you understand the deployment.');
    await page.getByLabel(/deployment lasts several years/).check();
    await page.getByRole('button', { name: /sign up/i }).click();
    const done = page.locator('[data-a="confirmation"]');
    await expect(done).toBeVisible();
    await expect(done).toContainText('heroic contribution to mankind');
    await expect(page.locator('[data-a="file"]')).toHaveAttribute('data-filed', '');
    await expect(page.locator('[data-a="steps-done"]')).toHaveText('6 / 6');
    expect(requests).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('the same name always gets the same file number', async ({ page }) => {
    await page.goto('/v2/apply');
    await page.getByLabel('Full name').fill('Ada Test');
    const first = await page.locator('[data-a="file-no"]').textContent();
    await page.getByLabel('Full name').fill('Someone Else');
    await page.getByLabel('Full name').fill('ada test');
    await expect(page.locator('[data-a="file-no"]')).toHaveText(first!);
  });
});

test.describe('off baseline on file', () => {
  test.beforeEach(async ({ page }) => recited(page, false));
  test('is placed on file, not thanked for heroism', async ({ page }) => {
    await page.goto('/v2/apply?role=eva-specialist');
    await page.getByLabel('Full name').fill('Ada Test');
    await page.getByLabel(/serve mankind/).fill('Because.');
    await page.getByLabel(/deployment lasts several years/).check();
    await page.getByRole('button', { name: /sign up/i }).click();
    await expect(page.locator('[data-a="confirmation"]')).toContainText('Your application has been placed on file.');
    await expect(page.locator('[data-a="confirmation"]')).not.toContainText('heroic');
    await expect(page.locator('[data-a="stamp-word"]')).toHaveText('Placed on file');
  });
});

test('closing the sign-up window returns focus to the header sign-up', async ({ page }) => {
  await page.goto('/v2/apply');
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/v2\/?$/);
  await expect(page.locator('.site-header .cta')).toBeFocused();
  expect(path(page)).toBe('/v2');
});
