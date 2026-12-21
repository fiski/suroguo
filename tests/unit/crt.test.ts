import { describe, it, expect } from 'vitest';
import { bendPoint, bentOutline, decay, hudDate, hudTime, meterCells } from '../../src/lib/crt';
import { contours, hexRows, seed, traces } from '../../src/lib/plate';

describe('bendPoint', () => {
  const W = 1280;
  const H = 800;
  const k = 0.022;
  it('leaves the centre alone', () => {
    const [x, y] = bendPoint(640, 400, W, H, k);
    expect(x).toBeCloseTo(640);
    expect(y).toBeCloseTo(400);
  });
  it('pulls the edges in, the corners most of all (bulging glass)', () => {
    const [rx] = bendPoint(W, 400, W, H, k);
    const [lx] = bendPoint(0, 400, W, H, k);
    const [, by] = bendPoint(640, H, W, H, k);
    expect(rx).toBeLessThan(W);
    expect(lx).toBeGreaterThan(0);
    expect(by).toBeLessThan(H);
    const [cx, cy] = bendPoint(W, H, W, H, k);
    expect(W - cx).toBeGreaterThan(W - rx);
    // corner of a 1280px-wide screen, k = 0.022: about 0.022 * 2 * 640 = 28px
    expect(W - cx).toBeGreaterThan(22);
    expect(W - cx).toBeLessThan(29);
    expect(H - cy).toBeGreaterThan(14);
  });
  it('is the inverse of the screen sampling the picture at uv * (1 + k r²)', () => {
    for (const [x, y] of [[0, 0], [1100, 90], [300, 760], [1280, 400]]) {
      const [ox, oy] = bendPoint(x, y, W, H, k);
      const u = (ox / W) * 2 - 1;
      const v = (oy / H) * 2 - 1;
      const f = 1 + k * (u * u + v * v);
      expect(((u * f + 1) / 2) * W).toBeCloseTo(x, 3);
      expect(((v * f + 1) / 2) * H).toBeCloseTo(y, 3);
    }
  });
  it('is flat when the curve is off', () => {
    expect(bendPoint(10, 20, W, H, 0)).toEqual([10, 20]);
  });
});

describe('bentOutline', () => {
  const box = { x: 10, y: 10, w: 200, h: 40 };
  const nums = (d: string) => d.match(/-?\d+(\.\d+)?/g)!.map(Number);
  it('traces a closed box, cut into short runs so it can bend', () => {
    const d = bentOutline(box, [0, 0, 0, 0], 1280, 800, 0);
    expect(d.startsWith('M')).toBe(true);
    expect(d.endsWith('Z')).toBe(true);
    expect(nums(d).length / 2).toBeGreaterThan(20);
    const xs = nums(d).filter((_, i) => i % 2 === 0);
    const ys = nums(d).filter((_, i) => i % 2 === 1);
    expect(Math.min(...xs)).toBeCloseTo(10);
    expect(Math.max(...xs)).toBeCloseTo(210);
    expect(Math.min(...ys)).toBeCloseTo(10);
    expect(Math.max(...ys)).toBeCloseTo(50);
  });
  it('leaves the bottom side out when asked', () => {
    const d = bentOutline(box, [0, 0, 0, 0], 1280, 800, 0, true);
    expect(d.endsWith('Z')).toBe(false);
    const pts = nums(d);
    expect(pts.slice(0, 2)).toEqual([10, 50]);
    expect(pts.slice(-2)).toEqual([210, 50]);
  });
  it('rounds the corners it is given', () => {
    const d = bentOutline(box, [8, 0, 0, 0], 1280, 800, 0);
    const pts = nums(d);
    const pairs = pts.flatMap((_, i) => (i % 2 ? [] : [[pts[i], pts[i + 1]]]));
    expect(pairs.some(([x, y]) => x === 10 && y === 10)).toBe(false);
    expect(pairs.some(([x, y]) => x > 10 && x < 18 && y > 10 && y < 18)).toBe(true);
  });
  it('bends with the glass', () => {
    const flat = nums(bentOutline({ x: 20, y: 20, w: 1240, h: 760 }, [0, 0, 0, 0], 1280, 800, 0));
    const bent = nums(bentOutline({ x: 20, y: 20, w: 1240, h: 760 }, [0, 0, 0, 0], 1280, 800, 0.022));
    expect(bent.length).toBe(flat.length);
    expect(Math.min(...bent.filter((_, i) => i % 2 === 0))).toBeGreaterThan(20);
  });
});

describe('hud helpers', () => {
  it('decay runs from full to nothing', () => {
    expect(decay(0)).toBe(1);
    expect(decay(1)).toBe(0);
    expect(decay(0.5)).toBeCloseTo(0.25);
    expect(decay(3)).toBe(0);
  });
  it('meter lights a cell per clearance rank', () => {
    expect(meterCells(null)).toBe(0);
    expect(meterCells('CREW')).toBe(1);
    expect(meterCells('OFFICER')).toBe(2);
    expect(meterCells('BOARD')).toBe(3);
  });
  it('formats the terminal date and time', () => {
    const d = new Date(2026, 11, 3, 9, 5, 7);
    expect(hudDate(d)).toBe('03.12.2027');
    expect(hudTime(d)).toBe('09:05:07');
  });
});

describe('record plate', () => {
  it('is the same for the same record and different between records', () => {
    expect(contours('a', 50, 50, 40)).toEqual(contours('a', 50, 50, 40));
    expect(contours('a', 50, 50, 40)).not.toEqual(contours('b', 50, 50, 40));
    expect(traces('a', 0, 100, 50, 20)).toEqual(traces('a', 0, 100, 50, 20));
  });
  it('draws closed contours and the asked number of traces', () => {
    const c = contours('x', 50, 50, 40, 6);
    expect(c).toHaveLength(6);
    for (const p of c) expect(p).toMatch(/^M[\d.\s-]+(L[\d.\s-]+)+Z$/);
    expect(traces('x', 0, 100, 50, 20, 3).paths).toHaveLength(3);
  });
  it('traces hold flat after the marker', () => {
    const { paths, marker } = traces('flat', 0, 100, 50, 20, 2);
    expect(marker).toBeGreaterThan(50);
    expect(marker).toBeLessThan(80);
    for (const p of paths) {
      const pts = p.slice(1).split('L').map((s) => s.split(' ').map(Number));
      const after = pts.filter(([x]) => x > marker + 1).map(([, y]) => y);
      expect(new Set(after).size).toBe(1);
    }
  });
  it('hex rows are two-digit uppercase bytes that cycle the text', () => {
    const rows = hexRows('AB', 4, 2);
    expect(rows).toEqual(['41 42 41 42', '41 42 41 42']);
    expect(hexRows('é', 2, 1)).toEqual(['C3 A9']);
  });
  it('seed gives numbers in [0, 1)', () => {
    const r = seed('s');
    for (let i = 0; i < 100; i++) {
      const n = r();
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(1);
    }
  });
});
