import { describe, expect, it } from 'vitest';
import { CREW, openSeats, seats } from '../../src/lib/recruitment';
import { ROLES } from '../../src/lib/roles';

describe('openSeats', () => {
  it('picks distinct, sorted seats inside the board, the same every time', () => {
    const s = openSeats(48, 5);
    expect(s).toHaveLength(5);
    expect(new Set(s).size).toBe(5);
    expect([...s].sort((a, b) => a - b)).toEqual(s);
    for (const i of s) { expect(i).toBeGreaterThanOrEqual(0); expect(i).toBeLessThan(48); }
    expect(openSeats(48, 5)).toEqual(s);
  });

  it('never puts two open seats side by side or one above the other', () => {
    for (const n of [5, 9]) {
      const s = openSeats(48, n);
      expect(s).toHaveLength(n);
      for (const a of s) for (const b of s) {
        if (a === b) continue;
        const sameRow = Math.floor(a / 12) === Math.floor(b / 12);
        expect(sameRow && Math.abs(a - b) === 1).toBe(false);
        expect(Math.abs(a - b) === 12).toBe(false);
      }
    }
  });
});

describe('seats', () => {
  it('has one seat per crew place and one open seat per open role', () => {
    const all = seats();
    expect(CREW).toBe(48);
    expect(all).toHaveLength(48);
    expect(all.filter((s) => s.open)).toHaveLength(ROLES.length);
  });

  it('switches seats on in a scattered order', () => {
    const d = seats().map((s) => s.delay);
    for (const x of d) { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(1); }
    expect([...d].sort((a, b) => a - b)).not.toEqual(d);
  });
});
