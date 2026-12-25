# Lore: a death at the wakening (short design)

## Intent

The pioneer crew slept through the nine-month transit to Ryugu. One crew member died during the wakening, and nobody
knows why. There was no time to find out: the file was closed so the station could be anchored. It is a loose thread,
true but tied to nothing else in the archive yet, written so that later lore can show it mattered.

## Goals

- One new archive document, attached to Ryugu's `arrival` event ("Station Kanna established, eleven days ahead of
  schedule"), so the portal shows the published line beside it.
- The death is unexplained and stays unexplained. Nothing supernatural, no answer hidden in the text.
- The closure reads as haste, not cover-up: "no further investigation", because the bay was needed.
- Two or three concrete, unexplained details a future document can pick up.

## Non-goals and anti-goals

- No new password, clue, clearance level or puzzle step. No other document mentions it.
- The front does not change: Ryugu stays at 112 volunteers and crew 112 (a deliberate mismatch, like the 8% water).
- Not a solvable mystery, not horror; the existing dry company voice.

## Approaches

- **A. One new archive file on its own (picked).** A loose thread by construction; later lore can attach to it freely.
- **B. A paragraph in an existing document** (Ferreira's report, Varga's welcome). Cheaper, but ties it to the burn.
- **C. New file plus a hint elsewhere.** Starts a trail before its meaning is decided.

## Design

New file `src/content/archive/revival-log.md`, clearance **OFFICER** (builder's call: the crew know someone died, only
officers see the file), mission `ryugu`, event `arrival`, type `medical log`. Author is a new character, Dr. Elif Brandt,
Medical Officer, Kanna. Date 2025-11-12, six days before anchoring.

Draft text:

```md
---
title: "Revival log, cohort C"
date: "2025-11-12"
author: { name: Dr. Elif Brandt, role: Medical Officer, Kanna }
clearance: OFFICER
mission: ryugu
event: arrival
type: medical log
summary: Revival of pods 61 to 90.
---

Revival of cohort C (pods 61 to 90) brought forward nine hours on instruction from Operations, to meet the new anchoring window.

29 of 30 revived within normal limits.

**Pod 71, crew member ███ ███ (C-071).**

- 04:02 Warming begun. Core temperature, heart rhythm and blood oxygen normal throughout.
- 04:51 Revival complete. Subject responsive. Asked for the date and was told. Said that could not be right.
- 05:14 Found unresponsive in the recovery bay. Resuscitation unsuccessful.
- 05:37 Pronounced dead.

Cause of death:

Pod 71 telemetry reviewed: no fault. The pod log shows one unscheduled lid release on transit day 212, closed again after four seconds. Logged as sensor error.

Personal effects bagged and stowed, hold B, tag 071-PE.

**Status.** Closed by order of ███. No further investigation. Recovery bay to be cleared for the anchoring crew by 08:00. Not to be discussed with cohort D before their revival.

I have kept the bloods, in case anyone asks later. E. B.
```

Hooks left open for later: what the date "could not be right" meant, the lid release on day 212, hold B tag 071-PE,
the kept blood samples, the redacted name and who closed the file.

## Verification

`astro check` (the archive validator checks the `arrival` event exists), unit tests, e2e. If any test counts archive
documents per clearance, update its count. Check the page renders in the portal at OFFICER and is locked below it.

## Left to the builder

Nothing beyond the draft above; wording changes go back to the owner before committing.
