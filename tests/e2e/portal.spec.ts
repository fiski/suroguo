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
  await expect(page.locator('.doc-body')).toContainText('SUROGUO MINING CORPORATION / INTERNAL');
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

test.describe('CRT monitor', () => {
  test('HUD carries clearance, target and type', async ({ page }) => {
    await login(page, PASSWORDS.OFFICER);
    const hud = page.locator('.crt-hud');
    await expect(hud.locator('[data-hud=level]')).toHaveText('OFFICER');
    await expect(hud.locator('.meter i.lit')).toHaveCount(2);
    await expect(hud.locator('[data-hud=target]')).toHaveText('All missions');
    await page.selectOption('select[name=mission]', 'ryugu');
    await expect(hud.locator('[data-hud=target]')).toHaveText(/Ryugu/);
    await expect(hud.locator('[data-hud=type]')).toHaveText(/^Index \/ \d+ records?$/);
  });

  test('a withheld title answers with access denied, then settles', async ({ page }) => {
    await login(page, PASSWORDS.CREW);
    const row = page.locator('li[data-clearance=BOARD]').first();
    await row.locator('.title-redacted').click();
    await expect(row.locator('.row-denied')).toHaveText(/Access denied \/ BOARD clearance required/i);
    await expect(row.locator('.row-denied')).toBeHidden({ timeout: 4000 });
    await expect(row.locator('.title-redacted')).toBeVisible();
  });

  test('a record shows its instrument plate', async ({ page }) => {
    await login(page, PASSWORDS.CREW);
    await page.goto(`/portal/archive/${DOCS.CREW}`);
    await expect(page.locator('.doc-body .plate .scope')).toContainText(/Ryugu/i);
    expect(await page.locator('.doc-body .plate .trace').count()).toBe(3);
    await expect(page.locator('.doc-body .plate .hex')).toHaveText(/^([0-9A-F]{2}[ \n])+[0-9A-F]{2}$/);
  });

  test('the CRT switch turns the tube off and is remembered', async ({ page }) => {
    await page.goto('/portal');
    await expect(page.locator('.crt')).toHaveClass(/crt-on/);
    await page.locator('[data-crt-toggle]').click();
    await expect(page.locator('.crt')).not.toHaveClass(/crt-on/);
    await expect(page.locator('.crt-scan')).toBeHidden();
    await page.reload();
    await expect(page.locator('.crt')).not.toHaveClass(/crt-on/);
    await expect(page.locator('[data-crt-toggle]')).toHaveAttribute('aria-pressed', 'false');
  });

  test('the portal is served mid power-on, so the picture starts with the first paint', async ({ page }) => {
    const html = await (await page.request.get('/portal')).text();
    expect(html).toContain('class="crt crt-on crt-boot"');
    await page.goto('/portal');
    await expect(page.locator('.crt')).not.toHaveClass(/crt-boot/); // and settles once powered on
    await page.locator('[data-crt-toggle]').click();
    await page.reload();
    await expect(page.locator('.crt')).not.toHaveClass(/crt-on|crt-boot/);
  });

  test('reduced motion: no power-on, no shake', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/portal');
    await expect(page.locator('.crt')).not.toHaveClass(/crt-boot/);
    await page.locator('#login input[name=password]').fill('wrong');
    await page.locator('#login button[type=submit]').click();
    await expect(page.locator('#login-error')).toBeVisible();
    expect(await page.locator('.crt-tube').evaluate((e) => e.style.translate)).toBe('');
  });

  for (const route of ['/portal', '/portal/archive', `/portal/archive/${DOCS.CREW}`]) {
    test(`no horizontal scroll at phone width: ${route}`, async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 800 });
      await login(page, PASSWORDS.BOARD);
      await page.goto(route);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
      expect(await page.locator('.crt-scroll').evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
    });
  }
});
