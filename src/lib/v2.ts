// Route table for the v2 desktop: maps v1 pages to their v2 counterparts and back.

// v2 is offered next to v1 (the front page's second corporate way in, the header toggle) and indexed.
export const V2_PUBLIC = true;

export type Base = '' | '/v2';

/**
 * sessionStorage key set the first time /v2 loads in a browser session. V2Base.astro reads it before the first
 * paint: unset, the desktop powers on (html.v2-boot); set, it just appears. The front page's v2 link always powers
 * it on (it leaves '/v2' under DOOR_KEY, src/lib/door.ts).
 */
export const BOOT_KEY = 'suroguo-v2-boot';

export type SectionKey = 'about' | 'missions' | 'operations' | 'careers' | 'voyage' | 'recital' | 'apply' | 'credits';

export const INDEX: readonly { key: SectionKey; n: string; label: string; href: string }[] = [
  { key: 'about', n: '01', label: 'About', href: '/v2/about' },
  { key: 'missions', n: '02', label: 'Missions', href: '/v2/missions' },
  { key: 'operations', n: '03', label: 'Operations', href: '/v2/operations' },
  { key: 'careers', n: '04', label: 'Careers', href: '/v2/careers' },
  { key: 'voyage', n: '05', label: 'Voyage 2030', href: '/v2/voyage' },
];

// windows that are not index rows: the Recital (its own panel in the index column), the sign-up form and the
// image credits (a link at the index column's foot)
export const EXTRA: readonly { key: SectionKey; href: string }[] = [
  { key: 'recital', href: '/v2/recital' },
  { key: 'apply', href: '/v2/apply' },
  { key: 'credits', href: '/v2/credits' },
];

// [v1, v2]
const PAIRS: readonly (readonly [string, string])[] = [
  ['/corporate', '/v2'],
  ['/vision', '/v2/about'],
  ['/missions', '/v2/missions'],
  ['/operations', '/v2/operations'],
  ['/careers', '/v2/careers'],
  ['/recital', '/v2/recital'],
  ['/apply', '/v2/apply'],
  ['/credits', '/v2/credits'],
];

function trim(path: string): string {
  const p = path.replace(/\/+$/, '');
  return p === '' ? '/' : p;
}

// The v2 path for a v1 path, or null if there is none.
function toV2(p: string): string | null {
  for (const [v1, v2] of PAIRS) if (p === v1) return v2;
  if (p.startsWith('/missions/')) return '/v2' + p;
  return null;
}

// The v1 path for a v2 path, or null if there is none.
function toV1(p: string): string | null {
  for (const [v1, v2] of PAIRS) if (p === v2) return v1;
  if (p === '/v2/missions/survey-09') return '/corporate'; // v1 shows the survey on the corporate page
  if (p.startsWith('/v2/missions/')) return p.slice(3);
  if (p.startsWith('/v2/operations/')) return '/operations#' + p.slice('/v2/operations/'.length); // v1's stage documents
  if (p.startsWith('/v2/careers/')) return '/careers'; // v1 lists every role on one page
  return null;
}

const isV2 = (p: string) => p === '/v2' || p.startsWith('/v2/');

export function counterpart(path: string): string {
  const p = trim(path);
  if (isV2(p)) return toV1(p) ?? '/corporate';
  return toV2(p) ?? '/v2';
}

export function linkFor(base: Base, v1Path: string): string {
  if (base !== '/v2') return v1Path;
  return toV2(trim(v1Path)) ?? v1Path;
}

export function sectionOf(path: string): SectionKey | null {
  const p = trim(path);
  for (const row of [...INDEX, ...EXTRA]) {
    if (p === row.href || p.startsWith(row.href + '/')) return row.key;
  }
  return null;
}

/** Where focus returns when a section's window closes: its index row, the Recital panel, the credits link or the
 *  header's sign-up. */
export function returnTo(key: SectionKey | null): string | null {
  if (key === 'recital') return '.v2-recital';
  if (key === 'credits') return '.v2-index-foot a[href="/v2/credits"]';
  if (key === 'apply') return '.site-header .cta';
  const row = INDEX.find((r) => r.key === key);
  return row ? `.v2-index a[href="${row.href}"]` : null;
}
