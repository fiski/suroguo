// Renders the home page's 3D scenes as transparent stills, used until (or instead of) the live scenes:
//   public/images/asteroid-hero.webp        hero, desktop framing (1600×1000 viewport)
//   public/images/asteroid-hero-phone.webp  hero, phone framing (390×844 viewport, 2× pixels)
//   public/images/survey-grid.webp          survey grid
//   public/images/bennu-still.webp          /operations Bennu at stage 0 (survey grid), square, labels hidden
//   public/images/ryugu-still.webp          /missions/ryugu asteroid, square
// Each still is the scene's own reduced-motion frame (the hero fully lit), captured at the stage's real size,
// so it lines up with the live canvas.
// Run against a built preview:  npm run build && npm run preview -- --port 4322   then   node scripts/render-hero-still.mjs
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const BASE = process.env.BASE_URL ?? 'http://localhost:4322/';
const HIDE_ALL = '.starfield, .site-header, .hero-text, footer, .intro, .strip, .orbit, #survey-grid .hud, .stage-doc, .moment, .close, #ops-scene .labels';
const shots = [
  { stage: '#hero-asteroid', w: 1600, h: 1000, dpr: 1, out: 'public/images/asteroid-hero.webp' },
  { stage: '#hero-asteroid', w: 390, h: 844, dpr: 2, out: 'public/images/asteroid-hero-phone.webp' },
  { stage: '#survey-grid', w: 1600, h: 1000, dpr: 1, out: 'public/images/survey-grid.webp', fixed: true },
  // the scene fits Bennu to the slot's shorter side, centred: a centred square crop lines up under object-fit: contain
  { stage: '#ops-scene', path: 'operations', w: 1440, h: 900, dpr: 2, out: 'public/images/bennu-still.webp', square: true },
  { stage: '.mission-asteroid', path: 'missions/ryugu', w: 1440, h: 900, dpr: 2, out: 'public/images/ryugu-still.webp' },
];

const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const s of shots) {
  const p = await b.newPage({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.dpr, reducedMotion: 'reduce' });
  await p.goto(BASE + (s.path ?? ''), { waitUntil: 'load' });
  // the survey grid is laid out in its own box at full viewport size, as before
  const fixed = s.fixed ? `${s.stage} { visibility: visible !important; position: fixed !important; inset: 0 !important; margin: 0 !important;
      width: ${s.w}px !important; height: ${s.h}px !important; z-index: 10; aspect-ratio: auto !important; }` : '';
  await p.addStyleTag({ content: `
    html, body { background: transparent !important; }
    ${HIDE_ALL}, ${s.stage} .still${s.stage === '#hero-asteroid' ? '' : ', #hero-asteroid'} { visibility: hidden !important; }
    ${fixed}
  ` });
  await p.locator(s.stage).scrollIntoViewIfNeeded();
  await p.waitForSelector(`${s.stage}[data-state="paused"] canvas`, { timeout: 20000 });
  await p.waitForTimeout(800);
  const png = await p.locator(s.stage).screenshot({ omitBackground: true });
  let img = sharp(png);
  if (s.square) {
    const { width, height } = await img.metadata();
    const side = Math.min(width, height);
    img = sharp(png).extract({ left: Math.round((width - side) / 2), top: Math.round((height - side) / 2), width: side, height: side });
  }
  await img.webp({ quality: 82, alphaQuality: 90 }).toFile(s.out);
  console.log('wrote', s.out);
  await p.close();
}
await b.close();
