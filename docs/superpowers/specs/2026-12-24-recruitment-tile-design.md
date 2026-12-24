# The recruitment tile (v2 desktop)

## Intent

The largest tile on the v2 desktop (top right, `data-tile="verse"`) is labelled "Voyage 2030 / Verse", opens About,
and types the four hero lines one at a time, so a visitor catches a fragment and cannot tell what the box is. It
becomes the recruitment drive's pitch: at a glance you know there are forty-eight places on a crew leaving in
September 2030, that most are gone, and that you can still take one. It should make you want to.

## Goals / non-goals / anti-goals

- Goal: the whole offer readable in one look, and a sense that places are going.
- Goal: one click to the open roles (Careers).
- Non-goal: changing the About window, the Careers window, or the Recital gate on applying.
- Anti-goal: a second solid call-to-action bar competing with the Recital bar in the index column.
- Anti-goal: a "places taken" number that disagrees with the rest of the site.

## Approaches

- A, a static poster (all lines, one CTA): clearest and cheapest, but excitement rests on type alone.
- **B, a 48-seat board (picked):** headline plus a grid of 48 dots, most lit as taken, the open ones pulsing, a
  readout of places open. Uses the dot-matrix look from the design references and gives the drive urgency.
- C, tune up the typewriter: smallest, but keeps the one-fragment-at-a-time problem.

## Design

- **Tile:** `data-tile="recruit"`, label `Recruitment <i>Open</i>`, links to `/v2/careers` with
  `data-link="section:careers"` (hovering it lights the Careers index row and tile). Same grid area as now.
- **Left:** "Forty-eight places." large in the heading face, then "One asteroid. Leaving September 2030." smaller,
  then a hairline-outlined bar "Claim a place" with the arrow, filling on tile hover (outlined, so the Recital bar
  stays the one solid bar).
- **Right:** 48 dots in a 12 x 4 grid. Taken dots solid, open dots hollow rings with a slow opacity pulse; on tile
  hover the open dots turn scan blue. Readout under the grid: "05 places open".
- **Numbers (my call):** open places = number of open roles (`ROLES.length`, 5), so the board agrees with the
  careers tile. Crew 48 from one shared constant. Open dots sit at fixed, spread-out positions (deterministic).
- **Power-on:** during `html.v2-boot` the dots flicker on in a fixed scattered order inside the existing boot window,
  opacity only. Reduced motion: no flicker, no pulse.
- **Router:** `HOME.about` moves to `'recruit'`, so About opened from the index still grows out of the big box.
- **Removed:** `VerseTile.astro` (the typewriter stays for `/corporate`).
- **Tests:** the e2e check of the verse tile becomes a check of the recruit tile (headline, 48 dots, 5 open,
  links to Careers).

## Left to the builder

Exact type sizes, dot size and gap, pulse timing, and how the left/right split collapses on the stacked mobile
layout.
