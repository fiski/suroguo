// Turns a photo into a People card portrait: the same dot field the empty cards draw (a 7-unit grid of #ecebe8 dots
// on black, src/components/v2/PeopleConsole.astro), each dot sized by how bright the photo is under it. Writes an SVG.
//
//   node scripts/stipple-portrait.mjs <photo> <out.svg> [--crop left,top,size] [--mask "x,y x,y ..."] [--grid 36]
//     [--auto 0.03] [--black 0.1] [--white 0.9] [--gamma 1] [--clahe 0] [--sharpen 0] [--light 0] [--floor 0] [--mode radius|alpha]
//
// --crop     square crop in source pixels (default: centred square); past the photo's edge its edge pixels repeat
// --mask     polygon in source pixels around the subject; outside it no dots are drawn
// --grid     dots across (the empty card has about 36)
// --auto     with a mask: set black and white from the subject alone, clipping this share at each end
// --black / --white   source levels mapped to no dot / full dot, before --gamma (ignored with --auto)
// --sharpen  sigma in work pixels (of 512 across) for an unsharp mask before sampling; 4 to 8 brings out ears and eyes
// --clahe    tiles across for local contrast (0 = off, 4 to 8 lifts a flat-lit face)
// --light    0..1, how much of the empty cards' light (bright upper left, dark rim) shades the portrait
// --floor    0..1, the least a dot inside the mask draws, so dark hair and shadow keep the figure whole
// --mode     radius: dot area follows brightness (halftone); alpha: fixed dots, opacity follows brightness (the bust)
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const [input, output, ...rest] = process.argv.slice(2);
if (!input || !output) {
  console.error('usage: node scripts/stipple-portrait.mjs <photo> <out.svg> [options]');
  process.exit(1);
}
const opt = {};
for (let i = 0; i < rest.length; i += 2) opt[rest[i].replace(/^--/, '')] = rest[i + 1];
const num = (k, d) => Number(opt[k] ?? d);

const N = num('grid', 36);
const PITCH = 7;
const R_MAX = 3.3; // radius mode: the largest dot nearly touches its neighbours
const R_ALPHA = 1.8; // alpha mode: the bust's dot
const WORK = 512;

const img = sharp(input).rotate();
const { width: W, height: H } = await img.metadata();
const [left, top, size] = opt.crop
  ? opt.crop.split(',').map(Number)
  : [Math.round((W - Math.min(W, H)) / 2), Math.round((H - Math.min(W, H)) / 2), Math.min(W, H)];
const mask = opt.mask
  ? opt.mask.trim().split(/\s+/).map((p) => p.split(',').map(Number)).map(([x, y]) => [(x - left) / size, (y - top) / size])
  : null;

// pad the photo so a crop past its edge still extracts, then local contrast (a face lit flat reads as one grey
// otherwise), then one sample per dot. Separate passes: sharp runs its operations in a fixed order, not call order.
const pad = { top: Math.max(0, -top), left: Math.max(0, -left), bottom: Math.max(0, top + size - H), right: Math.max(0, left + size - W) };
let grey = await img.greyscale().extend({ ...pad, extendWith: 'copy' }).png().toBuffer();
grey = await sharp(grey).extract({ left: left + pad.left, top: top + pad.top, width: size, height: size }).resize(WORK, WORK).png().toBuffer();
const sharpen = num('sharpen', 0);
if (sharpen > 0) grey = await sharp(grey).sharpen({ sigma: sharpen, m1: 0, m2: 3 }).png().toBuffer();
const clahe = num('clahe', 0);
if (clahe > 0) grey = await sharp(grey).clahe({ width: Math.round(WORK / clahe), height: Math.round(WORK / clahe), maxSlope: 3 }).png().toBuffer();
const { data } = await sharp(grey).resize(N, N, { kernel: 'cubic' }).greyscale().raw().toBuffer({ resolveWithObject: true });

const inside = (x, y) => {
  if (!mask) return true;
  let hit = false;
  for (let i = 0, j = mask.length - 1; i < mask.length; j = i++) {
    const [xi, yi] = mask[i];
    const [xj, yj] = mask[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
};

const cells = [];
for (let y = 0; y < N; y++) {
  for (let x = 0; x < N; x++) {
    const u = (x + 0.5) / N;
    const v = (y + 0.5) / N;
    if (inside(u, v)) cells.push({ x, y, u, v, l: data[y * N + x] / 255 });
  }
}

let black = num('black', 0.1);
let white = num('white', 0.9);
if (mask && opt.auto) {
  const ls = cells.map((c) => c.l).sort((a, b) => a - b);
  const q = (p) => ls[Math.min(ls.length - 1, Math.max(0, Math.round(p * (ls.length - 1))))];
  [black, white] = [q(Number(opt.auto)), q(1 - Number(opt.auto))];
}
const gamma = num('gamma', 1);
const light = num('light', 0);
const floor = num('floor', 0);
const mode = opt.mode ?? 'radius';

// the light the empty cards' bust is shaded by (#pp-light in PeopleConsole.astro): a radial gradient from 38% across and
// 28% down, radius 80%, white to #777 at 0.6 to #111 at the rim
const bustLight = (u, v) => {
  const d = Math.min(1, Math.hypot(u - 0.38, v - 0.28) / 0.8);
  return d < 0.6 ? 1 - (1 - 0.467) * (d / 0.6) : 0.467 - (0.467 - 0.067) * ((d - 0.6) / 0.4);
};

const dots = [];
for (const { x, y, u, v, l } of cells) {
  let t = Math.min(1, Math.max(0, (l - black) / (white - black))) ** gamma;
  if (light > 0) t *= 1 - light * (1 - bustLight(u, v));
  if (mask) t = floor + (1 - floor) * t;
  const cx = x * PITCH + PITCH / 2;
  const cy = y * PITCH + PITCH / 2;
  if (mode === 'alpha') {
    if (t >= 0.04) dots.push(`<circle cx="${cx}" cy="${cy}" r="${R_ALPHA}" fill-opacity="${t.toFixed(2)}"/>`);
  } else {
    const r = R_MAX * Math.sqrt(t);
    if (r >= 0.45) dots.push(`<circle cx="${cx}" cy="${cy}" r="${r.toFixed(2)}"/>`);
  }
}

const side = N * PITCH;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}"><rect width="${side}" height="${side}" fill="#050505"/><g fill="#ecebe8">${dots.join('')}</g></svg>\n`;
await writeFile(output, svg);
console.log(`${output}: ${dots.length} dots, ${(svg.length / 1024).toFixed(1)} KB, levels ${black.toFixed(2)}..${white.toFixed(2)}`);
