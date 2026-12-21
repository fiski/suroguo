import { LEVELS, type Level } from './levels';

/** localStorage key of the portal's CRT switch ('off' when switched off). */
export const CRT_KEY = 'suroguo-crt';

/**
 * Where a point of the flat picture lands on the curved face of the tube (barrel distortion).
 * The tube at normalised position o (each axis in [-1, 1]) shows the picture at o * (1 + k * |o|²),
 * so a picture point s lands at s * t, with t solving t * (1 + k * t² * |s|²) = 1. The centre stays
 * put, the edges are pulled in and the corners most of all, so straight lines bow out like glass.
 */
export function bendPoint(x: number, y: number, width: number, height: number, k: number): [number, number] {
  if (!k || !width || !height) return [x, y];
  const u = (x / width) * 2 - 1;
  const v = (y / height) * 2 - 1;
  const s2 = u * u + v * v;
  let t = 1;
  for (let i = 0; i < 5; i++) t -= (t + k * s2 * t * t * t - 1) / (1 + 3 * k * s2 * t * t);
  return [((u * t + 1) / 2) * width, ((v * t + 1) / 2) * height];
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** Corner radii: top-left, top-right, bottom-right, bottom-left. */
export type Radii = [number, number, number, number];

const STEP = 12;

/** Points along a rounded box, clockwise from the foot of its left side, straight runs cut every STEP px. */
function outlinePoints({ x, y, w, h }: Box, radii: Radii, openBottom: boolean): [number, number][] {
  const lim = Math.min(w, h) / 2;
  const [tl, tr, br, bl] = radii.map((r) => Math.max(0, Math.min(r, lim)));
  const pts: [number, number][] = [[x, y + h - (openBottom ? 0 : bl)]];
  const line = (x1: number, y1: number) => {
    const [x0, y0] = pts[pts.length - 1];
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / STEP));
    for (let i = 1; i <= n; i++) pts.push([x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]);
  };
  // a quarter turn clockwise (y points down), starting at angle a0
  const arc = (cx: number, cy: number, r: number, a0: number) => {
    if (r <= 0) return;
    const n = Math.max(2, Math.ceil(r / 3));
    for (let i = 1; i <= n; i++) {
      const a = a0 + (Math.PI / 2) * (i / n);
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  };
  line(x, y + tl);
  arc(x + tl, y + tl, tl, Math.PI);
  line(x + w - tr, y);
  arc(x + w - tr, y + tr, tr, -Math.PI / 2);
  line(x + w, y + h - (openBottom ? 0 : br));
  if (openBottom) return pts;
  arc(x + w - br, y + h - br, br, 0);
  line(x + bl, y + h);
  arc(x + bl, y + h - bl, bl, Math.PI / 2);
  return pts;
}

/**
 * SVG path data for a rounded box drawn on the tube (`width` x `height`), bent with the glass by `k`.
 * `openBottom` leaves the bottom side out (a cell that opens onto the frame).
 */
export function bentOutline(box: Box, radii: Radii, width: number, height: number, k: number, openBottom = false): string {
  const f = (n: number) => String(Math.round(n * 10) / 10);
  const path = outlinePoints(box, radii, openBottom)
    .map(([x, y]) => bendPoint(x, y, width, height, k))
    .map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)},${f(y)}`)
    .join('');
  return openBottom ? path : `${path}Z`;
}

/** How much of a hit is left at progress t (0 → 1): a fast, eased fall to nothing. */
export function decay(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return (1 - c) * (1 - c);
}

/** Cells lit on the three-cell clearance meter (the "battery" in the HUD). */
export function meterCells(level: Level | null): number {
  return level ? LEVELS.indexOf(level) + 1 : 0;
}

/** HUD date: day and month of the visitor's clock, in-world year. DD.MM.YYYY */
export function hudDate(now: Date, year = 2027): string {
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  return `${dd}.${mm}.${year}`;
}

export function hudTime(now: Date): string {
  return [now.getHours(), now.getMinutes(), now.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':');
}
