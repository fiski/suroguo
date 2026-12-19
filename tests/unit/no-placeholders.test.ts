import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

// The lore is final: no file under src/ may be flagged or commented as a placeholder.
// (Lower-case `placeholder` alone is fine: it is an HTML attribute.)
const MARKER = /placeholder:\s*true|PLACEHOLDER/;
const SRC = join(__dirname, '../../src');

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : /\.(md|astro|ts)$/.test(e.name) ? [join(dir, e.name)] : [],
  );
}

describe('lore', () => {
  it('has no placeholder markers in src', () => {
    const offenders = files(SRC).filter((f) => MARKER.test(readFileSync(f, 'utf8'))).map((f) => relative(SRC, f));
    expect(offenders).toEqual([]);
  });
});
