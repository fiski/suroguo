import { test, expect, type Page } from '@playwright/test';
import { PROMPTS } from '../../src/lib/recital';

test.use({ reducedMotion: 'reduce' });

async function recite(page: Page, answer: (word: string, i: number) => string) {
  await page.goto('/recital');
  await page.getByRole('button', { name: 'Begin the Recital' }).click();
  const input = page.getByLabel('Your answer', { exact: true });
  for (const [i, p] of PROMPTS.entries()) {
    await expect(page.locator('#recital-line')).toHaveText(p.line);
    await expect(input).toBeEnabled();
    await input.fill(answer(p.word, i));
    await input.press('Enter');
  }
}

test('shows the stanza and a disabled booth before starting', async ({ page }) => {
  await page.goto('/recital');
  await expect(page.locator('.stanza')).toContainText('To strive, to seek, to find, and not to yield.');
  await expect(page.locator('#recital-booth')).toBeHidden();
});

for (const { width, height } of [{ width: 1440, height: 900 }, { width: 1024, height: 768 }, { width: 390, height: 844 }]) {
  test(`the stanza and the start button open the page at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/recital');
    const hero = page.locator('.page-hero');
    await expect(hero.locator('.stanza')).toBeInViewport({ ratio: 1 });
    await expect(hero.getByRole('button', { name: 'Begin the Recital' })).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    // the button starts where the stanza starts, beside the title or stacked under it
    const left = (sel: string) => hero.locator(sel).evaluate((e) => Math.round(e.getBoundingClientRect().left));
    expect(Math.abs((await left('.stanza')) - (await left('#recital-start')))).toBeLessThanOrEqual(1);
  });
}

test('a prompt, steady subject is within baseline and is sent to sign up', async ({ page }) => {
  await recite(page, (word) => word.toLowerCase());
  const result = page.locator('#recital-result');
  await expect(result).toBeVisible();
  await expect(result).toContainText('Within baseline');
  await expect(result).toContainText('You are suited for the journey.');
  await expect(result.getByRole('link', { name: /sign up/i })).toHaveAttribute('href', '/apply#sign-up');
  await expect(page.locator('#recital-log li')).toHaveCount(PROMPTS.length);
});

test('a subject who answers with questions is off baseline', async ({ page }) => {
  await recite(page, (word, i) => (i < 3 ? word : 'Why?'));
  const result = page.locator('#recital-result');
  await expect(result).toContainText('Off baseline');
  await expect(result.getByRole('link', { name: /sign up/i })).toBeHidden();
  await expect(result.getByRole('link', { name: 'File your application anyway' })).toHaveAttribute('href', '/apply#sign-up');
});

test('careers links to the Recital', async ({ page }) => {
  await page.goto('/careers');
  await expect(page.locator('main a[href="/recital"]')).toHaveCount(1);
});

test('sign-up asks for the Recital, then shows its result', async ({ page }) => {
  await page.goto('/apply');
  await expect(page.locator('#recital-status a[href="/recital"]')).toBeVisible();
  await expect(page.getByRole('button', { name: /sign up/i })).toBeDisabled();
  await recite(page, (word) => word);
  await page.getByRole('link', { name: /sign up for voyage 2030/i }).click();
  await expect(page.locator('#recital-status')).toHaveAttribute('data-state', 'within');
  await expect(page.locator('#recital-status')).toContainText('Within baseline');
  await expect(page.locator('#recital-status a[href="/recital"]')).toBeHidden();
  await expect(page.getByRole('button', { name: /sign up/i })).toBeEnabled();
});

test('a failed Recital still lets you sign up', async ({ page }) => {
  await recite(page, (word, i) => (i < 3 ? word : 'Why?'));
  await expect(page.locator('#recital-result')).toContainText('Off baseline'); // saved once the result shows
  await page.goto('/apply');
  await expect(page.locator('#recital-status')).toContainText('Off baseline');
  await expect(page.getByRole('button', { name: /sign up/i })).toBeEnabled();
});
