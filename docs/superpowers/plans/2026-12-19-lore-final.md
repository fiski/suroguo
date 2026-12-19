# Lore Final Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the placeholder lore into final lore: in-voice clues, a deliberate Bennu water figure, no placeholder markers.

**Architecture:** Content and copy edits in Astro pages and markdown collections; one small normalisation tweak in
`src/lib/clearance.ts`; a unit test that keeps placeholder markers from coming back.

**Tech Stack:** Astro 5 content collections, Vitest, Playwright (port 4322, needs
`LD_LIBRARY_PATH=$HOME/.cache/ms-playwright/local-libs/root/usr/lib/x86_64-linux-gnu`).

**Spec:** `docs/superpowers/specs/2026-12-19-lore-final-design.md`

## Global Constraints

- Passwords stay CREW `BENNU-101955`, OFFICER `DEVIATION`, BOARD `AT ANY COST`; hashes in `src/config/passwords.ts` unchanged.
- Every `data-clue` attribute and the element carrying it stays.
- The front stays sincere, never links into the archive, never says the site is fiction.
- Published water figure is **8% by mass**; Operations, SurveyGrid and the Bennu page copy stay as they are.
- Before building or testing, check `ss -ltnp | grep 4321`; if the owner's `astro dev` runs, warn it may need
  `rm -rf node_modules/.vite && npm run dev` afterwards.

## Review Focus

1. Visitor copies the charter's end with its full stop (`at any cost.`): should unlock BOARD. → test in Task 2.
2. Visitor types `bennu 101955` (space, no dash): stays wrong (the dash is part of the phrase); the CREW clue must
   make the dash recoverable. → wording check in Task 2.
3. Visitor types `Deviation` in mixed case or with surrounding spaces: unlocks OFFICER (already covered by
   `normalizePassword`; existing unit test).
4. A future content file reintroduces `placeholder: true` or a `PLACEHOLDER` comment. → test in Task 1.
5. The new clue lines must still render visibly inside `.doc-body` / on careers. → existing walkthrough e2e.

---

### Task 1: Remove placeholder markers

**Files:**
- Create: `tests/unit/no-placeholders.test.ts`
- Modify: the 11 files with `placeholder: true` (`src/content/archive/*.md` ×9, `src/content/missions/{bennu,ryugu}.md`)
- Modify: `src/content.config.ts:19,34` (drop the optional `placeholder` field from both schemas)
- Modify: `src/config/passwords.ts:3,8-10`, `src/components/Footer.astro:34`, `src/pages/careers.astro:39`,
  `src/content/archive/crew-welcome.md:26`, `src/content/archive/deviation-briefing.md:32` (drop `PLACEHOLDER` comments)
- Modify: `README.md:138,146`, `tests/e2e/walkthrough.spec.ts:4`

- [ ] **Step 1: Write the failing test** `no placeholder markers in src`: recursively read every `.md`, `.astro`,
  `.ts` file under `src/` with `node:fs`; `expect(offenders).toEqual([])` where offenders are files matching
  `/placeholder:\s*true|PLACEHOLDER/`. (Lower-case `placeholder` alone must not match: it is a valid HTML attribute.)
- [ ] **Step 2: Run** `npx vitest run tests/unit/no-placeholders.test.ts` — expect FAIL listing ~16 files.
- [ ] **Step 3: Remove the markers** listed above. README 138 → say the archive documents are the current lore and can
  be rewritten or deleted freely; README 146 → "There are three levels, each with its own phrase:". Walkthrough
  comment → "Follows the clue trail from the front page down to BOARD."
- [ ] **Step 4: Run** `npx vitest run` and `npx astro check` — expect all pass, 0 errors.
- [ ] **Step 5: Commit** `chore: retire placeholder markers from lore and config`

### Task 2: Clues in the company's voice

**Files:**
- Modify: `src/pages/careers.astro:40`, `src/content/archive/crew-welcome.md:27`,
  `src/content/archive/deviation-briefing.md:33`
- Modify: `src/lib/clearance.ts:12` (`normalizePassword`)
- Test: `tests/unit/clearance.test.ts`, `tests/e2e/walkthrough.spec.ts`

- [ ] **Step 1: Write the failing test** in `clearance.test.ts`:
  `expect(normalizePassword('at any cost.')).toBe('AT ANY COST')` and
  `expect(normalizePassword('“Deviation”')).toBe('DEVIATION')`.
- [ ] **Step 2: Run** `npx vitest run tests/unit/clearance.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** in `normalizePassword(input: string): string`: after trimming, strip leading/trailing
  punctuation and quotes (`. , ; : ! ? " ' “ ” ‘ ’`) before collapsing spaces and upper-casing. Inner `-` must survive.
- [ ] **Step 4: Run** the unit tests — expect PASS (existing `'  at  any cost '` case included).
- [ ] **Step 5: Rewrite the three clue lines** (copy, shown to the owner before commit):
  - careers `crew-phrase`: recruitment voice; day-one station access is issued under the designation of your first
    target, written as crews write it on their patch, target name, a dash, its number.
  - crew-welcome `officer-phrase`: Varga's P.S.; officers' phrase changed after Ryugu; it is what we call that mission now.
  - deviation-briefing `board-phrase`: records-office note; forward to the Board; Board phrase unchanged, the closing
    words of our own charter.
- [ ] **Step 6: Run** `npm run build && LD_LIBRARY_PATH=… npx playwright test walkthrough shell` — expect PASS.
- [ ] **Step 7: Commit** `feat: clues read as company writing; phrase input forgives punctuation`

### Task 3: Bennu water figure and timeline note

**Files:**
- Modify: `src/content/archive/bennu-survey-log.md` (body)
- Modify: `README.md:12`

- [ ] **Step 1: Rewrite the survey log body** with numbers: selection model assumed about 9% water by mass; sample
  measures 3% ± 5; Communications asks whether 8 (the upper error bar) can be used; Quispe agrees only to quote it
  *as* the upper bar; the announcement says "rich in water-bearing minerals". Keep the existing closing line.
- [ ] **Step 2: README 12** → "Mission and archive history runs up to early 2027, the in-world present."
- [ ] **Step 3: Run** `npx vitest run && npx astro check && npm run build && LD_LIBRARY_PATH=… npx playwright test`
  — expect all PASS.
- [ ] **Step 4: Commit** `feat: survey log records the measured Bennu water behind the published 8%`
