# Library (`/library`, `pages/Library.tsx`; Things `pages/Things.tsx`; Collections
`pages/Collections.tsx`; entity view `pages/Entities.tsx`; map `pages/MapView.tsx`)

Overrides [MASTER](../MASTER.md) for browsing what the answers have produced.

**Job.** Hold everything that used to be a chip row, split so neither half buries the other.

**Hub, top to bottom** (ADR 0034).
0. `h1.page-title` **Library**, then one muted `.lede` line saying how the page is sorted.
1. **To do** row — the owner's saved list, see [todo](todo.md). A full-width row with the
   open count and a hint of the first titles, opening `/todo`. The hint is one clipped line, so
   the empty line is short enough to survive 320 px intact: **Bookmark any answer to keep it.**
   (It used to say "Nothing saved yet. Use the bookmark on any answer." and rendered as
   "…Use the bookmark on an…" on every phone.)
2. **Two doors**, `.hub-card` each (glyph, title, one line, chevron), in a `.hub` grid that is
   one column below 720 px and two above: **Things** → `/library/things`, **Collections** →
   `/library/collections`. The hub makes no count requests beyond To do; the sub-pages own theirs.

**Things** (`/library/things`). Back arrow and `Things` with the total as a `.count-badge`
inside the `h1`, then a lede, then one tile per entity kind (Places, Recipes, Products, Tools,
Tips, Media, People, Events) plus **Map** and **Map of everything**. Counts come from the
seeded `entity:<kind>` auto collections, so the page costs one request. Zero-count kinds are
shown quiet (`.tile.quiet`: transparent, no shadow), not hidden, so the owner learns what can
appear and the grid does not change shape as the library fills.

**Collections** (`/library/collections`). Back arrow, title, lede, then **Yours**, **Categories**
(only when non-empty) and **Tags**. Each group is a `.section-head`: the mono uppercase label on
the left, and on **Yours** the **New collection** button on the right (outside the authoring
form's own Cancel/Create). Each collection tile carries an overflow menu (share page, hide,
delete with Confirm); tags are a plain indexed `.taglist`, not chips, so a long tail stays
scannable.

Tiles: `--surface`, hairline border, `--radius-md`, icon top-left, label in the sans at 17 px,
count in mono bottom-right. Two columns on phones, three from 768 px, four on desktop.
Tapping opens the filtered Inbox (`/?collection=`, `/?tag=`) or the entity view.

**Entity view** (`/entities/<kind>`): grouped cards with the attributes that matter for the
kind (address and "Search in maps" for places, price and link for products), the source chat
under each. **Map**: Leaflet with OSM tiles, pins in the accent, a **Locate N more** button
that runs the geocoder, and the unlocated list in a `<details>`.

**Do not.** Render tags as a chip cloud; mix collection and entity tiles in one grid; show a
tile the user cannot open.
