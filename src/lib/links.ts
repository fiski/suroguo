/**
 * Desktop link tokens (data-link on index rows, tiles and tile rows): space-separated names such as
 * "section:missions mission:ryugu". Two elements belong together when they share one token. src/scripts/v2-links.ts
 * lights the partners of whatever is pointed at or focused.
 */
export function tokens(value: string | null | undefined): string[] {
  return (value ?? '').split(/\s+/).filter(Boolean);
}

export function shares(a: string | null | undefined, b: string | null | undefined): boolean {
  const mine = new Set(tokens(a));
  return tokens(b).some((t) => mine.has(t));
}
