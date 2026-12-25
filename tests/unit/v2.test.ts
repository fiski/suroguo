import { describe, it, expect } from 'vitest';
import { sectionOf, returnTo, INDEX, EXTRA, HOME } from '../../src/lib/v2';

describe('desktop routes', () => {
  it('lives at /corporate', () => expect(HOME).toBe('/corporate'));
  it('has root URLs, none under /v2', () => {
    for (const row of [...INDEX, ...EXTRA]) expect(row.href).toMatch(/^\/[a-z]+$/);
  });
  it('maps paths to index rows', () => {
    expect(sectionOf('/corporate')).toBeNull();
    expect(sectionOf('/')).toBeNull();
    expect(sectionOf('/portal')).toBeNull();
    expect(sectionOf('/missions/ryugu')).toBe('missions');
    expect(sectionOf('/about/')).toBe('about');
    expect(sectionOf('/operations/depot')).toBe('operations');
    expect(sectionOf('/careers/medical-officer')).toBe('careers');
    expect(sectionOf('/voyage')).toBe('voyage');
    expect(sectionOf('/recital')).toBe('recital');
    expect(sectionOf('/apply/')).toBe('apply');
    expect(sectionOf('/credits')).toBe('credits');
    expect(sectionOf('/people')).toBe('people');
    expect(INDEX.map((r) => r.n)).toEqual(['01', '02', '03', '04', '05', '06']);
  });
  it('returns focus to the right place', () => {
    expect(returnTo('missions')).toBe('.v2-index a[href="/missions"]');
    expect(returnTo('credits')).toBe('.v2-index-foot a[href="/credits"]');
    expect(returnTo('recital')).toBe('.v2-recital');
    expect(returnTo(null)).toBeNull();
  });
});
