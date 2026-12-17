# Suroguo — website design

Date: 2026-12-17
Status: awaiting owner approval

## Intent and why

Suroguo is a fictional asteroid-mining corporation. The website is its public face — a believable corporate recruitment site — and the vehicle for the owner's worldbuilding. A visitor should first meet an inspiring company and only gradually, by digging, find the gap between its ideals and what actually happens.

The corporation is **not cartoon-evil**. It sincerely believes it works for mankind; noble, glory-seeking idealists want to work there. Harm comes from that conviction: "for mankind" justifies lost crews and cut corners, while greed, corruption, conspiracy and a warped idea of philanthropy grow underneath. The lore is told through many small contradictions, not one twist villain.

The owner's earlier lore document is lost; lore will be written incrementally, so the site must make adding lore cheap.

## Goals

- A front site convincing enough to pass as a real company at first glance.
- A hidden staff portal, reached through clues on the front, holding an archive of internal documents (the lore).
- Adding a lore document = adding one Markdown file. No code changes.
- Front and archive cross-reference: a mission page and its "real" incident report point at the same event.

## Non-goals

- Real security. The portal password is a story device; anyone reading source can reach the archive. Accepted.
- Collecting real data. The Apply form sends nothing anywhere.
- A CMS, user accounts, comments, analytics (for now).
- Mobile-first redesign of the art direction — but pages must work at phone width.

## Anti-goals (failure even if it works)

- Ironic or winking front copy. The front must be sincerely inspiring.
- Looking like a game/ARG template, a wiki, or a generic "sci-fi UI" with glows and neon.
- Hiding the cracks so well nobody finds them, or so obviously it's a "Leaked" button.
- A cartoon-villain archive ("our evil plan").

## Constraints

- Starting point: Figma file "Suroguo" — https://www.figma.com/design/o9WmvYmQi424s5py6Tdbri/Suroguo (file key `o9WmvYmQi424s5py6Tdbri`, page `0:75`; frames: landing `0:76`, Mission & Vision `0:140` and `2001:2`). Accessible through the connected Figma MCP. Its direction is kept and cleaned up, not replaced. *(Claude's call)* Frame `2001:2` is the canonical Mission & Vision (wider heading, fuller text); `0:140` is an earlier pass.
- Reference moodboard: Pinterest board maximilian_/asteroid-mining — fictional corporate logos (Weyland, Borgia, Kelland), minimal Japanese logo marks, geometric art, real asteroid science imagery.
- Project folder is currently empty.

## Approaches considered

1. **Astro static site, lore as Markdown content collections — chosen.** Each archive document is a Markdown file with frontmatter. Free static hosting. Lore lives in the repo beside the site; Claude can help write it. Trade-off: owner edits text files, not a web editor.
2. Astro + Sanity CMS. Nicer browser editor; more setup, external account dependency, lore separated from code. Rejected for now; Markdown can migrate to Sanity later without redesign.
3. Plain HTML. Simplest start, but each document is hand-copied HTML and filters/links rot past ~20 documents. Rejected.

## Decided

### Visual direction (from the Figma file)

- Near-black background (~#111), off-white text, grayscale asteroid photography (ʻOumuamua hero, Bennu, Ryugu).
- Monospace body text (Mission & Vision frame); a cleaner sans/display for headings.
- Small olive/khaki accent (nav links, thin vertical rule beside text blocks).
- Stacked-hexagon logo mark (top left).
- The stacked outline-frame "scan" treatment on asteroid images (white outline version, cyan-filled version) is a signature motif.
- Fix: faint Apply buttons, inconsistent type scale, half-empty Mission page.

### Front (public)

- **Home** — "Voyage" campaign hero (current year in-world TBD by builder default, see below), "Recruiting starts now", Apply call to action, featured mission targets.
- **Missions** — index plus one page per target. Start with 101955 Bennu ("Mission target") and 162173 Ryugu ("Deviation", est. value US$83 billion; nickel, iron, cobalt, water, nitrogen, hydrogen, ammonia). Target data, value, crew size, status.
- **Mission & Vision** — sincere manifesto copy (existing text is the seed: "make sure we, the humans, continue to strive for self-actualization… serve the needs of mankind, at any cost").
- **Careers** — open roles and "who we're looking for", aimed at idealists.
- **Apply** — form; on submit shows an in-world "application under review" screen with no network request. May carry a clue.

### Hidden layer

- **Clues**: 2–3 on the front (e.g. an odd footer link, an image filename/alt text, a line in a job ad), all leading to the CREW password. Builder writes placeholder clues; owner replaces them.
- **Staff portal**: a login page that checks a found password client-side and remembers the highest level reached (localStorage). Without it, archive pages show the login.
- **Clearance levels gate access (owner's decision).** Three levels, deepest last: CREW → OFFICER → BOARD. Each level has its own password. The front's clues lead only to the CREW password; clues for OFFICER are placed inside CREW documents, and clues for BOARD inside OFFICER documents. A visitor sees documents at or below their level; documents above it appear in the list as locked entries (title redacted, clearance shown) so visitors know there is more. The worst material sits at BOARD. Content and passwords are still shipped in the static build, so this is a story device, not security.
- **Archive**: list of documents filterable by mission, year and clearance level. Each document page shows header metadata and body. Redaction (`███`) supported inline in Markdown.

### Fiction disclosure (owner's decision)

The site never states that Suroguo is fictional: no disclaimer, banner or "work of fiction" line anywhere. Image credits are still required by the image licences (ESO's images are CC BY), so the Credits page stays, written as a plain image-credit list in the company's voice, with no mention of fiction. *(Claude's call, to limit harm to real job seekers without breaking the fiction)*: the Apply form sends nothing, asks for no sensitive data (no ID numbers, addresses, documents or payment details), and the confirmation screen promises no real follow-up.

### Lore content model

One Markdown file per document in a content collection, frontmatter:

- `title`
- `date` (in-world)
- `author` (name and role)
- `clearance` (level label)
- `mission` (optional link to a mission)
- `type` (memo, incident report, mission log, transcript…)
- `summary` (optional, for the list)

Missions are also a content collection so front pages and archive documents reference the same mission ids.

*(Claude's calls)*
- **Shared events:** a mission's frontmatter holds a `timeline` list of events, each with an `id`, date and public wording (e.g. Ryugu "Deviation"). An archive document may set `event: <id>` to tell the internal version of that event. Mission id alone is not enough, because one mission will have several events.
- **Link direction:** the archive links back to the front (the document page shows "Public record: …" with a link to the mission/event). The front never links into the archive, even when unlocked — that would turn into the "Leaked button" the anti-goals rule out. The front's only paths in are the clues.
- **Redaction:** authors type literal `███` blocks in Markdown. Redacted real text is never written into the files, so view source can't leak it. Choosing what to redact is a writing decision, not a code feature.
- **Images:** a Credits page (linked quietly from the footer) credits ESO (ʻOumuamua artist's impression), NASA/Goddard/University of Arizona (Bennu) and JAXA (Ryugu) and any other sources used.

### Publishing *(Claude's call)*

The project lives in a GitHub repository connected to a static host (Vercel by default) that rebuilds on every push. The owner adds lore locally (with or without Claude) and pushes; the GitHub web editor also works as a no-terminal path. The README explains how to add a document.

### Tooling

- Astro, static output. Markdown content collections.
- Hosting: static host (Vercel, Netlify or GitHub Pages) — final pick left to builder; nothing host-specific in the code.

## Left to the builder (marked as Claude's calls)

- In-world year/timeline: keep "Voyage 2022" from Figma as the placeholder unless the owner says otherwise.
- Exact fonts (one monospace, one heading face, free/Google Fonts), spacing and type scale.
- Placeholder passwords for each level (owner replaces them along with the clues).
- Starter content: 2 missions and ~3 placeholder archive documents per level, including the in-archive clues to the next level, written in the established tone, clearly marked as placeholders for the owner to rewrite.
- Exporting images from Figma (ʻOumuamua, Bennu, Ryugu, logo, drill/robot part) via the Figma file.
- Testing approach and project structure.
