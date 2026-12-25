import { test, expect, type Page } from '@playwright/test';
import { ROUTES } from './routes';
import { INDEX } from '../../src/lib/v2';

test.use({ viewport: { width: 1440, height: 900 } });

const errorsOf = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
};
const path = (page: Page) => new URL(page.url()).pathname.replace(/\/+$/, '') || '/';

test('desktop does not scroll', async ({ page }) => {
  const errors = errorsOf(page);
  for (const route of ROUTES) {
    await page.goto(route);
    const { sh, ih } = await page.evaluate(() => ({ sh: document.documentElement.scrollHeight, ih: innerHeight }));
    expect(sh, route).toBeLessThanOrEqual(ih);
    await expect(page.locator('meta[name=robots]')).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('index column lists the six sections and the staff clue', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/corporate');
  await expect(page.locator('.v2-index ol a[href^="/"]')).toHaveCount(6);
  await expect(page.locator('.v2-index a.v2-recital')).toHaveAttribute('href', '/recital');
  await expect(page.locator('a[data-clue="portal-entry"]')).toBeVisible();
  await expect(page.locator('.v2-index-foot a[href="/credits"]')).toBeVisible();
  await expect(page.locator('.v2-window')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the people window lists the board and the directory', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/corporate');
  await page.click('.v2-index a[href="/people"]');
  await expect(page).toHaveURL(/\/people\/?$/);
  const win = page.locator('.v2-window');
  await expect(win).toContainText('SYS / PEOPLE');
  await expect(page.locator('.people-card')).toHaveCount(6);
  await expect(page.locator('.people-row')).toHaveCount(6);
  await expect(page.getByText('Kenji Moriyama')).toBeVisible();
  await expect(page.locator('.people-card', { hasText: 'Kenji Moriyama' }).locator('a[href^="mailto:"]')).toHaveCount(0);
  await expect(page.locator('a[aria-label="Email Mei-Ling Chao"]')).toHaveAttribute('href', 'mailto:m.chao@suroguo.example');
  for (const href of await page.locator('.people a[href^="mailto:"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')))) {
    expect(href).toMatch(/@suroguo\.example$/);
  }
  const tels = await page.locator('.people a[href^="tel:"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  expect(tels.length).toBeGreaterThan(6);
  for (const href of tels) expect(href).toMatch(/^tel:\+467017406(0[5-9]|[1-9]\d)$/);
  await expect(page.locator('.people a[href^="/portal"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the header links to People', async ({ page }) => {
  await page.goto('/people');
  await expect(page.locator('.site-header a[href="/people"]')).toHaveAttribute('aria-current', 'page');
});

test('a short window scrolls the people pane, not the page', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 640 });
  await page.goto('/people');
  const { sh, ih } = await page.evaluate(() => ({ sh: document.documentElement.scrollHeight, ih: innerHeight }));
  expect(sh).toBeLessThanOrEqual(ih);
});

test('the people card Email keeps its label on hover', async ({ page }) => {
  await page.goto('/people');
  const mail = page.locator('a[aria-label="Email Mei-Ling Chao"]');
  await mail.hover();
  await page.waitForTimeout(300);
  const { color, bg } = await mail.evaluate((el) => { const s = getComputedStyle(el); return { color: s.color, bg: s.backgroundColor }; });
  expect(color).not.toBe(bg);
});

for (const vp of [{ width: 1024, height: 768 }, { width: 1152, height: 800 }, { width: 1240, height: 800 }, { width: 1280, height: 800 }]) {
  test(`the people directory fits its pane: ${vp.width}x${vp.height}`, async ({ page }) => {
    await page.setViewportSize(vp);
    await page.goto('/people');
    const { sw, cw } = await page.locator('.people .cn-main').evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth }));
    expect(sw).toBeLessThanOrEqual(cw);
  });
}

test('people cards stay wide enough for a name at 1024x768', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/people');
  for (const w of await page.locator('.people-card').evaluateAll((cs) => cs.map((c) => c.getBoundingClientRect().width))) {
    expect(w).toBeGreaterThanOrEqual(120);
  }
});

test('on a phone the people enquiries come before the cards, as in the source', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/people');
  const enq = (await page.locator('.people .enquiries').boundingBox())!;
  const card = (await page.locator('.people-card').first().boundingBox())!;
  expect(enq.y).toBeLessThan(card.y);
});

test('the header links keep apart at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/corporate');
  const boxes = await page.locator('.site-header ul a').evaluateAll((as) =>
    as.map((a) => { const r = a.getBoundingClientRect(); return { l: r.left, r: r.right, t: Math.round(r.top) }; }));
  for (let i = 1; i < boxes.length; i++) {
    if (boxes[i].t === boxes[i - 1].t) expect(boxes[i].l - boxes[i - 1].r, `gap before link ${i}`).toBeGreaterThanOrEqual(6);
  }
  for (const b of boxes) expect(b.r).toBeLessThanOrEqual(320);
});

test('careers tile opens the careers window', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/corporate');
  await page.click('[data-tile=careers]');
  await expect(page).toHaveURL(/\/careers\/?$/);
  const dialog = page.locator('.v2-window');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('SYS / CAREERS');
  await expect(page.locator('.v2-index a', { hasText: 'Careers' })).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('[data-clue="crew-phrase"]')).toBeAttached();
  await expect(page.getByText('Mankind was not made to stay home.')).toBeVisible();
  expect(errors).toEqual([]);
});

test('a long pane scrolls inside the console; the body and the document do not', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/about');
  const body = page.locator('.v2-window-body');
  const pane = page.locator('.v2-window .cn-left');
  const { sh, ch } = await pane.evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight }));
  expect(sh).toBeGreaterThan(ch);
  const box = (await pane.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, 2000);
  await expect.poll(() => pane.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  expect(await body.evaluate((el) => el.scrollTop)).toBe(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(errors).toEqual([]);
});

test('Esc and X close the window', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/careers');
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/corporate\/?$/);
  await page.goto('/careers');
  await page.click('.v2-close');
  await expect(page).toHaveURL(/\/corporate\/?$/);
  expect(errors).toEqual([]);
});

test('back steps out of a window', async ({ page }) => {
  await page.goto('/corporate');
  await page.click('[data-tile=careers]');
  await expect(page).toHaveURL(/\/careers\/?$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/corporate\/?$/);
});

test('modifier-click is left to the browser', async ({ page, context }) => {
  await page.goto('/corporate');
  await page.evaluate(() => {
    const w = window as unknown as { __hit: boolean };
    w.__hit = false;
    const tile = document.querySelector('[data-tile=careers]')!;
    new MutationObserver(() => { if (tile.querySelector('.v2-press')) w.__hit = true; }).observe(tile, { childList: true });
  });
  const popup = context.waitForEvent('page', { timeout: 3000 }).catch(() => null);
  await page.click('[data-tile=careers]', { modifiers: ['Control'] });
  await popup;
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as unknown as { __hit: boolean }).__hit)).toBe(false);
  expect(path(page)).toBe('/corporate');
});

test('last tile click wins', async ({ page }) => {
  const urls: string[] = [];
  page.on('request', (r) => { if (r.isNavigationRequest()) urls.push(r.url()); });
  await page.goto('/corporate');
  await page.evaluate(() => {
    for (const t of ['careers', 'missions']) {
      document.querySelector(`[data-tile=${t}]`)!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    }
  });
  await page.waitForURL(/\/missions\/?$/);
  await page.waitForTimeout(800);
  expect(path(page)).toBe('/missions');
  expect(urls.filter((u) => /\/careers/.test(u))).toEqual([]);
});

test('a press lights the tile at once, before the click', async ({ page }) => {
  await page.goto('/corporate');
  const tile = page.locator('[data-tile=countdown]');
  const box = (await tile.boundingBox())!;
  await page.mouse.move(box.x + 30, box.y + 40);
  await page.mouse.down();
  await expect(tile.locator('canvas.v2-press')).toHaveCount(1);
  expect(path(page)).toBe('/corporate');
  await page.mouse.up();
  await page.waitForURL(/\/voyage\/?$/);
});

test('Esc without a window does nothing', async ({ page }) => {
  await page.goto('/corporate');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  expect(path(page)).toBe('/corporate');
});

for (const vp of [{ width: 375, height: 800 }, { width: 1024, height: 700 }]) {
  test(`small screens scroll the page instead: ${vp.width}x${vp.height}`, async ({ page }) => {
    const errors = errorsOf(page);
    await page.setViewportSize(vp);
    for (const route of ROUTES) {
      await page.goto(route);
      const sw = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(sw, route).toBeLessThanOrEqual(vp.width);
    }
    await page.goto('/careers');
    const clue = page.locator('[data-clue="crew-phrase"]');
    await clue.scrollIntoViewIfNeeded();
    await expect(clue).toBeInViewport();
    expect(errors).toEqual([]);
  });
}

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('reduced motion opens without the flash', async ({ page }) => {
    await page.goto('/corporate');
    await page.evaluate(() => {
      const tile = document.querySelector('[data-tile=careers]')!;
      sessionStorage.setItem('hit', '0');
      new MutationObserver(() => { if (tile.querySelector('.v2-press')) sessionStorage.setItem('hit', '1'); }).observe(tile, { childList: true });
    });
    await page.click('[data-tile=careers]');
    await expect(page).toHaveURL(/\/careers\/?$/);
    expect(await page.evaluate(() => sessionStorage.getItem('hit'))).toBe('0');
  });
});

test('text floor', async ({ page }) => {
  await page.goto('/careers');
  const sizes = await page.evaluate(() =>
    [...document.querySelectorAll('.v2-tile, .v2-index a, .v2-window [class*=status], .v2-window [class*=bar]')].map((el) => ({
      el: el.className || el.tagName, size: parseFloat(getComputedStyle(el).fontSize),
    })));
  expect(sizes.length).toBeGreaterThan(0);
  for (const s of sizes) expect(s.size, String(s.el)).toBeGreaterThanOrEqual(11);
});

test.describe('no JS', () => {
  test.use({ javaScriptEnabled: false });
  test('no JS still opens windows', async ({ page }) => {
    await page.goto('/careers');
    await expect(page.locator('.v2-window')).toBeVisible();
    await expect(page.locator('[data-clue="crew-phrase"]')).toBeAttached();
  });
});

const OPEN_ROWS = INDEX.filter((r) => ROUTES.includes(r.href));
test('every index row has a route', () => {
  expect(OPEN_ROWS.length).toBe(INDEX.length);
});
const CRUMB: Record<string, string> = { about: 'ABOUT', missions: 'MISSIONS', operations: 'OPERATIONS', careers: 'CAREERS', voyage: 'VOYAGE 2030', people: 'PEOPLE' };
for (const row of OPEN_ROWS) {
  test(`every window opens from its index row: ${row.label}`, async ({ page }) => {
    const errors = errorsOf(page);
    await page.goto('/corporate');
    await page.click(`.v2-index a[href="${row.href}"]`);
    await expect(page).toHaveURL(new RegExp(`${row.href}/?$`));
    await expect(page.locator('.v2-window')).toContainText(`SYS / ${CRUMB[row.key]}`);
    await expect(page.locator(`.v2-index a[href="${row.href}"]`)).toHaveAttribute('aria-current', 'page');
    expect(errors).toEqual([]);
  });
}

test('the missions console picks a target in place', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/missions');
  const list = page.locator('.v2-window .target-list');
  await expect(list.locator('a[aria-current="page"]')).toHaveAttribute('href', '/missions/bennu');
  await page.evaluate(() => { (window as unknown as { __same: boolean }).__same = true; });
  await list.locator('a[href="/missions/ryugu"]').click();
  await expect(page).toHaveURL(/\/missions\/ryugu\/?$/);
  await expect(page.locator('.v2-window')).toContainText('SYS / MISSIONS / 162173 RYUGU');
  await expect(list.locator('a[aria-current="page"]')).toHaveAttribute('href', '/missions/ryugu');
  await expect(list.locator('a[href="/missions/ryugu"]')).toBeFocused(); // the picked target keeps focus
  expect(await page.evaluate(() => (window as unknown as { __same?: boolean }).__same)).toBe(true); // no page load
  await expect(page.locator('.v2-window .mission-asteroid')).toHaveAttribute('data-state', 'live', { timeout: 15000 });
  // the log shows one entry at a time
  await page.click('label[for="log-launch"]');
  await expect(page.locator('.log-text:visible')).toHaveCount(1);
  await expect(page.locator('.log-text:visible')).toContainText('One hundred and twelve volunteers');
  await list.locator('a[href="/missions/survey-09"]').click();
  await expect(page).toHaveURL(/\/missions\/survey-09\/?$/);
  await expect(page.locator('.v2-window #survey-grid')).toHaveAttribute('data-state', 'live', { timeout: 15000 });
  await page.goBack();
  await expect(page).toHaveURL(/\/missions\/ryugu\/?$/);
  await page.goto('/missions/bennu');
  await expect(page.locator('[data-clue="crew-target"]')).toBeAttached();
  expect(errors).toEqual([]);
});

test('every window is a console that fits it: no scrolling body at desktop size', async ({ page }) => {
  for (const vp of [{ width: 1600, height: 900 }, { width: 1280, height: 720 }, { width: 1024, height: 576 }]) {
    await page.setViewportSize(vp);
    for (const route of ROUTES.filter((r) => r !== '/corporate')) {
      await page.goto(route);
      await expect(page.locator('.v2-window .cn'), route).toHaveCount(1);
      const { sh, ch } = await page.locator('.v2-window-body').evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight }));
      expect(sh, `${route} ${vp.width}x${vp.height}`).toBeLessThanOrEqual(ch);
    }
  }
});

test('the careers console picks a role in place', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/careers');
  const list = page.locator('.v2-window .role-list');
  await expect(list.locator('a[aria-current="page"]')).toHaveAttribute('href', '/careers');
  await page.evaluate(() => { (window as unknown as { __same: boolean }).__same = true; });
  await list.locator('a[href="/careers/medical-officer"]').click();
  await expect(page).toHaveURL(/\/careers\/medical-officer\/?$/);
  await expect(page.locator('.v2-window')).toContainText('SYS / CAREERS / MEDICAL OFFICER');
  await expect(page.locator('.v2-window h1')).toHaveText('Medical Officer');
  await expect(list.locator('a[href="/careers/medical-officer"]')).toBeFocused();
  await expect(page.locator('.v2-window a[href="/apply?role=medical-officer"]')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __same?: boolean }).__same)).toBe(true);
  // the careers tile is still the open window's tile
  await expect(page.locator('[data-tile=careers]')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('[data-clue="crew-phrase"]')).toBeAttached();
  await page.goBack();
  await expect(page).toHaveURL(/\/careers\/?$/);
  expect(errors).toEqual([]);
});

test('the voyage console lays the flight plan out as a log', async ({ page }) => {
  await page.goto('/voyage');
  await expect(page.locator('.v2-window .orbit.inner')).toBeVisible();
  await page.click('label[for="plan-intercept"]');
  await expect(page.locator('.cn-log-text:visible')).toHaveCount(1);
  await expect(page.locator('.cn-log-text:visible')).toContainText('mapped to the metre');
  await expect(page.locator('.v2-window')).toContainText('31.01.2032');
});

test('a press runs to the end when the first frame is stamped before the press', async ({ page }) => {
  // a real pointerdown is handled inside a frame whose rAF timestamp is earlier than performance.now() at the
  // press; push the clock the press reads ahead to make that happen every time
  const errors = errorsOf(page);
  await page.goto('/corporate');
  await page.evaluate(() => {
    const now = performance.now.bind(performance);
    performance.now = () => now() + 40;
  });
  const tile = page.locator('[data-tile=countdown]');
  const box = (await tile.boundingBox())!;
  await page.mouse.move(box.x + 30, box.y + 40);
  await page.mouse.down(); // held: no click, so no navigation
  await expect(tile.locator('canvas.v2-press')).toHaveCount(1);
  await expect(tile.locator('canvas.v2-press')).toHaveCount(0, { timeout: 2000 }); // ran out and removed itself
  expect(errors).toEqual([]);
  await page.mouse.up();
});

test('a page loaded with a window starts the grid asteroid after the first close has run', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __frameAt?: number; __frameGone?: number; __glAt?: number };
    new MutationObserver((records) => {
      for (const r of records) {
        for (const n of r.addedNodes) if (n instanceof HTMLElement && n.classList.contains('v2-frame')) w.__frameAt = performance.now();
        for (const n of r.removedNodes) if (n instanceof HTMLElement && n.classList.contains('v2-frame')) w.__frameGone = performance.now();
      }
    }).observe(document, { childList: true, subtree: true });
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      if (type === 'webgl2' && w.__glAt === undefined) w.__glAt = performance.now();
      return (orig as (...a: unknown[]) => RenderingContext | null).call(this, type, ...rest);
    } as typeof orig;
  });
  await page.goto('/voyage');
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as unknown as { __glAt?: number }).__glAt)).toBeUndefined(); // held
  await page.keyboard.press('Escape');
  await page.waitForURL(/\/corporate\/?$/);
  await expect(page.locator('.v2-asteroid-tile .mission-asteroid')).toHaveAttribute('data-state', 'live', { timeout: 15000 });
  const t = await page.evaluate(() => {
    const w = window as unknown as { __frameAt?: number; __frameGone?: number; __glAt?: number };
    return { at: w.__frameAt, gone: w.__frameGone, gl: w.__glAt };
  });
  expect(t.at).toBeGreaterThan(0); // the close shrank a frame into the tile
  expect(t.gone).toBeGreaterThan(t.at!);
  expect(t.gl).toBeGreaterThanOrEqual(t.gone!);
});

test('a window grows out of the pressed tile and shrinks back into it', async ({ page }) => {
  await page.goto('/corporate');
  const tile = page.locator('.v2-tile[data-tile="countdown"]');
  const box = (await tile.boundingBox())!;
  await page.evaluate(() => {
    const w = window as unknown as { __first?: DOMRect };
    new MutationObserver((records, mo) => {
      for (const r of records) for (const n of r.addedNodes) {
        if (n instanceof HTMLElement && n.classList.contains('v2-frame')) {
          // the fill's box on the frame's first frame: the tile's
          w.__first = (n.firstElementChild as HTMLElement).getBoundingClientRect();
          mo.disconnect();
        }
      }
    }).observe(document.body, { childList: true, subtree: true });
  });
  await tile.click();
  await page.waitForURL(/\/voyage$/);
  const first = await page.evaluate(() => (window as unknown as { __first?: DOMRect }).__first);
  expect(first).toBeTruthy();
  expect(Math.abs(first!.x - box.x)).toBeLessThan(2);
  expect(Math.abs(first!.width - box.width)).toBeLessThan(2);
  await expect(page.locator('.v2-frame')).toHaveCount(0, { timeout: 3000 }); // landed and gone
  await page.keyboard.press('Escape');
  await expect(page.locator('.v2-frame')).toHaveCount(1);
  await expect(page.locator('.v2-window-slot.is-leaving')).toHaveCount(1); // fading, out of use
  expect(await page.locator('.v2-window-slot.is-leaving').evaluate((el) => (el as HTMLElement).inert)).toBe(true);
  await expect(page.locator('.v2-frame, .v2-window-slot')).toHaveCount(0, { timeout: 3000 });
});

test('opening and closing a window keeps the desktop alive', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/corporate');
  await expect(page.locator('.v2-asteroid-tile .mission-asteroid')).toHaveAttribute('data-state', 'live', { timeout: 15000 });
  await page.evaluate(() => { (window as unknown as { __alive: boolean }).__alive = true; });
  const rock = () => page.evaluate(() => (window as unknown as { suroguoGridAsteroid: { frame: number } }).suroguoGridAsteroid.frame);

  await page.locator('[data-tile=countdown]').click();
  await page.waitForURL(/\/voyage\/?$/);
  await expect(page.locator('.v2-window')).toBeVisible();
  await expect(page).toHaveTitle(/Voyage 2030/);
  // the window's own scripts run: the countdown ticks
  const hud = page.locator('#hud-countdown');
  const first = await hud.textContent();
  await expect.poll(() => hud.textContent(), { timeout: 2500 }).not.toBe(first);
  // the covered rock holds
  await page.waitForTimeout(600);
  const held = await rock();
  await page.waitForTimeout(600);
  expect(await rock()).toBe(held);

  await page.keyboard.press('Escape');
  await page.waitForURL(/\/corporate\/?$/);
  await expect(page.locator('.v2-window')).toHaveCount(0);
  await expect(page.locator('.v2-field')).not.toHaveAttribute('inert');
  expect(await page.evaluate(() => (window as unknown as { __alive?: boolean }).__alive)).toBe(true); // no page load
  await expect.poll(rock, { timeout: 3000 }).toBeGreaterThan(held); // the same rock goes on
  expect(errors).toEqual([]);
});

test('a window arrives drawn', async ({ page }) => {
  await page.goto('/corporate');
  await page.locator('[data-tile=orbit]').click();
  await page.waitForURL(/\/voyage\/?$/);
  const faded = await page.locator('.orbit [data-orbit-fade]').evaluateAll((els) => els.map((e) => getComputedStyle(e).opacity));
  expect(faded.length).toBeGreaterThan(0);
  expect(faded.every((o) => o === '1')).toBe(true);
});

test('back and forward move between windows without a page load', async ({ page }) => {
  await page.goto('/corporate');
  await page.evaluate(() => { (window as unknown as { __alive: boolean }).__alive = true; });
  await page.locator('.v2-index a[href="/about"]').click();
  await page.waitForURL(/\/about\/?$/);
  await page.locator('.v2-index a[href="/careers"]').click();
  await page.waitForURL(/\/careers\/?$/);
  await page.goBack();
  await page.waitForURL(/\/about\/?$/);
  await expect(page.locator('.v2-window-title')).toContainText(/about/i);
  await page.goBack();
  await page.waitForURL(/\/corporate\/?$/);
  await expect(page.locator('.v2-window')).toHaveCount(0);
  await page.goForward();
  await page.waitForURL(/\/about\/?$/);
  await expect(page.locator('.v2-window')).toHaveCount(1);
  expect(await page.evaluate(() => (window as unknown as { __alive?: boolean }).__alive)).toBe(true);
});

test('one WebGL view at a time', async ({ page }) => {
  // record every canvas the app itself gets a webgl context for, without creating any
  await page.addInitScript(() => {
    const seen = new WeakSet<HTMLCanvasElement>();
    (window as unknown as { __glSeen: WeakSet<HTMLCanvasElement> }).__glSeen = seen;
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      const ctx = (orig as (...a: unknown[]) => RenderingContext | null).call(this, type, ...rest);
      if (ctx && (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl')) seen.add(this);
      return ctx;
    } as typeof orig;
  });
  await page.goto('/missions/ryugu');
  await expect(page.locator('.v2-window .mission-asteroid')).toHaveAttribute('data-state', 'live', { timeout: 15000 });
  const counts = await page.evaluate(() => {
    const seen = (window as unknown as { __glSeen: WeakSet<HTMLCanvasElement> }).__glSeen;
    const gl = (sel: string) => [...document.querySelectorAll<HTMLCanvasElement>(sel)].filter((c) => seen.has(c)).length;
    return { inWin: gl('.v2-window canvas'), tile: gl('.v2-asteroid-tile canvas'), all: gl('canvas') };
  });
  expect(counts).toEqual({ inWin: 1, tile: 0, all: 1 });
});

test('window links stay on the desktop', async ({ page }) => {
  await page.goto('/about');
  await expect(page.getByRole('link', { name: /see the open roles/i })).toHaveAttribute('href', '/careers');
  await expect(page.locator('.v2-window').getByRole('link', { name: /take the recital/i })).toHaveAttribute('href', '/recital');
  await expect(page.locator('.site-header .cta')).toHaveAttribute('href', '/apply');
});

test('voyage window ticks', async ({ page }) => {
  await page.goto('/voyage');
  const el = page.locator('#hud-countdown');
  const first = await el.textContent();
  await expect.poll(() => el.textContent(), { timeout: 2500 }).not.toBe(first);
});

test('grid asteroid runs only with no window', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/corporate');
  const rock = page.locator('.v2-asteroid-tile .mission-asteroid');
  await expect(rock).toHaveAttribute('data-state', 'live', { timeout: 15000 });
  await expect(rock.locator('canvas')).toHaveCount(1);
  await page.goto('/careers');
  const held = page.locator('.v2-asteroid-tile .mission-asteroid');
  await page.waitForTimeout(1500);
  await expect(held.locator('canvas')).toHaveCount(0);
  await expect(held).toHaveAttribute('data-state', 'static');
  expect(errors).toEqual([]);
});

test('grid asteroid draws within its frame budget', async ({ page }) => {
  await page.goto('/corporate');
  await expect(page.locator('.v2-asteroid-tile .mission-asteroid')).toHaveAttribute('data-state', 'live', { timeout: 15000 });
  await page.waitForFunction(() => (window as unknown as { suroguoGridAsteroid?: unknown }).suroguoGridAsteroid);
  const frames = () => page.evaluate(() => (window as unknown as { suroguoGridAsteroid: { frame: number } }).suroguoGridAsteroid.frame);
  const a = await frames();
  await page.waitForTimeout(2000);
  const drawn = (await frames()) - a;
  expect(drawn).toBeGreaterThan(0); // still live
  expect(drawn).toBeLessThanOrEqual(30 * 2 + 4); // capped at 30 fps
});

test('recruitment tile pitches the open places', async ({ page }) => {
  const { ROLES } = await import('../../src/lib/roles');
  await page.goto('/corporate');
  const tile = page.locator('[data-tile=recruit]');
  await expect(tile).toHaveAttribute('href', '/careers');
  await expect(tile).toContainText('Forty-eight places.');
  await expect(tile).toContainText('Claim a place');
  await expect(tile).toContainText(`${String(ROLES.length).padStart(2, '0')} places open`);
  await expect(tile.locator('.seat')).toHaveCount(48);
  await expect(tile.locator('.seat.is-open')).toHaveCount(ROLES.length);
});

test('countdown tile ticks', async ({ page }) => {
  await page.goto('/corporate');
  const tile = page.locator('[data-tile=countdown]');
  await expect(tile).toContainText(/T-\d+D/);
  const before = await tile.innerText();
  await expect.poll(async () => tile.innerText(), { timeout: 2500 }).not.toBe(before);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('tiles are still under reduced motion', async ({ page }) => {
    await page.goto('/corporate');
    const names = await page.locator('[data-tile=telemetry] rect').evaluateAll((els) => els.map((e) => getComputedStyle(e).animationName));
    expect(names.length).toBeGreaterThan(40);
    expect(new Set(names)).toEqual(new Set(['none']));
    const seats = await page.locator('[data-tile=recruit] .seat').evaluateAll((els) => els.map((e) => getComputedStyle(e).animationName));
    expect(seats).toHaveLength(48);
    expect(new Set(seats)).toEqual(new Set(['none']));
  });
});

test('the telemetry trace and the orbit disk run', async ({ page }) => {
  await page.goto('/corporate');
  await expect(page.locator('[data-tile=telemetry] [data-telemetry-field]')).toHaveAttribute('data-state', 'live', { timeout: 15000 });
  await expect(page.locator('[data-tile=telemetry] canvas')).toHaveCount(1);
  await expect(page.locator('[data-tile=telemetry] .v2-wave')).toBeHidden();
  await expect(page.locator('[data-tile=orbit] [data-orbit-field]')).toHaveAttribute('data-state', 'live', { timeout: 15000 });
  await expect(page.locator('[data-tile=orbit] canvas')).toHaveCount(1);
  await expect(page.locator('[data-tile=orbit]')).toContainText('HELIOS');
  await expect(page.locator('[data-tile=orbit]')).toContainText('TERRA');
});

test('orbit labels stay at 11px or more at the smallest desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 576 });
  await page.goto('/corporate');
  const sizes = await page.locator('[data-tile=orbit] .v2-orbit-key span').evaluateAll((els) => els.map((e) => parseFloat(getComputedStyle(e).fontSize)));
  expect(sizes.length).toBe(2);
  for (const s of sizes) expect(s).toBeGreaterThanOrEqual(11);
  await expect(page.locator('[data-tile=orbit]')).toContainText('HELIOS');
  await expect(page.locator('[data-tile=orbit]')).toContainText('TERRA');
});

test('the operations console picks a stage in place and keeps its scene', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/operations');
  await expect(page.locator('.v2-window')).toContainText('SYS / OPERATIONS / SURVEY');
  const scene = page.locator('.v2-window #ops-scene');
  await expect(scene).toHaveAttribute('data-state', 'live', { timeout: 15000 });
  await page.evaluate(() => {
    const w = window as unknown as { __canvas: Element | null; __same: boolean };
    w.__canvas = document.querySelector('#ops-scene canvas');
    w.__same = true;
  });
  const list = page.locator('.v2-window .stage-list');
  await list.locator('a[href="/operations/extraction"]').click();
  await expect(page).toHaveURL(/\/operations\/extraction\/?$/);
  await expect(page.locator('.v2-window')).toContainText('SYS / OPERATIONS / EXTRACTION');
  await expect(list.locator('a[aria-current="page"]')).toHaveAttribute('href', '/operations/extraction');
  await expect(list.locator('a[href="/operations/extraction"]')).toBeFocused();
  // the same live scene, carried over and turned to the new stage: no reload of the model
  expect(await page.evaluate(() => {
    const w = window as unknown as { __canvas: Element | null; __same?: boolean };
    return { same: w.__same, canvas: !!w.__canvas && w.__canvas === document.querySelector('.v2-window #ops-scene canvas') };
  })).toEqual({ same: true, canvas: true });
  await expect.poll(() => page.evaluate(() => (window as unknown as { suroguoOps?: { stage: number } }).suroguoOps?.stage)).toBe(2);
  await expect(scene).toHaveAttribute('data-state', 'live');
  // closing stops it
  await page.click('.v2-close');
  await expect(page).toHaveURL(/\/corporate\/?$/);
  expect(errors).toEqual([]);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the operations scene cuts to a picked stage under reduced motion', async ({ page }) => {
    await page.goto('/operations/depot');
    await expect.poll(() => page.evaluate(() => (window as unknown as { suroguoOps?: { stage: number } }).suroguoOps?.stage), { timeout: 15000 }).toBe(4);
    await page.locator('.v2-window .stage-list a[href="/operations/landing"]').click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { suroguoOps?: { stage: number; effects: number[] } }).suroguoOps?.effects[1])).toBe(1);
  });
});

const WINDOW_ROUTES = ROUTES.filter((r) => r !== '/corporate');

test('a window is a labelled region, not a dialog', async ({ page }) => {
  for (const route of WINDOW_ROUTES) {
    await page.goto(route);
    await expect(page.locator('.v2-window'), route).toHaveCount(1);
    await expect(page.locator('[role=dialog]'), route).toHaveCount(0);
    await expect(page.locator('.v2-window'), route).toHaveAttribute('aria-labelledby', 'v2-window-title');
  }
});

test('a window page puts focus in the window body without scrolling', async ({ page }) => {
  for (const route of WINDOW_ROUTES) {
    await page.goto(route);
    await expect.poll(() => page.evaluate(() => document.activeElement?.classList.contains('v2-window-body')), { message: route }).toBe(true);
    const s = await page.evaluate(() => ({ win: window.scrollY, body: document.querySelector('.v2-window-body')!.scrollTop }));
    expect(s, route).toEqual({ win: 0, body: 0 });
  }
  // the arrival focus draws no ring; tabbing back to the body does
  const body = page.locator('.v2-window-body');
  await expect(body).toHaveCSS('outline-style', 'none');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(body).toBeFocused();
  await expect(body).toHaveCSS('outline-style', 'solid');
});

test('focus on a window page does not scroll a small screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/careers');
  await expect.poll(() => page.evaluate(() => document.activeElement?.classList.contains('v2-window-body'))).toBe(true);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

for (const [route, row] of [['/about', '/about'], ['/careers', '/careers'], ['/missions/ryugu', '/missions']] as const) {
  test(`closing a window returns focus to its index row: ${route}`, async ({ page }) => {
    await page.goto(route);
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/\/corporate\/?$/);
    await expect(page.locator(`.v2-index a[href="${row}"]`)).toBeFocused();
  });
}

test('a fresh /corporate load leaves focus alone', async ({ page }) => {
  await page.goto('/corporate');
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
});

test('a held Escape closes once and ignores the repeats', async ({ page }) => {
  await page.goto('/careers');
  await page.evaluate(() => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', repeat: true, bubbles: true, cancelable: true }));
  });
  await page.waitForTimeout(600);
  expect(path(page)).toBe('/careers');
});

for (const vp of [{ width: 390, height: 844 }, { width: 800, height: 1000 }]) {
  test(`no sideways document scroll on any route: ${vp.width}x${vp.height}`, async ({ page }) => {
    await page.setViewportSize(vp);
    for (const route of ROUTES) {
      await page.goto(route);
      const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
      expect(sw, route).toBeLessThanOrEqual(cw);
    }
  });
}

// scrollWidth counts content the body clips, so this holds even with the body's overflow-x safety net
for (const vp of [{ width: 1024, height: 576 }, { width: 800, height: 1000 }, { width: 390, height: 844 }]) {
  test(`no sideways overflow inside any window: ${vp.width}x${vp.height}`, async ({ page }) => {
    await page.setViewportSize(vp);
    for (const route of WINDOW_ROUTES) {
      await page.goto(route);
      const { sw, cw } = await page.locator('.v2-window-body').evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth }));
      expect(sw, route).toBeLessThanOrEqual(cw);
    }
  });
}

test('every desktop page has one h1', async ({ page }) => {
  for (const route of ROUTES) {
    await page.goto(route);
    await expect(page.locator('h1'), route).toHaveCount(1);
  }
});

test('the grid asteroid is decorative inside its labelled tile', async ({ page }) => {
  await page.goto('/corporate');
  const stage = page.locator('.v2-asteroid-tile .mission-asteroid');
  await expect(stage).not.toHaveAttribute('role', /./);
  await expect(stage).not.toHaveAttribute('aria-label', /.*/);
});

test('the careers tile is marked current in the careers window and does nothing on click', async ({ page }) => {
  const urls: string[] = [];
  await page.goto('/careers');
  page.on('request', (r) => { if (r.isNavigationRequest()) urls.push(r.url()); });
  const tile = page.locator('[data-tile=careers]');
  await expect(tile).toHaveAttribute('aria-current', 'page');
  await expect(tile).toHaveCSS('outline-style', 'solid');
  await tile.click();
  await page.waitForTimeout(600);
  expect(await tile.evaluate((el) => el.classList.contains('hit'))).toBe(false);
  expect(urls).toEqual([]);
  await page.goto('/about');
  await expect(page.locator('[data-tile=careers]')).not.toHaveAttribute('aria-current', /./);
});

test('a link clicked after a tile cancels the tile', async ({ page }) => {
  const urls: string[] = [];
  page.on('request', (r) => { if (r.isNavigationRequest()) urls.push(r.url()); });
  // hold the second navigation open past the tile's delay, so the old page is still alive when the timer is due
  await page.route('**/about**', async (route) => { await new Promise((r) => setTimeout(r, 1000)); await route.continue(); });
  await page.goto('/corporate');
  await page.evaluate(() => {
    document.querySelector('[data-tile=careers]')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    (document.querySelector('.v2-index a[href="/about"]') as HTMLAnchorElement).click();
  });
  await page.waitForURL(/\/about\/?$/);
  await page.waitForTimeout(500);
  expect(path(page)).toBe('/about');
  expect(urls.filter((u) => /\/careers/.test(u))).toEqual([]);
});
