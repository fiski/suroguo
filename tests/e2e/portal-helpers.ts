import { expect, type Page } from '@playwright/test';

export const PASSWORDS = { CREW: 'BENNU-101955', OFFICER: 'DEVIATION', BOARD: 'AT ANY COST' } as const;
export const DOCS = { CREW: 'ryugu-burn-incident', OFFICER: 'deviation-briefing', BOARD: 'board-trajectory' } as const;

export async function login(page: Page, password: string) {
  await page.goto('/portal');
  await page.locator('#login input[name=password]').fill(password);
  await page.locator('#login button[type=submit]').click();
  await expect(page).toHaveURL(/\/portal\/archive/);
}
