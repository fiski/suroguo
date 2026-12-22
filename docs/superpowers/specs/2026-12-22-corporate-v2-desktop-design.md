# Corporate site v2: the desktop (design)

Date: 2026-12-22. Status: awaiting approval.

## Intent

A second version of the corporate site, built next to v1, that behaves like a classic GUI program instead of a scrolling website. On desktop the page never scrolls: under the top nav sits a fixed screen made of a left index column and a field of live tiles. Clicking a tile makes it react with a short animation, and then a window takes over the tile field. The window can scroll inside itself if its content is long. Esc or an X closes it.

Why (the user's words, condensed): partly the feel, with the site as a piece of in-world company software ("more classic GUI than website", terminal-like, older websites), and partly navigation, with sections reachable from one screen instead of a long scroll. v1 stays exactly as it is; v2 exists so the two can be toggled and compared.

Visual reference: the poster at https://se.pinterest.com/pin/806988827631516831/ (a hairline-framed grid of small image cells, rows of short text, a waveform strip), plus the existing design language (see memory "Design inspo": Anduril cinematic, Department of Time dot-matrix, the inspo/ HUD frames).

## Goals

- `/v2` is a fixed desktop screen at desktop widths. The document never scrolls; only a window's content area may.
- Layout B, as chosen from the mockup (`.superpowers/brainstorm/14932-1797943586/content/v2-layout.html`):
  - **Left column, full height:** a `SYSTEM / INDEX` tile holding a numbered list of sections (01 About, 02 Missions, 03 Operations, 04 Careers, 05 Voyage 2030), with a careers tile below it.
  - **Right: the tile field**, a hairline grid of live tiles: the asteroid (the one 3D piece), the verse (HERO_LINES), the countdown, missions, the orbit chart, operations and a telemetry waveform strip.
- **Live tiles.** Each tile is a small preview of its window. Exactly one tile runs WebGL (the asteroid). Everything else is SVG, CSS or text, and cheap to run.
- **Click reaction.** The clicked tile plays a short flash and a cyan scan sweep (as in the mockup), gets an active outline, and then the window opens over the tile field with a wipe from the right (smooth since 2026-12-22: the stepped one read as lag). The design should let any tile later get its own reaction (the "jellyfish" idea) without rework.
- **Window chrome:**
  - a title bar with a path (`SYS / MISSIONS / RYUGU`) and an X button
  - a status line with the window's address and `ESC CLOSE`
  - a content area that scrolls inside the window
- **One window at a time.** Opening another section swaps the window's contents; it never stacks a second window. While a window is open, its index row is highlighted.
- **Every window is a real URL:** `/v2/about`, `/v2/missions`, `/v2/missions/<id>`, `/v2/operations`, `/v2/careers`, `/v2/voyage`. Refreshing, sharing, back and forward all work. Closing a window goes to `/v2`.
- **Missions nest.** The Missions window lists the missions; opening one goes a level deeper inside the same window, with a back step. When the live 3D Ryugu shows in a window, the grid's asteroid tile pauses, so only one WebGL view runs at a time.
- **Same content as v1.** v2 changes the presentation, not the copy. Windows reuse v1's content collections, lib data (`STAGES`, `ROLES`, `STANZA`, `HERO_LINES`, countdown) and components, laid out for the window's width.
- **v2 stays hidden while it is built** (the user). Pages under `/v2` carry `noindex`, nothing in v1 links to them, and the v1 header toggle is off behind a single flag (one constant) until the user turns it on. v1 deploys are never blocked by v2 work. v2's own header always shows the toggle back to v1.
- **A v1 / v2 toggle** in both versions' headers (v1's only once the flag is on). It maps the current page to its counterpart (for example `/missions/ryugu` and `/v2/missions/ryugu`) and falls back to the other version's home.
- **Sign up leaves the system** for the existing `/apply` and Recital flow, unchanged.

## Non-goals

- Phone and tablet layouts. Below the desktop breakpoint, v2 may simply let the page scroll, with windows full width. A designed mobile version comes later.
- Rewriting copy.
- Changes to v1 beyond the header toggle (and any shared-component change needed to make a component work inside a scrolling container, which must leave v1 visually identical).
- The front page (`/`) and the staff portal. The front page's Corporate door keeps going to `/corporate`.
- Draggable, resizable or multiple windows.

## Anti-goals (a failure even if it works)

- The document scrolls on desktop, or a window's content pushes the layout around.
- More than one WebGL context running at once, or a grid that costs noticeably more GPU than v1's home page (measure it the way the CRT was measured: memory "Headless render cost").
- Broken links: a v2 URL that 404s on refresh, or a back button that doesn't close or step back a window.
- Lost lore. Every `data-clue` marker reachable in v1 must stay reachable in v2: the careers `crew-phrase` paragraph, the Bennu image's `crew-target` (the first mission, which has no 3D model, as on v1) and the footer's `Staff` link `portal-entry`. v2 has no footer, so the Staff link needs a home, such as the status line or the bottom of the index column.
- Slop tells: "01 / LABEL ———" section rules (the numbered index style is fine here because it is a menu, memory "No section eyebrow rules"), the middle dot "·" anywhere, and hedging in any vision copy.

## Constraints found in the code

- **Static Astro build** (`output: 'static'`) deployed to Cloudflare Workers, so every v2 URL must be prerendered as a page.
- **No client router yet.** Every page script (`src/scripts/*.ts`) assumes a full page load and runs once. Under Astro's `<ClientRouter />`, module scripts run only on the first load. Window content scripts must initialise on `astro:page-load` and clean up on `astro:before-swap`, or be rewritten to do so.
- **Window scroll is assumed.** `motion.ts` (anime.js `onScroll`, reveal and draw-in), `operations-page.ts` (maps window scroll to the Bennu scene), `hero-asteroid.ts` (scroll progress) and others listen to `window` scroll. Inside a window the scrolling element is the window's content area, so these need a scroll container they can be pointed at. v1 must keep passing `window` and behave exactly as before.
- **Base layout** (`src/layouts/Base.astro`) renders the Starfield, Header, Footer and the motion script, and handles the front-page door hand-off. v2 needs its own layout (for example `V2Base.astro`) that shares the head (fonts, `js` and `reduced` classes) but not the footer, and includes the ClientRouter.
- **Three.js scripts** (`hero-asteroid.ts`, `mission-asteroid.ts`, `operations-scene.ts`) each own a context and already handle context loss and visibility. The grid asteroid has to persist across swaps (`transition:persist`) and pause while a window shows its own 3D.
- **Reduced motion** is already a root class (`html.reduced`). The click reaction, the wipe and the tile animations must respect it: windows simply appear.

## Approaches

1. **Real pages plus the Astro ClientRouter (chosen).** Each v2 URL is its own prerendered page that renders the whole desktop with the right window open. `transition:persist` keeps the index column, the tile field and the 3D asteroid alive across navigations, so only the window swaps. Links, back, refresh and no-JS all work for free, and content comes through the same pipeline as v1. Trade-off: the window's open and close animation runs through the View Transitions mechanism, which gives a little less control over the stepped wipe and the tile flash than hand-rolled code. Both are doable with `transition:name` / `transition:animate` and custom keyframes.
2. **One page with a custom window manager.** `/v2` embeds every window's content, and a script opens and closes windows and calls `pushState`. Snappiest, with full animation control, but a heavier first load. Deep URLs would still need prerendered pages for refresh and sharing, so it ends up building half of approach 1 anyway.
3. **Iframes of v1 pages inside windows.** Dropped: they bring v1's header, footer and document scroll along.

Chosen: 1, by the user, on the recommendation that it gives the same result as 2 with less custom code and links that can't break.

## Decided

- Layout B (the user).
- Live tiles, one 3D piece (the user).
- v2 next to v1, togglable (the user).
- Same content as v1, presentation only (proposed, accepted).
- One window at a time; the index column is the main menu (proposed, accepted).
- Missions nest inside the window; the grid asteroid pauses while a window shows 3D (proposed, accepted).
- Click reaction: flash plus cyan scan for every tile for now; per-tile reactions later (proposed, accepted).
- Sign up leaves the system for the existing Recital (proposed, accepted).
- Approach 1 (the user).
- v2 hidden until the user switches the toggle on (the user).
- Home-page-only content (the user deferred to Claude's picks): `/corporate`'s closing "Mankind was not made to stay home." plus its Join button becomes the last block of the Careers window; the survey grid (`SurveyGrid`) becomes a section of the Missions window.
- The Operations window keeps the live 3D Bennu with the five stages scrolling past it (Claude's pick, accepted). It is the second WebGL view that pauses the grid asteroid while visible; its scroll mapping listens to the window's content area.

## Settled after the builder check (Claude's calls)

- **Tile to window mapping** (from the mockup): asteroid and missions tiles open Missions; verse opens About; countdown and orbit open Voyage; operations and telemetry open Operations; careers opens Careers.
- **Voyage window** holds the countdown and the orbit chart at full size (v1 has no voyage timeline).
- **Credits** stay reachable: the Staff link and a Credits link sit at the foot of the index column (a `/v2/credits` window is not needed; the link goes to v1's `/credits`).
- **The toggle on pages without a v2 counterpart** (`/apply`, `/recital`, `/credits`) goes to `/v2`.
- **GPU baseline:** measure the v2 grid against `/corporate`, not `/` (which is now the divider page).
- **Don't touch** the uncommitted change in `src/pages/index.astro`.

## Left to the builder

- Exact grid proportions and tile contents beyond the list above. Start from the mockup and refine against the poster reference.
- Which v1 components need a scroll-container option and which can be used as they are, and how each window's content is laid out at window width (a two-column window body like the mockup is a good default).
- Where the Staff link lives (status line or index column foot).
- The desktop breakpoint, and what v2 does below it (simple fallback only).
- Text size floor: functional text at least 11px.
- Tests: an e2e test that walks the v2 routes (open a window, Esc closes it, refresh on a deep URL, back steps out, the toggle maps v1 to v2 and back) and checks that the document doesn't scroll at a 1440×900 viewport. Remember the Playwright local-libs setup (memory "Playwright local libs").

## Before switching V2_PUBLIC on (from the final review)

- Toggle: drop `aria-label="Switch to v1"` and use sr-only text so screen readers hear which version is current.
- Pause the covered tiles while a window is open (telemetry bars, verse typewriter), then measure GPU cost of `/v2/operations` against `/operations`.
- Size section headings to the window (container queries) instead of the viewport; ease the cramped stage-rail labels at 1024 wide.
- Small test hardening: frame-budget test relative to a rAF count; a pagehide-cancel test; clicking the current tile should cancel another pending tile.

## Update 2026-12-22: the desktop stays alive

Page loads per window restarted the whole desktop on every open and close (asteroid back to its still, verse
retyped, orbit reset) and redrew the window from nothing, which read as lag. Now, with JS, `src/scripts/v2-router.ts`
fetches the window's page, swaps in its window, header, index and title inside a same-document view transition and
pushes the URL; back and forward swap the same way. Window scripts are mount functions with a stop
(`src/scripts/v2-mounts.ts`): light ones go in with the window, WebGL ones start after the wipe. Windows arrive
drawn: nothing inside a `.v2-window` draws in, types or reveals. The grid asteroid holds while a window covers it.
Pages stay real pages, so no-JS, refresh and deep links are unchanged.
