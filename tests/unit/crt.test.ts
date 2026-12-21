import { describe, it, expect } from 'vitest';
import { barrelMap, decay, hudDate, hudTime, meterCells } from '../../src/lib/crt';
import { contours, hexRows, seed, traces } from '../../src/lib/plate';

describe('barrelMap', () => {
  const m = barrelMap(64, 40, 0.02, 1280, 800);
  const px = (x: number, y: number) => {
    const i = (y * m.width + x) * 4;
    return [m.data[i], m.data[i + 1]];
  };
  it('leaves the centre alone', () => {
    const [r, g] = px(32, 20);
    expect(Math.abs(r - 128)).toBeLessThanOrEqual(1);
    expect(Math.abs(g - 128)).toBeLessThanOrEqual(1);
  });
  it('samples outward at the edges (bulge)', () => {
    expect(px(63, 20)[0]).toBeGreaterThan(128);
    expect(px(0, 20)[0]).toBeLessThan(128);
    expect(px(32, 39)[1]).toBeGreaterThan(128);
    expect(px(32, 0)[1]).toBeLessThan(128);
  });
  it('never clips: corner bytes stay inside 0..255 with room to spare', () => {
    const [r, g] = px(63, 39);
    expect(r).toBeLessThan(255);
    expect(g).toBeLessThan(255);
  });
  it('scale turns the corner byte back into the real pixel shift', () => {
    const [r] = px(m.width - 1, m.height - 1);
    const shift = ((r - 128) / 255) * m.scale;
    // corner of a 1280px-wide screen, k = 0.02 → about 0.02 * 2 * 640 = 25.6px
    expect(shift).toBeGreaterThan(20);
    expect(shift).toBeLessThan(27);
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
