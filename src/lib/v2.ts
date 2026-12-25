// Route table for the corporate desktop (the old v1 pages are gone; their URLs redirect, see public/_redirects).

/** The desktop itself, the Corporate door's destination. */
export const HOME = '/corporate';

/**
 * sessionStorage key set the first time the desktop (HOME) loads in a browser session. V2Base.astro reads it before
 * the first paint: unset, the desktop powers on (html.v2-boot); set, it just appears. The front page's Corporate door
 * always powers it on (it leaves HOME under DOOR_KEY, src/lib/door.ts).
 */
export const BOOT_KEY = 'suroguo-v2-boot';

export type SectionKey = 'about' | 'missions' | 'operations' | 'careers' | 'voyage' | 'recital' | 'apply' | 'credits' | 'people';

export const INDEX: readonly { key: SectionKey; n: string; label: string; href: string }[] = [
  { key: 'about', n: '01', label: 'About', href: '/about' },
  { key: 'missions', n: '02', label: 'Missions', href: '/missions' },
  { key: 'operations', n: '03', label: 'Operations', href: '/operations' },
  { key: 'careers', n: '04', label: 'Careers', href: '/careers' },
  { key: 'voyage', n: '05', label: 'Voyage 2030', href: '/voyage' },
  { key: 'people', n: '06', label: 'People', href: '/people' },
];

// windows that are not index rows: the Recital (its own panel in the index column), the sign-up form and the
// image credits (a link at the index column's foot)
export const EXTRA: readonly { key: SectionKey; href: string }[] = [
  { key: 'recital', href: '/recital' },
  { key: 'apply', href: '/apply' },
  { key: 'credits', href: '/credits' },
];

function trim(path: string): string {
  const p = path.replace(/\/+$/, '');
  return p === '' ? '/' : p;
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
  if (key === 'credits') return '.v2-index-foot a[href="/credits"]';
  if (key === 'apply') return '.site-header .cta';
  const row = INDEX.find((r) => r.key === key);
  return row ? `.v2-index a[href="${row.href}"]` : null;
}
