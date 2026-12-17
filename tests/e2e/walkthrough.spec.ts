import { test, expect } from '@playwright/test';
import { PASSWORDS } from './portal-helpers';

// Follows the placeholder clue trail from the front page down to BOARD.
// Clues are found by data-clue attributes, so their wording can be rewritten freely.
test('visitor can dig to BOARD', async ({ page }) => {
  await page.goto('/');
  const entry = page.locator('footer [data-clue="portal-entry"]');
  await expect(entry).toHaveAttribute('href', '/portal');

  await page.goto('/careers');
  await expect(page.locator('[data-clue="crew-phrase"]')).toBeVisible();
  await page.goto('/missions/bennu');
  await expect(page.locator('[data-clue="crew-target"]')).toHaveCount(1);

  await page.goto('/portal');
  await page.locator('#login input[name=password]').fill(PASSWORDS.CREW);
  await page.locator('#login button[type=submit]').click();
  await expect(page).toHaveURL(/\/portal\/archive/);

  await page.goto('/portal/archive/crew-welcome');
  await expect(page.locator('.doc-body [data-clue="officer-phrase"]')).toBeVisible();

  await page.goto('/portal');
  await page.locator('#login input[name=password]').fill(PASSWORDS.OFFICER);
  await page.locator('#login button[type=submit]').click();
  await page.goto('/portal/archive/deviation-briefing');
  await expect(page.locator('.doc-body [data-clue="board-phrase"]')).toBeVisible();

  await page.goto('/portal');
  await page.locator('#login input[name=password]').fill(PASSWORDS.BOARD);
  await page.locator('#login button[type=submit]').click();
  await page.goto('/portal/archive/board-trajectory');
  await expect(page.locator('.doc-body')).toBeVisible();
});

test('the BOARD clue points at words that really appear on the vision page', async ({ page }) => {
  await page.goto('/vision');
  await expect(page.locator('main')).toContainText(`mankind, ${PASSWORDS.BOARD.toLowerCase()}`);
});
