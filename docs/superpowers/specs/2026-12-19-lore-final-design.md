# Lore: from placeholder to final (short design)

## Intent

The archive, mission lore, clues and passwords were written by the builder as placeholders. The owner keeps that story,
cast and the three passwords for now. This change makes them final: the clues read as ordinary company writing instead of
puzzle instructions, contradictions between the archive and the front become deliberate, and the placeholder markers go.

## Goals

- Each clue reads like something the company would really publish or write internally. An attentive visitor still
  solves it by combining two pages; a casual visitor doesn't notice a puzzle.
- The Bennu water figure is consistent: the front's **8% by mass** is the published figure; the archive shows it is the
  upper error bar of a lower measurement.
- No `placeholder` flags, `PLACEHOLDER` comments or "placeholder" wording left in content, config, README or tests.

## Non-goals and anti-goals

- No new passwords, no new clearance levels, no change to the portal mechanics or hashing.
- Not harder puzzles (no acrostics, filenames, page-source tricks): the site must not look like an ARG.
- The front stays sincere, never links into the archive, never says the site is fiction.

## Approaches

- **A. Keep clues as written.** Easiest, but the careers line spells out the CREW password rule: a "Leaked" button.
- **B. Same trail, company voice (picked).** Same passwords and two-page steps; only the wording changes.
- **C. Hide clues in the page itself.** Harder, but drifts into game/ARG territory the spec rules out.

## Design

**Clues** (keep every `data-clue` attribute and element, so `walkthrough.spec.ts` keeps working):

| Clue | Where | Now | Final direction |
| --- | --- | --- | --- |
| `crew-phrase` | `careers.astro` | states the rule outright | Recruitment-voice line: day-one station access is issued under your first target's designation, written the way crews write it on their patch, target then number with a dash. The dash format must stay recoverable, because `normalizePassword` doesn't treat `-` and space alike. |
| `crew-target` | Bennu mission image | alt text names "101955 Bennu" and "first target" | unchanged |
| `officer-phrase` | `crew-welcome.md` P.S. | "name of our Ryugu mission, not the asteroid" | Varga's offhand P.S.: officers' phrase changed after Ryugu, it's what we call the mission now. The Ryugu page's "Deviation" label answers it. |
| `board-phrase` | `deviation-briefing.md` | quotes the Vision sentence | Records-office aside: Board phrase unchanged, "the end of our own charter". The Vision page's last words answer it. |
| `portal-entry` | footer Staff link | unchanged | only the `PLACEHOLDER` comment goes |

**Bennu water.** `bennu-survey-log.md` gets numbers: the selection model assumed about 9% water by mass; the sample
measures about 3% ± 5; Communications asks to quote 8, the upper error bar. Operations (`8% by mass`), the survey grid
(`water ice 8%`) and the Bennu mission page ("rich in water-bearing minerals") stay as they are, as the published story.

**Dates.** README line 12 says history ends just before 2027; two documents are dated Jan–Feb 2027. Change the README to
say history runs up to early 2027 (the in-world present). Documents keep their dates.

**Markers.** Remove `placeholder: true` from all 11 content files and the optional `placeholder` field from both
schemas in `content.config.ts` (nothing reads it). Remove `PLACEHOLDER` comments in `passwords.ts`, `Footer.astro`,
`careers.astro`, `crew-welcome.md`, `deviation-briefing.md`. Reword README lines 138 and 146 and the walkthrough comment.

## Verification

Unit tests, e2e (walkthrough especially), `astro check`. Before building, check whether the owner's `astro dev` is
running on :4321 and warn that it may need a clean restart.

## Decided follow-up (separate task)

Afterwards: push to a **public** GitHub repo and deploy on Cloudflare Pages. The owner accepted that a public repo
exposes the passwords (README, `tests/e2e/portal-helpers.ts`, plan) and the archive text.

## Left to the builder

Exact wording of the three clue lines and the survey-log numbers, within the directions above; shown to the owner
before committing.
