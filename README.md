# Suroguo

The public website of Suroguo Deep Resource Corporation, plus the staff archive hidden behind it.

- **Front:** `/`, `/missions`, `/vision`, `/careers`, `/apply`, `/credits`
- **Staff portal:** `/portal` (login) → `/portal/archive` (the lore)

Design and decisions: `docs/superpowers/specs/2026-12-17-suroguo-site-design.md`.

## Run it

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # static site in dist/
npm test           # unit tests
npm run test:e2e   # browser tests (run `npm run build` first)
```

The first time you run browser tests: `npx playwright install chromium`. On Linux, if it complains about missing libraries, also run `sudo npx playwright install-deps chromium`.

## Write lore

Every archive document is one Markdown file in `src/content/archive/`. The file name becomes its URL (`ryugu-burn-incident.md` → `/portal/archive/ryugu-burn-incident`).

```markdown
---
title: "Incident report: EVA loss during correction burn"
date: "2021-11-30"                 # in-world date, YYYY-MM-DD
author: { name: Lt. Tomas Ferreira, role: Safety Officer, Kanna }
clearance: CREW                    # CREW, OFFICER or BOARD
mission: ryugu                     # optional: a file name in src/content/missions/
event: deviation                   # optional: an event id from that mission's timeline
type: incident report              # free text, e.g. memo, incident report, mission log, transcript, email
summary: Two crew members lost during the orbital correction.   # optional
---

The text of the document. Use ███ for redactions — never write the real
words, since anything in the file can be found in the page source.
```

- **Clearance** decides who can read it. CREW is the shallowest, BOARD the deepest.
- **`event`** links the document to the public version of the same moment. The document page then shows "Public record: …" linking to the mission page. The build fails if the mission or event doesn't exist, so typos are caught.
- Documents marked `placeholder: true` were written as starters. Rewrite or delete them freely.

### Missions and their public timeline

Missions live in `src/content/missions/`. Each has a `timeline` of public events (`id`, `date`, `title`, `text`): this is what the company *says* happened. Archive documents point at these ids to tell what *really* happened.

## Passwords and clues

There are three levels, each with its own phrase. The current phrases are placeholders:

| Level | Phrase | Where the clue to it is |
|---|---|---|
| CREW | `BENNU-101955` | Footer "Staff" link → `/portal`; Careers page phrase rule; Bennu mission image |
| OFFICER | `DEVIATION` | P.S. in `crew-welcome.md` |
| BOARD | `AT ANY COST` | Records note in `deviation-briefing.md` |

Find every clue with:

```bash
grep -rn "data-clue" src
```

To change a phrase, put its hash in `src/config/passwords.ts`. Phrases are compared in UPPERCASE with extra spaces removed. Make a hash with:

```bash
node -e "console.log(require('crypto').createHash('sha256').update(process.argv[1]).digest('hex'))" "YOUR PHRASE"
```

Then update the matching clue and the phrases in `tests/e2e/portal-helpers.ts`.

The passwords are a story device, not security: everything is in the static site and can be found by reading the source.

## Publish

1. Push the repository to GitHub.
2. In Vercel, import the repository. It detects Astro; no settings needed.
3. Every push to the main branch rebuilds the site. You can add lore from the GitHub web editor too.

## Image credits

Credits are listed on `/credits`. The extraction-head image (`public/images/drill.png`) came from the old Figma file and has no known source: replace it or add its credit before publishing.
