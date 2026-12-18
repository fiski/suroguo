import { describe, expect, it } from 'vitest';
import { STAGES, LINES, FACTS, activeStage } from '../../src/lib/operations';
import { ROLES } from '../../src/lib/roles';

describe('operations content', () => {
  it('tells the five stages in order', () => {
    expect(STAGES.map((s) => s.title)).toEqual(['Survey', 'Landing', 'Extraction', 'Processing', 'Depot']);
    expect(STAGES.map((s) => s.n)).toEqual(['01', '02', '03', '04', '05']);
  });

  it('counts real quantities and names only Bennu / Voyage 2030 roles', () => {
    for (const s of STAGES) {
      expect(s.dots.filled).toBeLessThanOrEqual(s.dots.total);
      expect(s.roles.length).toBeGreaterThan(0);
      for (const id of s.roles) {
        const r = ROLES.find((x) => x.id === id);
        expect(r, id).toBeTruthy();
        expect(['Bennu surface station', 'Voyage 2030']).toContain(r!.place);
      }
    }
    expect(STAGES[2].dots).toMatchObject({ total: 100, filled: 82 });
  });

  it('has four cinematic lines and the facts row', () => {
    expect(LINES).toHaveLength(4);
    expect(FACTS.map((f) => f.value)).toEqual(['490 m', '7.3 × 10⁷ t', '48', '01.09.2030']);
  });

  it('never promises a stay length or a return', () => {
    const all = JSON.stringify({ STAGES, LINES, FACTS }).toLowerCase();
    for (const banned of ['years on station', 'come home', 'return to earth']) expect(all).not.toContain(banned);
  });
});

describe('activeStage', () => {
  it('shows stage 1 before the first document reaches the middle', () => {
    expect(activeStage([100, 900, 1700, 2500, 3300], 50)).toBe(0);
  });
  it('is the last stage whose top has crossed the middle', () => {
    expect(activeStage([100, 900, 1700, 2500, 3300], 950)).toBe(1);
    expect(activeStage([-3000, -2200, -1400, -600, 200], 450)).toBe(4);
  });
});
