# People Section Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A People window at `/people`: six board and executive cards with dotted portraits, a directory of six more, and general enquiries.

**Architecture:** The cast lives in a typed module (`src/lib/people.ts`). A new section key `people` joins the desktop's index table (`src/lib/v2.ts`), the router's tile map and the header links. The window is a page like `/credits`: `Desktop open` + `Window fill` + a console component on the shared console grid, with no script.

**Tech Stack:** Astro 5, TypeScript, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-26-people-section-design.md`

## Global Constraints

- Phone numbers only from the Swedish fiction range: `+46 70 174 06 05` to `+46 70 174 06 99`.
- Emails only on `suroguo.example`.
- No `PLACEHOLDER` or `placeholder: true` anywhere in `src/` (`tests/unit/no-placeholders.test.ts`).
- No script in the window (the router drops page scripts).
- At 1440×900 the window fits and the document does not scroll; at 375 and 1024 wide nothing overflows sideways.
- No eyebrow label over a heading, no `·` separator in any copy. Text sizes on the site's ramp, nothing under 11px (0.6875rem).
- No link into the archive or `/portal` from this window.

## Review Focus

1. **Header at 375px with five links** (About, Missions, Operations, Careers, People): must not overflow. Covered by the existing narrow-screen test once `/people` is in `ROUTES` (the header is on every route); if it fails, tighten the phone tracking in `Header.astro`, do not drop a link.
2. **Short desktop window (1280×640):** the main pane scrolls inside, the document does not. Task 2 adds this check.
3. **Keyboard:** every email and phone link is reachable by Tab and has a visible focus ring; a card's Email button names its person for screen readers (`aria-label="Email Mei-Ling Chao"`). Task 2 asserts the label.
4. **The Chair has no email**: the card must not render an empty or broken Email button. Task 2 asserts it.
5. **Long title** ("Lead Geologist, Bennu survey", "Station Commander, Kanna") wraps inside its card or cell without pushing the row out of the grid. Checked in Task 3's screenshots.

---

### Task 1: Cast data and the People route key

**Files:**
- Create: `src/lib/people.ts`
- Modify: `src/lib/v2.ts` (`SectionKey`, `INDEX`)
- Modify: `src/scripts/v2-router.ts:87-90` (`HOME` tile map)
- Test: `tests/unit/people.test.ts` (new), `tests/unit/v2.test.ts`

**Interfaces:**
- Produces (`src/lib/people.ts`):
  ```ts
  export type OfficeId = 'board' | 'missions' | 'kanna' | 'welfare' | 'press';
  export interface Office { id: OfficeId; label: string }
  export interface Person {
    id: string; name: string; title: string; office: OfficeId; based: string;
    email?: string; phone?: string; born?: number; since?: number; portrait?: string;
  }
  export const OFFICES: readonly Office[];   // board 'Board & executive', missions 'Missions', kanna 'Kanna station', welfare 'Crew welfare', press 'Press & investors'
  export const PEOPLE: readonly Person[];    // the spec's cast table, in its order
  export const ENQUIRIES: readonly { label: string; value: string; href: string }[];
  export const FICTION_PHONE: RegExp;        // /^\+46 70 174 06 (0[5-9]|[1-9]\d)$/
  export function telHref(phone: string): string;           // '+46 70 174 06 05' -> 'tel:+46701740605'
  export function inOffice(office: OfficeId): Person[];
  ```
- Produces (`src/lib/v2.ts`): `SectionKey` includes `'people'`; `INDEX` row `{ key: 'people', n: '06', label: 'People', href: '/people' }`.

- [ ] **Step 1: Write the failing tests**

`tests/unit/people.test.ts`:
```ts
describe('people', () => {
  it('has the board row and the directory', () => {
    expect(inOffice('board').map((p) => p.name)).toEqual(['Kenji Moriyama', 'Dr. Mei-Ling Chao', 'Henrik Sjöberg', 'Ji-hoon Park', 'Ilse Varga', 'Catherine Dunmore']);
    expect(PEOPLE).toHaveLength(12);
    expect(new Set(PEOPLE.map((p) => p.id)).size).toBe(12);
    for (const o of OFFICES) expect(inOffice(o.id).length, o.id).toBeGreaterThan(0);
  });
  it('dates the board and only the board', () => {
    for (const p of PEOPLE) expect(p.born !== undefined, p.id).toBe(p.office === 'board');
    expect(PEOPLE.find((p) => p.name === 'Kenji Moriyama')).toMatchObject({ born: 1959, since: 2019, title: 'Chair of the Board' });
    expect(PEOPLE.find((p) => p.name === 'Kenji Moriyama')!.email).toBeUndefined();
  });
  it('reaches nobody real', () => {
    const phones = [...PEOPLE.map((p) => p.phone), ...ENQUIRIES.map((e) => e.value)].filter((v): v is string => !!v && v.startsWith('+'));
    expect(phones.length).toBeGreaterThan(6);
    for (const v of phones) expect(v).toMatch(FICTION_PHONE);
    const emails = [...PEOPLE.map((p) => p.email), ...ENQUIRIES.map((e) => e.value)].filter((v): v is string => !!v && v.includes('@'));
    for (const v of emails) expect(v).toMatch(/^[a-z.]+@suroguo\.example$/);
    for (const p of PEOPLE.filter((p) => p.office !== 'board')) { expect(p.email, p.id).toBeTruthy(); expect(p.phone, p.id).toBeTruthy(); }
    expect(ENQUIRIES.find((e) => e.label === 'Switchboard')!.value).toBe('+46 70 174 06 05');
  });
  it('builds tel links', () => expect(telHref('+46 70 174 06 05')).toBe('tel:+46701740605'));
});
```
In `tests/unit/v2.test.ts`: `expect(sectionOf('/people')).toBe('people')` and the index numbers become `['01', '02', '03', '04', '05', '06']`.

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run tests/unit/people.test.ts tests/unit/v2.test.ts`
Expected: FAIL (module `src/lib/people` not found; index has five rows).

- [ ] **Step 3: Write `src/lib/people.ts`, extend `src/lib/v2.ts`, add `people: 'recruit'` to the router's `HOME` map**

Cast values (email, phone) per person, copied from the spec's table and the approved mockup:
`kenji-moriyama` (no email, no phone), `mei-ling-chao` m.chao@, `henrik-sjoberg` h.sjoberg@, `ji-hoon-park` j.park@, `ilse-varga` i.varga@ (based Kanna), `catherine-dunmore` c.dunmore@; directory: `amaru-quispe` a.quispe@ +46 70 174 06 41 (Kanna), `sora-nakagawa` s.nakagawa@ 06 42, `elif-brandt` e.brandt@ 06 32 (Kanna), `tomas-ferreira` t.ferreira@ 06 33 (Kanna), `hanne-okafor` h.okafor@ 06 51, `sofia-lindqvist` press@ 06 61. Everyone else is based in Stockholm. All emails end `@suroguo.example`.
`ENQUIRIES`: General `contact@suroguo.example`, Press `press@suroguo.example`, Recruitment `crew@suroguo.example`, Switchboard `+46 70 174 06 05`; `href` is `mailto:` or `telHref`.

- [ ] **Step 4: Run the tests to see them pass**

Run: `npx vitest run`
Expected: all unit tests PASS (`no-placeholders` included).

- [ ] **Step 5: Commit**

```bash
git add src/lib/people.ts src/lib/v2.ts src/scripts/v2-router.ts tests/unit/people.test.ts tests/unit/v2.test.ts
git commit -m "feat: the people cast and a People section key"
```

### Task 2: The People window and the header link

**Files:**
- Create: `src/components/v2/PeopleConsole.astro`, `src/pages/people.astro`
- Modify: `src/components/Header.astro:8-13` (links), `tests/e2e/routes.ts`, `tests/e2e/v2.spec.ts`

**Interfaces:**
- Consumes: `OFFICES`, `PEOPLE`, `ENQUIRIES`, `inOffice`, `telHref` from Task 1.
- Produces: the console's classes the tests use: `.people` (root), `.people-card` (one per board person), `.people-row` (one per directory person).

- [ ] **Step 1: Write the failing e2e tests** in `tests/e2e/v2.spec.ts`

- The index test's count becomes 6 (rename it "index column lists the six sections and the staff clue").
- New test `the people window lists the board and the directory`: from `/corporate` click `.v2-index a[href="/people"]`; URL is `/people`; `.v2-window` contains `SYS / PEOPLE`; `.people-card` count 6; `.people-row` count 6; `getByText('Kenji Moriyama')` visible; the Moriyama card has no `a[href^="mailto:"]`; `a[aria-label="Email Mei-Ling Chao"]` has href `mailto:m.chao@suroguo.example`; every `.people a[href^="mailto:"]` href matches `/@suroguo\.example$/`; every `.people a[href^="tel:"]` href matches `/^tel:\+467017406(0[5-9]|[1-9]\d)$/`; `.people a[href^="/portal"]` count 0; no page errors.
- New test `the header links to People`: on `/people`, `.site-header a[href="/people"]` has `aria-current="page"`.
- New test `a short window scrolls the people pane, not the page`: viewport 1280×640, `/people`, `document.documentElement.scrollHeight <= innerHeight`.
- Add `'/people'` to `ROUTES` in `tests/e2e/routes.ts`.

- [ ] **Step 2: Run them to see them fail**

Run: `npx playwright test tests/e2e/v2.spec.ts -g "people|six sections|header links"`
Expected: FAIL (`/people` is a 404; no index row).

- [ ] **Step 3: Build the window**

`src/pages/people.astro`: as `credits.astro`, with `V2Base title="People" description="The board, the executive team and how to reach Suroguo."`, `Window crumbs={['PEOPLE']} status="/people" fill`, `<PeopleConsole />`.

`src/components/v2/PeopleConsole.astro` on `.cn` from `v2-console.css`, two panes (no viewer, readout or strip): at desktop size override the grid to `grid-template-columns: minmax(16rem, 1fr) minmax(0, 3.1fr); grid-template-rows: minmax(0, 1fr); grid-template-areas: 'left main'`.
- Left pane (`cn-pane cn-left`): a visually hidden `h1` "People"; `cn-label` "Offices" with the count; `cn-list`-style rows of office label and head count (not links); under them an "Enquiries" `cn-label` and the four `ENQUIRIES` as label (muted) over link.
- Main pane (scrolls inside, hairline scrollbar like `.cn-left`): `cn-label` "Board & executive" with `06`; six `.people-card`s in a 6-column grid (3 below desktop size, 2 at phone width): portrait box 4:5 with the dotted bust, name in `--font-head`, title muted, "Born 1959, chair since 2019" / "Born 1968" in the hairline-strong mono line, and when `email` is set a `cn-cta` "Email" with `aria-label="Email <name>"`.
- Under the cards the directory: a header row (Name, Title, Based, Email, Phone), then per non-board office a group label and one `.people-row` per person (number continuing 07 to 12, name in `--font-head`, title, based, `mailto:` email, `tel:` phone). Below desktop size a row folds to stacked lines.
- The dotted bust: one inline `<svg>` of `<defs>` in the console (a 4px dot `pattern`, a radial light `mask`, the head-and-shoulders `g` from the approved mockup `.superpowers/brainstorm/101287-1798239716/content/people-names-v2.html`), each card `<use>`s it with `aria-hidden="true"`. When `portrait` is set, an `<img>` of it instead, alt "Portrait of <name>".

`Header.astro`: append `{ href: '/people', label: 'People' }` after Careers.

- [ ] **Step 4: Run the tests to see them pass**

Run: `npx playwright test tests/e2e/v2.spec.ts tests/e2e/site.spec.ts`
Expected: PASS, including "desktop does not scroll" and both "small screens" runs with `/people` in `ROUTES`.

- [ ] **Step 5: Commit**

```bash
git add src/components/v2/PeopleConsole.astro src/pages/people.astro src/components/Header.astro tests/e2e/routes.ts tests/e2e/v2.spec.ts
git commit -m "feat: People window with the board, the directory and enquiries"
```

### Task 3: Whole-site check

- [ ] **Step 1:** `npx astro check` → 0 errors.
- [ ] **Step 2:** `npx vitest run` and `npx playwright test` → all pass (export `LD_LIBRARY_PATH=~/.cache/ms-playwright/local-libs/root/usr/lib/x86_64-linux-gnu` first).
- [ ] **Step 3:** Screenshots of `/people` at 1440×900, 1280×640 and 390×844, and `/corporate` at 375 wide (header): long titles wrap inside their cells, cards align, nothing clipped. Fix and recommit if not.
