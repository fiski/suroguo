// Renders the first frame of the home page's 3D scenes as transparent stills, used until (or instead of)
// the live scenes:  public/images/asteroid-hero.webp  and  public/images/survey-grid.webp
// Run against a built preview:  npm run build && npm run preview -- --port 4322   then   node scripts/render-hero-still.mjs
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const BASE = process.env.BASE_URL ?? 'http://localhost:4322/';
const shots = [
  { wrap: '.hero-asteroid', stage: '#hero-asteroid', w: 1200, h: 1200, out: 'public/images/asteroid-hero.webp', hide: '.orbit' },
  { wrap: '#survey-grid', stage: '#survey-grid', w: 1600, h: 1000, out: 'public/images/survey-grid.webp', hide: '.hero-asteroid, .orbit' },
];

const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const s of shots) {
  const p = await b.newPage({ viewport: { width: s.w, height: s.h }, reducedMotion: 'reduce' });
  await p.goto(BASE, { waitUntil: 'load' });
  await p.addStyleTag({ content: `
    html, body { background: transparent !important; }
    .hero { border: 0 !important; }
    .starfield, .site-header, .hero-grid, footer, .section-header, .intro, .strip, ${s.hide} { visibility: hidden !important; }
    ${s.wrap} { visibility: visible !important; position: fixed !important; inset: 0 !important; margin: 0 !important;
      width: ${s.w}px !important; height: ${s.h}px !important; z-index: 10; aspect-ratio: auto !important; }
  ` });
  await p.locator(s.stage).scrollIntoViewIfNeeded();
  await p.waitForSelector(`${s.stage}[data-state="paused"] canvas`, { timeout: 20000 });
  await p.waitForTimeout(800);
  const png = await p.locator(s.stage).screenshot({ omitBackground: true });
  await sharp(png).webp({ quality: 82, alphaQuality: 90 }).toFile(s.out);
  console.log('wrote', s.out);
  await p.close();
}
await b.close();
