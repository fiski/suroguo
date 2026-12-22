import { test, expect, type Page } from '@playwright/test';

const corp = (page: Page) => page.getByRole('link', { name: /^Corporate/ });
const staff = (page: Page) => page.getByRole('link', { name: /^Staff login/ });
const v2 = (page: Page) => page.getByRole('link', { name: /^v2/ });
const reading = (page: Page) => page.locator('.plate .state:visible .t');

test('the front page is two doors: corporate and staff login, with version 2 under corporate', async ({ page }) => {
  await page.goto('/');
  await expect(corp(page)).toHaveAttribute('href', '/corporate');
  await expect(staff(page)).toHaveAttribute('href', '/portal');
  await expect(v2(page)).toHaveAttribute('href', '/v2');
  // these are the only ways on; the build box's status links (reload, commits not deployed) are not doors
  await expect(page.locator('main a:not(.build a)')).toHaveCount(3);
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
  await v2(page).hover();
  await expect(reading(page)).toHaveText('Version 2');
});

test('keyboard: corporate first, then version 2, then staff, and the plate follows focus', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(corp(page)).toBeFocused();
  await expect(reading(page)).toHaveText('Access open');
  await page.keyboard.press('Tab');
  await expect(v2(page)).toBeFocused();
  await expect(reading(page)).toHaveText('Version 2');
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
  await page.goto('/');
  await v2(page).click();
  await expect(page).toHaveURL(/\/v2\/?$/);
});

/** Clicks a door; reports whether the page took the click over (its transition) and stops the navigation. */
async function clickDoor(page: Page, side: 'staff' | 'corp') {
  return page.evaluate((side) => {
    const door = document.querySelector<HTMLAnchorElement>(`.door.${side}`)!;
    let taken = false;
    door.addEventListener('click', (e) => {
      taken = e.defaultPrevented;
      e.preventDefault();
    }, { once: true });
    door.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
    return { taken, entering: document.documentElement.classList.contains(`to-${side}`) };
  }, side);
}
const clickStaff = (page: Page) => clickDoor(page, 'staff');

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

test('the corporate door opens the star sky out, then the corporate home comes in over it', async ({ page }) => {
  await page.goto('/');
  await corp(page).click();
  await expect(page.locator('html')).toHaveClass(/to-corp/);
  await expect(reading(page)).toHaveText('Admitted');
  await expect(page).toHaveURL(/\/corporate$/);
  await expect(page.locator('html')).toHaveClass(/from-door/);
  await expect(page.locator('.site-header')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Voyage 2030' })).toBeVisible();
  // a reload, or any later visit, loads as usual
  await page.reload();
  await expect(page.locator('html')).not.toHaveClass(/from-door/);
});

test('the sky behind the corporate door is the corporate pages\' own: same stars in the same place', async ({ page }) => {
  await page.goto('/');
  const sky = () => page.locator('.starfield svg').evaluate((e) => e.getBoundingClientRect().toJSON());
  const front = await sky();
  await page.goto('/corporate');
  expect(await sky()).toEqual(front);
  expect(front).toMatchObject({ x: 0, y: 0, width: 1280, height: 720 });
});

test('the breathing stars keep the clock, not page load, so /corporate takes the sky over mid-breath', async ({ page }) => {
  /** Each breathing star's place in its breath, less the wall clock: the same on any page if they keep the clock. */
  const offsets = () => page.locator('.starfield span').evaluateAll((spans) => spans.map((s) => {
    const { localTime, delay, duration } = s.getAnimations()[0].effect!.getComputedTiming();
    const d = duration as number;
    return { d, o: ((((localTime as number) - delay! - Date.now()) % d) + d) % d };
  }));
  await page.goto('/');
  const front = await offsets();
  await page.goto('/corporate');
  const corp = await offsets();
  expect(corp).toHaveLength(22);
  corp.forEach(({ d, o }, i) => {
    const gap = Math.abs(o - front[i].o);
    expect(Math.min(gap, d - gap), `star ${i}`).toBeLessThan(250);
  });
});

test('the corporate door waits for motion: otherwise it is a plain link', async ({ page }) => {
  await page.goto('/');
  expect(await clickDoor(page, 'corp')).toEqual({ taken: true, entering: true });

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  expect(await clickDoor(page, 'corp')).toEqual({ taken: false, entering: false });
});

test('once one door is opening, the other does nothing', async ({ page }) => {
  await page.goto('/');
  expect(await clickDoor(page, 'corp')).toEqual({ taken: true, entering: true });
  expect(await clickDoor(page, 'staff')).toEqual({ taken: true, entering: false });
});

test('the clock runs on the in-world year', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-clock]')).toHaveText(/^\d\d\.\d\d\.2027 \d\d:\d\d:\d\d$/);
});

test('the corporate logo leads back to the corporate home, not the divider', async ({ page }) => {
  await page.goto('/missions');
  await expect(page.locator('.site-header .brand')).toHaveAttribute('href', '/corporate');
});

test('the signal keeps one clock, and its wave runs out from the line through each band in turn', async ({ page }) => {
  await page.goto('/');
  const parts = await page.evaluate(() => document.getAnimations()
    // measure each cluster where it rests, not wherever its drift has it
    .map((a) => (a instanceof CSSAnimation && a.animationName === 'jitter' && a.cancel(), a))
    .filter((a): a is CSSAnimation => a instanceof CSSAnimation && /^(relay|blip|charge|lit)$/.test(a.animationName))
    .map((a) => {
      const box = (a.effect as KeyframeEffect).target!.getBoundingClientRect();
      return { name: a.animationName, start: a.startTime, delay: a.effect!.getTiming().delay as number, out: Math.abs(box.x + box.width / 2 - innerWidth / 2) };
    }));
  expect(new Set(parts.map((p) => p.name))).toEqual(new Set(['relay', 'blip', 'charge', 'lit']));
  expect(new Set(parts.map((p) => p.start)).size).toBe(1);

  const lit = parts.filter((p) => p.name === 'lit').sort((a, b) => a.out - b.out);
  expect(lit.length).toBeGreaterThan(10);
  lit.slice(1).forEach((p, i) => expect(p.delay, `cluster ${Math.round(p.out)}px out`).toBeGreaterThanOrEqual(lit[i].delay));
  expect(lit.at(-1)!.delay - lit[0].delay).toBeGreaterThan(700);
});

test('the hairlines drift a pixel or two, gliding rather than jumping', async ({ page }) => {
  await page.goto('/');
  const offsets = await page.evaluate(() => {
    const jitters = document.getAnimations().filter((a) => a instanceof CSSAnimation && a.animationName === 'jitter');
    const seen: number[] = [];
    for (const t of [0, 900, 1800, 2700, 3600, 4500, 6000, 8000]) {
      for (const a of jitters) {
        a.pause();
        a.currentTime = t;
        seen.push(new DOMMatrix(getComputedStyle((a.effect as KeyframeEffect).target!).transform).m41);
      }
    }
    return { clusters: jitters.length, seen };
  });
  expect(offsets.clusters).toBeGreaterThan(10);
  expect(offsets.seen.some((x) => x !== 0)).toBe(true);
  expect(offsets.seen.some((x) => !Number.isInteger(x)), 'passes between whole pixels').toBe(true);
  for (const x of offsets.seen) expect(Math.abs(x)).toBeLessThanOrEqual(4);
});

test('glyphs on the hairlines read out as the wave passes, decaying down the ASCII ramp', async ({ page }) => {
  await page.goto('/');
  const glyphs = await page.evaluate(() => {
    const decays = document.getAnimations()
      .filter((a): a is CSSAnimation => a instanceof CSSAnimation && a.animationName === 'decay');
    const lit = new Map(document.getAnimations()
      .filter((a): a is CSSAnimation => a instanceof CSSAnimation && a.animationName === 'lit')
      .map((a) => [(a.effect as KeyframeEffect).target!.closest('.cl'), a.effect!.getTiming().delay]));
    return decays.map((a) => {
      const strip = (a.effect as KeyframeEffect).target as HTMLElement;
      const cell = strip.parentElement!.getBoundingClientRect();
      a.pause();
      const shown = (t: number) => {
        a.currentTime = t;
        const row = Math.round(-new DOMMatrix(getComputedStyle(strip).transform).m42 / cell.height);
        return strip.textContent![row] ?? ' ';
      };
      const delay = a.effect!.getTiming().delay as number;
      return { sameAsWave: delay === lit.get(strip.closest('.cl')), at: shown(delay + 1), after: shown(delay + 900) };
    });
  });
  expect(glyphs.length).toBeGreaterThan(4);
  for (const g of glyphs) expect(g).toEqual({ sameAsWave: true, at: '$', after: ' ' });
});

test('pointing at a door sends a dash along its lead', async ({ page }) => {
  await page.goto('/');
  const dashes = () => page.evaluate(() => document.getAnimations()
    .filter((a) => a instanceof CSSAnimation && a.animationName.startsWith('pkt')).length);
  expect(await dashes()).toBe(0);
  await staff(page).locator('.name').hover();
  await expect.poll(dashes).toBe(1);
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
    const parts = await page.locator('.door-text .name, .door-text .sub, .alt, .hud > span:visible, .legal').evaluateAll((els) =>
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
