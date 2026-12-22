# v2 desktop: linked tiles, power-on, pane overflow cue

Short design. The user asked for improvement and animation ideas on the v2 desktop, then asked for a plan of the
recommended picks so they could clear the session. The calls below are Claude's (the user did not pick between
alternatives), so they are open to correction when the plan is reviewed.

## Intent

The desktop should read as one live system, not nine separate boxes, and it should make a first impression
instead of just appearing. Separately, console panes that scroll give no sign that there is more below:
the Missions brief at 1440×900 stops mid-word ("refuel every… that foll").

## Goals

1. **Overflow cue.** A console side pane (`.cn-left`, `.cn-right` in `src/styles/v2-console.css`) whose content
   runs past its box shows a short fade at its bottom edge. The fade goes once the pane is scrolled to the end.
   Panes that fit show nothing. Measured at 1440×900: Missions, Ryugu, About and Careers left panes overflow (by 86
   to 272 px), and so does the Careers right pane.
2. **Linked tiles.** Pointing at (or focusing) one part of the desktop lights the parts that belong to it:
   - an index row (About, Missions…) lights the tiles that open that window, and the reverse;
   - a row in the Missions tile lights the tile about that rock: the asteroid tile for the rock it shows
     (Ryugu today, `rock` in Desktop.astro), the Operations tile ("/ Bennu") for Bennu;
   - a row in the Operations tile lights its segment of the telemetry strip (five segments, one per stage).
   "Lit" is a static state: tiles take their hover look (`--bg-raised`, label in `--fg`); rows and index entries
   turn `--scan`; a telemetry segment's bars fill `--fg`. No new motion, so reduced motion keeps it.
3. **Power-on.** The first time per browser session that `/v2` (no window open) loads at desktop size, the
   desktop powers on in about 1.2 s: a single bright scan line sweeps down the desktop, and the panels' contents
   flicker on one after another (index first, careers last) while the hairline grid is already in place. Arriving
   from the front page's "v2 Desktop preview" link always plays it, even later in the session.

## Non-goals

- No WebGL changes (the orbit disk and asteroid get no "mark" API). Lighting is DOM-only.
- No power-on for window pages (`/v2/missions` etc.), router swaps, phones, or reduced motion / motion-off.
- Not the other ideas from the list (viewer re-lock scan, live Verse / Careers / Operations tiles, keyboard
  keys 1–5, remembered crew ID). They are follow-ups.

## Anti-goals

- Never block a click: tiles stay clickable during the power-on.
- No main-thread animation: opacity and transform only, as everywhere else in v2 (see the GPU-cost notes in
  `v2-frame.ts`, `v2-press.ts`). No mask-image over moving parts.
- The desktop never scrolls (the existing `desktop does not scroll` e2e).
- No "·" anywhere in copy or code comments.

## Approaches considered

- **Overflow cue:** (a) a CSS scroll-driven animation on a sticky `::after` fade (`animation-timeline: scroll(self)`),
  shown only while the pane can still scroll; (b) a script with ResizeObserver and scroll listeners setting
  `data-more`; (c) a mask-image on the pane. Picked (a): no script, and an inactive timeline (a pane that fits)
  leaves the base state (hidden). (c) keeps a masked layer redrawing.
- **Linked tiles:** (a) `data-link` tokens on every participating element, one delegated listener lights every
  other element that shares a token; (b) a hard-coded map from tile to tiles in the script. Picked (a): the markup
  states the relationships next to the data that makes them (missions collection, STAGES, INDEX).
- **Power-on:** (a) an inline head script adds `html.v2-boot` before the first paint, CSS does the rest;
  (b) animejs timeline after load. Picked (a): it is how the door handoff already works (`html.from-door` in
  `Base.astro`), and nothing flashes in before the script runs.

## Left to the builder

Exact flicker keyframes, stagger step, and fade height, within the limits above.
