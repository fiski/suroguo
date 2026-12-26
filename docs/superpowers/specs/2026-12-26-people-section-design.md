# People section (short design)

## Intent

A visitor should come away thinking Suroguo is a serious company with real people behind it. Today nothing on the
corporate side names a person or says how to reach the company. Reference: a large firm's people finder (JLL):
portraits, name, title, Email / Phone, grouped by office.

## Goals

- A **People** window at `/people`: the board and executive team with portraits, everyone else in a directory, and
  general enquiries where anyone looking for "contact" finds them on arrival.
- The cast below, with the Chair **named and pictured** (owner's decision). The staff archive keeps the Chair's name
  blacked out in every email; a careful visitor now has a face to put on them.
- Ages show before there are faces: board and executive cards carry a year of birth, as annual reports do.

## Non-goals

- No per-person pages, no search, no office filter (twelve people fit in one view), no bios.
- No generated portraits yet: this ships with dotted silhouettes. Portraits are the follow-up below.

## Anti-goals

- No photos of real people (stock or otherwise): it would present real people as executives of a company that does
  not exist.
- No email or phone number that reaches a real person.
- The front stays sincere: no link into the archive, no hint of a puzzle.
- At desktop size the window fits and does not scroll (consoles, not pages). No eyebrow labels over headings, no
  middle-dot separators.

## Constraints

- The router drops page scripts when it swaps windows: the window works with no script.
- Phone numbers come from the Swedish range reserved for fiction, 070-174 06 05 to 070-174 06 99 (+46 70 174 06 xx).
- Emails use `suroguo.example` until a real domain is chosen.
- `tests/unit/no-placeholders.test.ts` forbids `PLACEHOLDER` and `placeholder: true` in `src/`: the stand-in
  portrait is just "no portrait yet" in the data (`portrait` unset), drawn as a dotted bust.

## Approaches

1. **New section, one window, everything visible (picked).** Index row 06 People, a header link after Careers, one
   `/people` window. Most findable, matches how company sites put People next to Careers, least code.
2. **New section, one URL per office** (`/people/board`, `/people/kanna`), like Missions targets. Real filtering and
   shareable links, would scale to 50 people; more pages and router wiring for no gain at twelve.
3. **Inside About** as a second view. No new section, but About is already full and contact would be buried.

## Design

**Data.** `src/lib/people.ts`: offices in order, and per person `id`, `name`, `title`, `office`, `based`, `email`,
optional `phone`, `born` (board and executive only) and `portrait` (unset for now). Plus the enquiries list.

**Window.** `src/pages/people.astro` opens the desktop with a `Window` (crumbs `PEOPLE`, status `/people`, fill)
holding `src/components/v2/PeopleConsole.astro` on the shared console grid (`v2-console.css`):

- Left pane: offices with their counts; under them Enquiries (General `contact@`, Press `press@`, Recruitment
  `crew@`, Switchboard `+46 70 174 06 05`).
- Main pane: the six board and executive cards in a row (portrait, name, title, year of birth, email), then the
  directory table grouped by office: name, title, based, email, phone.
- Emails are `mailto:` links, phones `tel:` links. A portrait with no image is the dotted head-and-shoulders from
  the approved mockup, in the asteroids' dot field.
- Below desktop size the panes stack and the page scrolls like the other windows; table rows fold to stacked lines.

**Navigation.** `SectionKey` gains `people`; `INDEX` gains `{ people, 06, People, /people }`; the header links gain
People after Careers; the router's tile map opens the People window from the recruitment tile, as About does.

**Head office** is Stockholm (builder's call, so the +46 fiction numbers make sense).

**Cast**

| # | Name | Title | Office | Based | Born |
| --- | --- | --- | --- | --- | --- |
| 01 | Kenji Moriyama | Chair of the Board (since 2019) | Board & executive | Stockholm | 1959 |
| 02 | Dr. Mei-Ling Chao | Chief Executive Officer | Board & executive | Stockholm | 1968 |
| 03 | Henrik Sjöberg | Chief Operating Officer | Board & executive | Stockholm | 1963 |
| 04 | Ji-hoon Park | Chief Financial Officer | Board & executive | Stockholm | 1971 |
| 05 | Ilse Varga | Station Commander, Kanna | Board & executive | Kanna | 1979 |
| 06 | Catherine Dunmore | Corporate Secretary | Board & executive | Stockholm | 1967 |
| 07 | Amaru Quispe | Lead Geologist, Bennu survey | Missions | Kanna | |
| 08 | Sora Nakagawa | Mission Director, Ryugu | Missions | Stockholm | |
| 09 | Elif Brandt | Medical Officer | Kanna station | Kanna | |
| 10 | Tomas Ferreira | Safety Officer | Kanna station | Kanna | |
| 11 | Hanne Okafor | Director of Crew Welfare | Crew welfare | Stockholm | |
| 12 | Sofia Lindqvist | Head of Communications | Press & investors | Stockholm | |

Varga, Quispe, Brandt, Ferreira and Okafor are the archive's cast; their titles match it.

## Verification

`/people` joins `tests/e2e/routes.ts`; unit test for the index row and `sectionOf('/people')`; e2e: the window
opens from the index and the header, shows six cards and twelve people, every email is a `mailto:` and no phone
falls outside the fiction range; the window body does not scroll at 1440×900. Existing unit, e2e and `astro check`
stay green.

## Left to the builder

Pane proportions, card and table type sizes (on the site's ramp, nothing under 11px), how rows fold on small screens.

## Follow-up (separate tasks)

- Generated portraits of six people who do not exist (five aged 50+, ages matching the birth years), stippled by a
  script into the site's dot look, set as `portrait`.
- A real email domain.

## Amendment 2026-12-26: no contact details

The owner removed every email, phone number and the Enquiries block. Each person shows a **staff ID** instead, in
the house numbering `SMC-<year joined>-<hire number>` (like the crew file `SMC-2030-0000` and the archive's document
numbers), numbered in the order people joined, with no join year after a document the person wrote in the archive.
Cards: portrait, name, title, year of birth, staff ID. Directory: number, name, title, based, staff ID. The left
pane lists the offices only. The real email domain follow-up is dropped.

## Amendment 2026-12-26: country only, a new name

`Based` gives a country, never a town: head office staff are in **Sweden**, Station Kanna's crew on **Ryugu** (the
station is anchored to it, so there is no country to give). Head of Communications is **Clara Whitfield** (was Sofia
Lindqvist).

