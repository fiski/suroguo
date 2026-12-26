import { describe, it, expect } from 'vitest';
import * as people from '../../src/lib/people';
import { OFFICES, PEOPLE, inOffice } from '../../src/lib/people';

const STAFF_ID = /^SMC-(\d{4})-(\d{4})$/;
const parts = (id: string) => { const [, year, n] = id.match(STAFF_ID)!; return { year: +year, n: +n }; };
const byName = (name: string) => PEOPLE.find((p) => p.name === name)!;

describe('people', () => {
  it('has the board row and the directory', () => {
    expect(inOffice('board').map((p) => p.name)).toEqual(['Kenji Moriyama', 'Dr. Mei-Ling Chao', 'Henrik Sjöberg', 'Ji-hoon Park', 'Ilse Varga', 'Catherine Dunmore']);
    expect(PEOPLE).toHaveLength(12);
    expect(new Set(PEOPLE.map((p) => p.id)).size).toBe(12);
    for (const o of OFFICES) expect(inOffice(o.id).length, o.id).toBeGreaterThan(0);
  });
  it('dates the board and only the board', () => {
    for (const p of PEOPLE) expect(p.born !== undefined, p.id).toBe(p.office === 'board');
    expect(byName('Kenji Moriyama')).toMatchObject({ born: 1959, since: 2019, title: 'Chair of the Board' });
  });
  it('gives everyone a staff ID, numbered in the order they joined', () => {
    for (const p of PEOPLE) expect(p.staffId, p.id).toMatch(STAFF_ID);
    expect(new Set(PEOPLE.map((p) => p.staffId)).size).toBe(12);
    const ids = PEOPLE.map((p) => parts(p.staffId)).sort((a, b) => a.n - b.n);
    for (let i = 1; i < ids.length; i++) expect(ids[i].year).toBeGreaterThanOrEqual(ids[i - 1].year);
    expect(byName('Kenji Moriyama').staffId).toBe('SMC-2019-0001');
  });
  it('has nobody join after a document they wrote in the archive', () => {
    expect(parts(byName('Amaru Quispe').staffId).year).toBeLessThanOrEqual(2025);
    expect(parts(byName('Elif Brandt').staffId).year).toBeLessThanOrEqual(2025);
    expect(parts(byName('Tomas Ferreira').staffId).year).toBeLessThanOrEqual(2026);
    expect(parts(byName('Hanne Okafor').staffId).year).toBeLessThanOrEqual(2026);
    expect(parts(byName('Ilse Varga').staffId).year).toBeLessThanOrEqual(2027);
  });
  it('gives a country, or Ryugu for the station crew, never a town', () => {
    for (const p of PEOPLE) expect(['Sweden', 'Ryugu'], p.id).toContain(p.based);
    expect(byName('Ilse Varga').based).toBe('Ryugu');
    expect(byName('Dr. Mei-Ling Chao').based).toBe('Sweden');
  });
  it('has Clara Whitfield as Head of Communications', () => {
    expect(inOffice('press').map((p) => [p.name, p.title])).toEqual([['Clara Whitfield', 'Head of Communications']]);
    expect(PEOPLE.some((p) => p.name.includes('Lindqvist'))).toBe(false);
  });
  it('carries no contact details', () => {
    for (const p of PEOPLE) expect(Object.keys(p).filter((k) => k === 'email' || k === 'phone'), p.id).toEqual([]);
    expect('ENQUIRIES' in people).toBe(false);
  });
});
