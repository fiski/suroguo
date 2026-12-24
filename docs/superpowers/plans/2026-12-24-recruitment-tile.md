# Recruitment Tile Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the v2 desktop's "Voyage 2030 / Verse" typewriter tile with a recruitment tile: headline, a 48-seat dot board with the open places pulsing, and a "Claim a place" bar that opens Careers.

**Architecture:** Seat numbers live in a small pure module (`src/lib/recruitment.ts`, unit tested). A new static tile component renders headline, board and readout from it; CSS does the pulse and the boot flicker. Desktop.astro swaps the tile in, the router's HOME map follows.

**Tech Stack:** Astro, TypeScript, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-24-recruitment-tile-design.md`

## Global Constraints

- Crew 48; open places = `ROLES.length` (5 today); board 12 x 4.
- Copy: label `Recruitment` / `Open`; "Forty-eight places."; "One asteroid. Leaving September 2030."; bar "Claim a place"; readout "05 places open".
- Never use "·" as a separator.
- Motion is opacity only; none under `html.reduced`.
- The bar is outlined, never solid at rest (the Recital bar stays the one solid bar).

## Review Focus

- Reduced motion: no pulse and no flicker on any seat (e2e asserts animation-name none).
- Smallest desktop (64rem x 36rem): headline, board and bar fit without clipping (check by screenshot).
- Stacked mobile layout: board drops under the headline instead of squeezing.
- Open seats never adjacent, so they read as separate gaps (unit test).
- Role count changes: board follows `ROLES.length` with no other edit (unit test with another count).

---

### Task 1: Seat model

**Files:**
- Create: `src/lib/recruitment.ts`
- Test: `tests/unit/recruitment.test.ts`

**Interfaces:**
- Produces: `CREW = 48`; `openSeats(total: number, open: number): number[]` (sorted indices); `seats(): { open: boolean; delay: number }[]` (length CREW, open count `ROLES.length`, delay 0..1 a fixed scattered boot order).

- [ ] Write tests: `openSeats(48, 5)` has 5 distinct sorted indices in [0, 48), same result twice, no two differing by 1 or by 12 (row neighbours); `openSeats(48, 9)` has 9; `seats()` length 48, `filter(open).length === ROLES.length`, every delay in [0, 1], delays not sorted ascending.
- [ ] Run `npx vitest run tests/unit/recruitment.test.ts`: FAIL (module missing).
- [ ] Implement: spread open seats by stepping a fixed stride (coprime with 48, e.g. 17) from a fixed start, skipping a candidate adjacent to one taken; delay from a small integer hash of the index.
- [ ] Run again: PASS. Commit.

### Task 2: Tile on the desktop

**Files:**
- Create: `src/components/v2/tiles/RecruitTile.astro`
- Delete: `src/components/v2/tiles/VerseTile.astro`
- Modify: `src/components/v2/Desktop.astro:61-64, 239`, `src/scripts/v2-router.ts:88`
- Test: `tests/e2e/v2.spec.ts` (reduced-motion test around line 485, plus a new test)

**Interfaces:**
- Consumes: `seats()`, `CREW` from Task 1.

- [ ] Update e2e: new test `recruitment tile pitches the open places` (on /v2: `[data-tile=recruit]` has href `/v2/careers`, contains "Forty-eight places.", "Claim a place", "05 places open" built from ROLES.length, has 48 `.seat` and ROLES.length `.seat.is-open`); reduced-motion test drops HERO_LINES and asserts every `.seat` has animationName `none`.
- [ ] Run `npx playwright test tests/e2e/v2.spec.ts -g "recruit|reduced"` (with LD_LIBRARY_PATH set): FAIL.
- [ ] Build RecruitTile: two columns (copy left, board right), board as 12-column grid of `<i class="seat">` with `--d` delay, readout under it; open seats hollow rings pulsing (opacity), scan blue when the parent tile is hovered or linked; boot flicker per seat under `html.v2-boot:not(.reduced)` using `--d`; stacked below the desktop breakpoint.
- [ ] Desktop.astro: tile becomes `class="v2-tile t-recruit" href="/v2/careers" data-tile="recruit" data-link="section:careers"`, label `Recruitment <i>Open</i>`; `.t-verse` grid rule renamed. Router: `about: 'recruit'`. Remove VerseTile.
- [ ] Run the e2e tests again plus `npx vitest run` and `npx astro check`: PASS. Screenshot /v2 at 1024x576 and 1600x900 and look. Commit.
