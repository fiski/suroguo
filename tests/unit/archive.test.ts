import { describe, it, expect } from 'vitest';
import { checkLoreLinks, docNumber, filterDocs, sortDocs, type MissionLike, type DocLike } from '../../src/lib/archive';

const ryugu: MissionLike = {
  id: 'ryugu',
  data: { timeline: [{ id: 'launch', date: '2021-01-10', title: 'Launch', text: '' }, { id: 'deviation', date: '2021-11-30', title: 'Deviation', text: '' }] },
};
const bennu: MissionLike = { id: 'bennu', data: { timeline: [{ id: 'selection', date: '2020-05-01', title: 'Selection', text: '' }] } };

function doc(id: string, data: Partial<DocLike['data']>): DocLike {
  return { id, data: { date: '2022-01-01', clearance: 'CREW', ...data } as DocLike['data'] };
}

describe('checkLoreLinks', () => {
  it('accepts a doc pointing at an existing mission event', () => {
    expect(checkLoreLinks([ryugu, bennu], [doc('a', { mission: { id: 'ryugu' }, event: 'deviation' })])).toEqual([]);
  });
  it('reports an event missing from the mission timeline', () => {
    const errors = checkLoreLinks([ryugu], [doc('a', { mission: { id: 'ryugu' }, event: 'unknown-event' })]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('unknown-event');
  });
  it('reports an event set without a mission', () => {
    expect(checkLoreLinks([ryugu], [doc('a', { event: 'deviation' })])).toHaveLength(1);
  });
  it('reports an unknown mission', () => {
    expect(checkLoreLinks([ryugu], [doc('a', { mission: { id: 'ceres' } })])).toHaveLength(1);
  });
});

describe('filterDocs', () => {
  const docs = [
    doc('a', { clearance: 'OFFICER', mission: { id: 'bennu' }, date: '2021-03-01' }),
    doc('b', { clearance: 'OFFICER', mission: { id: 'ryugu' }, date: '2022-03-01' }),
    doc('c', { clearance: 'CREW', mission: { id: 'bennu' }, date: '2022-04-01' }),
  ];
  it('combines clearance and mission', () => {
    expect(filterDocs(docs, { clearance: 'OFFICER', mission: 'bennu' }).map((d) => d.id)).toEqual(['a']);
  });
  it('filters by year', () => {
    expect(filterDocs(docs, { year: '2022' }).map((d) => d.id)).toEqual(['b', 'c']);
  });
  it('returns an empty list when nothing matches', () => {
    expect(filterDocs(docs, { clearance: 'BOARD' })).toEqual([]);
  });
});

describe('sortDocs', () => {
  it('puts the newest in-world date first', () => {
    const sorted = sortDocs([doc('old', { date: '2021-11-30' }), doc('new', { date: '2022-03-01' })]);
    expect(sorted.map((d) => d.id)).toEqual(['new', 'old']);
  });
});

describe('docNumber', () => {
  it('formats as SMC-<year>-<4 digits>', () => {
    expect(docNumber('crew-welcome', '2027-01-10')).toMatch(/^SMC-2027-\d{4}$/);
  });
  it('is stable for the same document', () => {
    expect(docNumber('crew-welcome', '2027-01-10')).toBe(docNumber('crew-welcome', '2027-01-10'));
  });
  it('differs between documents', () => {
    expect(docNumber('a', '2027-01-01')).not.toBe(docNumber('b', '2027-01-01'));
  });
});
