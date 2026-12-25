import { test, expect } from '@playwright/test';

// The sign-up window's standing promises. Its flow (locked until the Recital, the crew file, on file vs thanks)
// is in v2-recital.spec.ts.

test('asks for nothing sensitive', async ({ page }) => {
  await page.goto('/apply');
  const form = page.locator('#v2-apply-form');
  await expect(form).toHaveCount(1);
  await expect(page.locator('input[type=file], input[type=tel], input[type=password]')).toHaveCount(0);
  const labels = await page.locator('.v2-window label').allInnerTexts();
  const names = await page.locator('.v2-window [name]').evaluateAll((els) => els.map((e) => e.getAttribute('name') ?? ''));
  for (const text of [...labels, ...names]) {
    expect(text).not.toMatch(/address|passport|ssn|personnummer|card|iban|id number/i);
  }
});

test('promises no follow-up', async ({ page }) => {
  await page.goto('/apply');
  const text = await page.locator('.v2-window').textContent();
  expect(text ?? '').not.toMatch(/we will contact|we'll email|you will hear/i);
});

test('where storage is blocked the form is not locked', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
  });
  await page.goto('/apply');
  await expect(page.getByRole('button', { name: /sign up|file/i })).toBeEnabled();
});
