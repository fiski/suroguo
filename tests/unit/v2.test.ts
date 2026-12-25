import { describe, it, expect } from 'vitest';
import { counterpart, linkFor, sectionOf, INDEX, V2_PUBLIC } from '../../src/lib/v2';

describe('v2 routes', () => {
  it('is public', () => expect(V2_PUBLIC).toBe(true));
  it.each([
    ['/corporate', '/v2'], ['/v2', '/corporate'],
    ['/vision', '/v2/about'], ['/v2/about', '/vision'],
    ['/missions', '/v2/missions'], ['/missions/ryugu', '/v2/missions/ryugu'], ['/v2/missions/bennu', '/missions/bennu'],
    ['/operations', '/v2/operations'], ['/careers', '/v2/careers'],
    ['/v2/voyage', '/corporate'],
    ['/apply', '/v2/apply'], ['/recital', '/v2/recital'], ['/v2/recital', '/recital'], ['/v2/apply', '/apply'], ['/credits', '/v2/credits'], ['/v2/credits', '/credits'], ['/', '/v2'],
    ['/missions/ryugu/', '/v2/missions/ryugu'], ['/v2/missions/', '/missions'],
    ['/v2/missions/survey-09', '/corporate'],
    ['/v2/operations/extraction', '/operations#extraction'], ['/v2/careers/eva-specialist', '/careers'],
  ])('counterpart(%s) is %s', (from, to) => expect(counterpart(from)).toBe(to));
  it('links into v2 only where a counterpart exists', () => {
    expect(linkFor('/v2', '/careers')).toBe('/v2/careers');
    expect(linkFor('/v2', '/missions/ryugu')).toBe('/v2/missions/ryugu');
    expect(linkFor('/v2', '/apply')).toBe('/v2/apply');
    expect(linkFor('/v2', '/recital')).toBe('/v2/recital');
    expect(linkFor('/v2', '/credits')).toBe('/v2/credits');
    expect(linkFor('', '/careers')).toBe('/careers');
  });
  it('maps paths to index rows', () => {
    expect(sectionOf('/v2')).toBeNull();
    expect(sectionOf('/v2/missions/ryugu')).toBe('missions');
    expect(sectionOf('/v2/about/')).toBe('about');
    expect(sectionOf('/v2/operations/depot')).toBe('operations');
    expect(sectionOf('/v2/careers/medical-officer')).toBe('careers');
    expect(sectionOf('/v2/recital')).toBe('recital');
    expect(sectionOf('/v2/apply/')).toBe('apply');
    expect(INDEX.map((r) => r.n)).toEqual(['01', '02', '03', '04', '05']);
  });
});
