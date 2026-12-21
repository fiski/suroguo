import { test, expect, type Page } from '@playwright/test';

const corp = (page: Page) => page.getByRole('link', { name: /^Corporate/ });
const staff = (page: Page) => page.getByRole('link', { name: /^Staff login/ });
const reading = (page: Page) => page.locator('.plate .state:visible .t');

test('the front page is two doors: corporate and staff login', async ({ page }) => {
  await page.goto('/');
  await expect(corp(page)).toHaveAttribute('href', '/corporate');
  await expect(staff(page)).toHaveAttribute('href', '/portal');
  await expect(page.locator('main a')).toHaveCount(2);
  await expect(page.locator('.site-header, .site-footer')).toHaveCount(0);
  await expect(page.locator('h1')).toHaveText('Suroguo Mining Corporation');
});

test('the plate reads out the door being pointed at', async ({ page }) => {
  await page.goto('/');
  await expect(reading(page)).toHaveText('Select access');
  await staff(page).locator('.name').hover();
  await expect(reading(page)).toHaveText('Restricted');
  await expect(page.locator('.rec')).toHaveCSS('color', 'rgb(236, 235, 232)');
  await corp(page).locator('.name').hover();
  await expect(reading(page)).toHaveText('Access open');
});

test('keyboard: corporate first, then staff, and the plate follows focus', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(corp(page)).toBeFocused();
  await expect(reading(page)).toHaveText('Access open');
  await page.keyboard.press('Tab');
  await expect(staff(page)).toBeFocused();
  await expect(reading(page)).toHaveText('Restricted');
});

test('each door opens its side', async ({ page }) => {
  await page.goto('/');
  await corp(page).click();
  await expect(page).toHaveURL(/\/corporate$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Voyage 2030' })).toBeVisible();
  await page.goto('/');
  await staff(page).click();
  await expect(page).toHaveURL(/\/portal\/?$/);
});

/** Clicks the staff door; reports whether the page took the click over (the tube) and stops the navigation. */
async function clickStaff(page: Page) {
  return page.evaluate(() => {
    const door = document.querySelector<HTMLAnchorElement>('.door.staff')!;
    let taken = false;
    door.addEventListener('click', (e) => {
      taken = e.defaultPrevented;
      e.preventDefault();
    }, { once: true });
    door.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
    return { taken, entering: document.documentElement.classList.contains('to-staff') };
  });
}

test('the staff door turns the screen into the CRT, then opens the portal', async ({ page }) => {
  await page.goto('/');
  await staff(page).click();
  await expect(page.locator('html')).toHaveClass(/to-staff/);
  await expect(reading(page)).toHaveText('Connecting');
  await expect(page.locator('.tube-front .beam')).toBeAttached();
  await expect(page).toHaveURL(/\/portal\/?$/);
  await expect(page.locator('.crt')).toBeVisible();
});

test('the tube waits for motion and for the CRT switch: otherwise the staff door is a plain link', async ({ page }) => {
  await page.goto('/');
  expect(await clickStaff(page)).toEqual({ taken: true, entering: true });

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  expect(await clickStaff(page)).toEqual({ taken: false, entering: false });

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => localStorage.setItem('suroguo-crt', 'off'));
  await page.goto('/');
  expect(await clickStaff(page)).toEqual({ taken: false, entering: false });
});

test('the clock runs on the in-world year', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-clock]')).toHaveText(/^\d\d\.\d\d\.2027 \d\d:\d\d:\d\d$/);
});

test('the corporate logo leads back to the corporate home, not the divider', async ({ page }) => {
  await page.goto('/missions');
  await expect(page.locator('.site-header .brand')).toHaveAttribute('href', '/corporate');
});

test('reduced motion: the divider is still from the start', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const running = await page.evaluate(() => document.getAnimations().length);
  expect(running).toBe(0);
});

test.describe('without javascript', () => {
  test.use({ javaScriptEnabled: false });
  test('both doors and the plate are there, the empty clock is not', async ({ page }) => {
    await page.goto('/');
    await expect(corp(page)).toBeVisible();
    await expect(staff(page)).toBeVisible();
    await expect(reading(page)).toHaveText('Select access');
    await expect(page.locator('.tl')).toBeHidden();
  });
});

const overlaps = (a: DOMRect, b: DOMRect) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

for (const [width, height] of [[320, 568], [375, 667], [800, 1000], [900, 700], [961, 700], [1024, 600], [1440, 900], [1920, 1080]]) {
  test(`nothing overlaps the plate or runs off screen at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.waitForTimeout(1600); // entrance finished
    const plate = await page.locator('.plate').evaluate((e) => e.getBoundingClientRect().toJSON());
    const parts = await page.locator('.door-text .name, .door-text .sub, .hud > span:visible, .legal').evaluateAll((els) =>
      els.map((e) => ({ text: e.textContent, box: e.getBoundingClientRect().toJSON() })),
    );
    for (const p of parts) {
      expect(overlaps(p.box, plate), `"${p.text}" overlaps the plate`).toBe(false);
      expect(p.box.x, `"${p.text}" off the left edge`).toBeGreaterThanOrEqual(0);
      expect(p.box.x + p.box.width, `"${p.text}" off the right edge`).toBeLessThanOrEqual(width);
    }
    for (let i = 0; i < parts.length; i++)
      for (let j = i + 1; j < parts.length; j++)
        expect(overlaps(parts[i].box, parts[j].box), `"${parts[i].text}" overlaps "${parts[j].text}"`).toBe(false);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}
