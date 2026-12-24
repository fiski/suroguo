/**
 * A role's mission patch: a block of ground cut out of the body it serves on, drawn as an isometric wireframe (the
 * top as stacked ridge lines, hidden lines removed by painting each slab back to front in the background colour).
 * Every role carves its own feature into the block, so no two patches read the same.
 *
 * The ground is a function of time: it slowly flows (two noise layers drifting against each other), and each role's
 * feature runs its own motion on top. The page ships the t = 0 frame; src/scripts/patch-motion.ts plays the rest.
 */

export interface PatchShape { fill?: string; stroke?: string; dash?: boolean; lit?: boolean }
export interface Patch { viewBox: string; shapes: PatchShape[] }

type Height = (x: number, y: number) => number;
type Extra = { y: number; draw: (p: Proj, h: Height) => PatchShape[] }; // y: the slab it stands in, or Infinity to draw over the block
type Noise = ReturnType<typeof noise>;
type Ground = { h: Height; extras: Extra[] };
type Proj = (x: number, y: number, z: number) => [number, number];

const C = Math.cos(Math.PI / 6);
const S = 0.5;
const DEPTH = 0.72; // how far the block runs below the datum
const ROWS = 40;
const COLS = 110;

/** Seeded lattice value noise, smooth, in [-1, 1]. */
function noise(seed: number) {
  const hash = (i: number, j: number) => {
    let h = (i * 374761393 + j * 668265263 + seed * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (((h ^ (h >>> 16)) >>> 0) / 4294967295) * 2 - 1;
  };
  const sm = (t: number) => t * t * (3 - 2 * t);
  const n = (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y);
    const u = sm(x - i), v = sm(y - j);
    const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  /** fractal sum: broad relief plus the fine tearing that makes the ridge lines read as rock */
  return (x: number, y: number, base = 3, octaves = 5) => {
    let sum = 0, amp = 1, f = base, norm = 0;
    for (let o = 0; o < octaves; o++) { sum += amp * n(x * f + o * 17.3, y * f - o * 9.1); norm += amp; amp *= 0.5; f *= 2.1; }
    return sum / norm;
  };
}

/** The noise field at time t: two copies drifting against each other, so the ground slowly reshapes rather than
 *  sliding past the features. */
const flow = (n: Noise, t: number): Noise => (x, y, base, octaves) =>
  0.7 * (n(x + 0.011 * t, y - 0.006 * t, base, octaves) + n(x - 0.007 * t + 3.7, y + 0.01 * t + 1.9, base, octaves));

const frac = (v: number) => v - Math.floor(v);
const smooth = (e0: number, e1: number, x: number) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

/** The feature each role carves into its block, and how it moves. Unknown roles get plain ground. */
function terrain(role: string): (t: number) => Ground {
  switch (role) {
    case 'extraction-technician': {
      // an open pit stepped down in benches, the way a mine is worked; the benches keep stepping down into it
      const n = noise(11);
      const bench = (s: number) => Math.floor(s) + smooth(0.65, 1, frac(s)); // flat benches, short steep walls
      return (t) => {
        const f = flow(n, t), phase = 1 - frac(t / 9);
        return {
          h: (x, y) => {
            const d = Math.hypot(x - 0.5, y - 0.5) / 0.4;
            const s = Math.max(0, 1 - d) * 3;
            const pit = (bench(s + phase) - bench(phase)) / 3; // zero at the rim, full depth at the centre, at any phase
            const rough = 1 - 0.75 * smooth(1, 0.85, d); // the worked benches are smoother than the ground around them
            return 0.08 + (0.08 * f(x, y) + 0.02 * f(x, y, 14, 3)) * rough - 0.3 * pit;
          },
          extras: [],
        };
      };
    }
    case 'eva-specialist': {
      // a rubble pile of boulders, with an anchor mast, its blinking beacon and its line out to the edge
      const n = noise(23);
      const rocks = [[0.3, 0.35, 0.13, 0.16], [0.68, 0.28, 0.09, 0.09], [0.55, 0.7, 0.11, 0.12], [0.2, 0.75, 0.07, 0.07], [0.82, 0.62, 0.07, 0.08]];
      const mast = [0.74, 0.8] as const, tie = [0.16, 0.92] as const;
      return (t) => {
        const f = flow(n, t);
        const h: Height = (x, y) => {
          let v = 0.04 + 0.06 * f(x, y, 4) + 0.018 * f(x, y, 16, 3);
          for (const [cx, cy, r, k] of rocks) { const d = Math.hypot(x - cx, y - cy) / r; if (d < 1) v = Math.max(v, 0.02 + k * Math.sqrt(1 - d * d) + 0.02 * f(x * 2, y * 2, 6, 3)); }
          return v;
        };
        const lit = frac(t / 2.4) < 0.12;
        return {
          h,
          extras: [{
            y: mast[1],
            draw: (p) => {
              const base = p(mast[0], mast[1], h(mast[0], mast[1])), top = p(mast[0], mast[1], h(mast[0], mast[1]) + 0.5);
              const r = 0.022, beacon = `M${pt([top[0] - r, top[1]])}a${r},${r * 0.58} 0 1,0 ${2 * r},0a${r},${r * 0.58} 0 1,0 ${-2 * r},0`;
              return [{ fill: beacon, lit, stroke: `M${pt(base)}L${pt(top)}${beacon}` }];
            },
          }, {
            // the line hangs in the air, so it draws over the ground in front of the mast; it sways a little
            y: Infinity,
            draw: (p) => {
              const top = p(mast[0], mast[1], h(mast[0], mast[1]) + 0.5), end = p(tie[0], tie[1], h(tie[0], tie[1]));
              const mid: [number, number] = [(top[0] + end[0]) / 2 + 0.03 * Math.sin(t * 0.7), (top[1] + end[1]) / 2 + 0.08 + 0.025 * Math.sin(t * 0.53 + 1)];
              return [{ stroke: `M${pt(top)}Q${pt(mid)} ${pt(end)}` }];
            },
          }],
        };
      };
    }
    case 'medical-officer': {
      // a ridge that runs across the block in the shape of a pulse, so every ridge line beats once; a beat runs
      // through the ridge from back to front
      const n = noise(37);
      const beat = (u: number) => {
        const g = (c: number, w: number, a: number) => a * Math.exp(-(((u - c) / w) ** 2));
        return g(0.24, 0.045, 0.035) + g(0.43, 0.012, -0.03) + g(0.47, 0.014, 0.24) + g(0.51, 0.012, -0.06) + g(0.7, 0.06, 0.06);
      };
      return (t) => {
        const f = flow(n, t), wave = frac(t / 3.2) * 1.6 - 0.3;
        return {
          h: (x, y) => {
            const swell = 0.55 + 0.45 * Math.exp(-(((y - wave) / 0.16) ** 2));
            return 0.02 + beat(x + 0.04 * f(0.2, y, 2, 2)) * swell + 0.02 * f(x, y, 5, 4) + 0.012 * f(x, y, 18, 3);
          },
          extras: [],
        };
      };
    }
    case 'systems-engineer': {
      // a pressure dome on a graded pad, the rest of the ground left as it was found; the dome breathes and slow
      // rings run out across the pad
      const n = noise(41);
      const cx = 0.5, cy = 0.48, pad = 0.33, r = 0.22;
      return (t) => {
        const f = flow(n, t), lift = 0.2 + 0.012 * Math.sin((t * 2 * Math.PI) / 7);
        return {
          h: (x, y) => {
            const d = Math.hypot(x - cx, y - cy);
            const ground = 0.05 + 0.09 * f(x, y) + 0.016 * f(x, y, 16, 3);
            const rings = 0.007 * Math.sin(d * 60 - t * 1.4) * smooth(r, r + 0.03, d) * (1 - smooth(pad - 0.04, pad, d));
            const graded = 0.04 + 0.004 * f(x * 2, y * 2, 8, 2) + rings;
            const v = graded + (ground - graded) * smooth(pad, pad + 0.12, d);
            return d < r ? v + lift * Math.sqrt(1 - (d / r) ** 2) : v;
          },
          extras: [],
        };
      };
    }
    case 'survey-geologist': {
      // eroded benches on top and the strata showing on the cut faces; the bench lines creep like contours being
      // re-surveyed
      const n = noise(53);
      const step = 0.055;
      return (t) => {
        const f = flow(n, t), o = frac(t / 22) * step;
        return {
          h: (x, y) => {
            const raw = 0.08 + 0.18 * f(x, y, 2) + o;
            const q = Math.floor(raw / step) * step;
            return q - o + step * smooth(0.75, 1, (raw - q) / step) + 0.006 * f(x, y, 18, 3);
          },
          extras: [],
        };
      };
    }
    default: {
      const n = noise(7);
      return (t) => { const f = flow(n, t); return { h: (x, y) => 0.06 + 0.1 * f(x, y), extras: [] }; };
    }
  }
}

const r2 = (v: number) => Math.round(v * 1000) / 1000;
const pt = (p: [number, number]) => `${r2(p[0])},${r2(p[1])}`;

/** The patch for a role as a function of time (seconds), for playing it. */
export function patchSource(role: string): (t: number) => Patch {
  const ground = terrain(role), strata = noise(59);
  return (t) => build(role, ground(t), strata);
}

/** The still patch, the t = 0 frame. */
export const rolePatch = (role: string): Patch => patchSource(role)(0);

function build(role: string, { h, extras }: Ground, strata: Noise): Patch {
  const proj: Proj = (x, y, z) => [(x - y) * C, (x + y) * S - z];
  const xs = Array.from({ length: COLS + 1 }, (_, i) => i / COLS);
  const ys = Array.from({ length: ROWS + 1 }, (_, j) => j / ROWS);
  const shapes: PatchShape[] = [];
  const pending = [...extras].sort((a, b) => a.y - b.y);

  ys.forEach((y, j) => {
    // the back-left edge up to this slab, painted before the slab so the slab can hide it
    if (j > 0) shapes.push({ stroke: `M${pt(proj(0, ys[j - 1], h(0, ys[j - 1])))}L${pt(proj(0, y, h(0, y)))}` });
    const top = xs.map((x) => pt(proj(x, y, h(x, y))));
    const floor = `L${pt(proj(1, y, -DEPTH))}L${pt(proj(0, y, -DEPTH))}Z`;
    const last = j === ROWS;
    shapes.push({ fill: `M${top.join('L')}${floor}`, stroke: last ? `M${top.join('L')}${floor}` : `M${top.join('L')}` });
    while (pending.length && pending[0].y <= y) shapes.push(...pending.shift()!.draw(proj, h));
  });

  // the right-hand cut face closes the block
  const side = ys.map((y) => pt(proj(1, y, h(1, y))));
  const sideClose = `L${pt(proj(1, 1, -DEPTH))}L${pt(proj(1, 0, -DEPTH))}Z`;
  shapes.push({ fill: `M${side.join('L')}${sideClose}`, stroke: `M${side.join('L')}${sideClose}` });
  for (const e of pending) shapes.push(...e.draw(proj, h));

  if (role === 'survey-geologist') {
    // strata dipping across both cut faces, and the core hole bored down through them
    const f = strata;
    const layers = [-0.1, -0.2, -0.27, -0.41, -0.5, -0.62];
    const along = (n: number, at: (t: number) => [number, number], z: (t: number) => number) =>
      `M${Array.from({ length: n + 1 }, (_, i) => { const t = i / n; const [x, y] = at(t); return pt(proj(x, y, z(t))); }).join('L')}`;
    for (const z0 of layers) {
      const zf = (t: number) => z0 + 0.06 * t + 0.008 * f(t, z0 * 3, 6, 3);
      shapes.push({ stroke: along(60, (t) => [t, 1], zf) });
      shapes.push({ stroke: along(60, (t) => [1, 1 - t], (t) => zf(1) + 0.03 * t + 0.008 * f(z0 * 3, t, 6, 3)) });
    }
    const core = 0.62;
    shapes.push({ stroke: `M${pt(proj(core, 1, h(core, 1)))}L${pt(proj(core, 1, -DEPTH + 0.06))}`, dash: true });
  }

  // frame the block with a little air on every side
  const pad = 0.12;
  const minX = -C - pad, maxX = C + pad, minY = -0.15 - pad, maxY = 1 + DEPTH + pad; // no ground rises above -0.11 on screen
  return { viewBox: `${r2(minX)} ${r2(minY)} ${r2(maxX - minX)} ${r2(maxY - minY)}`, shapes };
}
