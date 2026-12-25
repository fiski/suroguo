import { describe, it, expect } from 'vitest';
import { OFFICES, PEOPLE, ENQUIRIES, FICTION_PHONE, telHref, inOffice } from '../../src/lib/people';

describe('people', () => {
  it('has the board row and the directory', () => {
    expect(inOffice('board').map((p) => p.name)).toEqual(['Kenji Moriyama', 'Dr. Mei-Ling Chao', 'Henrik Sjöberg', 'Ji-hoon Park', 'Ilse Varga', 'Catherine Dunmore']);
    expect(PEOPLE).toHaveLength(12);
    expect(new Set(PEOPLE.map((p) => p.id)).size).toBe(12);
    for (const o of OFFICES) expect(inOffice(o.id).length, o.id).toBeGreaterThan(0);
  });
  it('dates the board and only the board', () => {
    for (const p of PEOPLE) expect(p.born !== undefined, p.id).toBe(p.office === 'board');
    const chair = PEOPLE.find((p) => p.name === 'Kenji Moriyama')!;
    expect(chair).toMatchObject({ born: 1959, since: 2019, title: 'Chair of the Board' });
    expect(chair.email).toBeUndefined();
  });
  it('reaches nobody real', () => {
    const values = [...PEOPLE.flatMap((p) => [p.phone, p.email]), ...ENQUIRIES.map((e) => e.value)].filter((v): v is string => !!v);
    const phones = values.filter((v) => v.startsWith('+'));
    expect(phones.length).toBeGreaterThan(6);
    for (const v of phones) expect(v).toMatch(FICTION_PHONE);
    for (const v of values.filter((v) => v.includes('@'))) expect(v).toMatch(/^[a-z.]+@suroguo\.example$/);
    for (const p of PEOPLE.filter((p) => p.office !== 'board')) {
      expect(p.email, p.id).toBeTruthy();
      expect(p.phone, p.id).toBeTruthy();
    }
    expect(ENQUIRIES.find((e) => e.label === 'Switchboard')!.value).toBe('+46 70 174 06 05');
  });
  it('rejects numbers outside the fiction range', () => {
    expect('+46 70 174 06 04').not.toMatch(FICTION_PHONE);
    expect('+46 70 174 06 00').not.toMatch(FICTION_PHONE);
    expect('+46 70 174 06 99').toMatch(FICTION_PHONE);
  });
  it('builds tel links', () => expect(telHref('+46 70 174 06 05')).toBe('tel:+46701740605'));
});
