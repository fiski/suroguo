// One-off (2026-12-17): moves the fiction's history forward 5 years so it ends
// just before the in-world present (2027), and moves the voyage to 2030.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const YEARS = 5;
const dirs = ['src/content/archive', 'src/content/missions'];
const shift = (s) => s.replace(/date: "(\d{4})-(\d{2})-(\d{2})"/g, (_, y, m, d) => `date: "${+y + YEARS}-${m}-${d}"`);

for (const dir of dirs) {
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.md'))) {
    const path = `${dir}/${f}`;
    let text = readFileSync(path, 'utf8');
    if (f === 'bennu.md') {
      text = text.replace(/- id: voyage-2022\n(\s+)date: "2022-09-01"\n(\s+)title: Voyage 2022 departs/,
        '- id: voyage-2030\n$1date: "2025-09-01"\n$2title: Voyage 2030 departs'); // 2025 + 5 → 2030 below
    }
    writeFileSync(path, shift(text));
  }
}
