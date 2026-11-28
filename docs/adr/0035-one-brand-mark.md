# 0035 — One brand mark: `icon.svg` is the artwork, `BRAND` names the paths

- Status: accepted
- Date: 2026-11-28

## Context

The mark existed in two incompatible forms. `apps/web/public/icon.svg` (clay tile, cream
"double take" pages) was the real artwork; `favicon.svg` was a near-copy of it; the PNGs had
been exported by hand at some earlier point, so nothing guaranteed they still matched the SVG;
and the sign-in screens drew a third version, an outline `doubletake` glyph inlined in
`components/Icon.tsx` and scaled to 30 px, which read as a generic icon rather than the logo.
Icon paths were written out by hand in `index.html`, `vite.config.ts`, `sw.ts` and the server's
landing page.

The owner is considering a new logo. In that state, "change the logo" is a search for every
copy of it, and any file missed keeps the old mark silently. Worse, the inline glyph meant the
signed-out screen would never show the new artwork at all without a component edit.

## Decision

`apps/web/public/icon.svg` is the only brand artwork in the repository. Every raster (PWA
192/512, the 180 px apple-touch icon, the 32/48 px favicon ICO) is generated from it by
`scripts/build-icons.mjs`, which records the source hash and every output hash in
`apps/web/public/icons.manifest.json`. `node scripts/build-icons.mjs --check` runs in
`pnpm check` and CI and fails when a derivative stops matching the SVG, when the manifest is
missing or stale, or when any source file outside the two static exceptions writes an icon
path by hand.

`packages/shared/src/brand.ts` exports `BRAND`, the paths and the product name, for the places
that can hold only a string: the service worker's notification icon, the server's landing page
template. `apps/web/src/components/Logo.tsx` is the only component that renders the mark; the
shell rail, `Welcome` and `Login` all render it, sized by CSS. The outline glyph is gone from
`Icon.tsx` and `About` uses a normal icon.

`apps/web/index.html` and `apps/web/vite.config.ts` are the two exceptions that cannot import
`BRAND` (a static file, and a config Vite loads in plain Node before any bundler). They write
the paths literally and `--check` validates those literals against the real build outputs, so
neither can drift either.

A logo change is therefore: edit `icon.svg`, run `node scripts/build-icons.mjs`, commit the SVG,
the four rasters, the ICO and the manifest. No component, worker, template or HTML file changes.

## Alternatives considered

- **Copy the artwork into each consumer.** Rejected: that is the state this replaces, and it is
  what makes a rename silently incomplete.
- **Import `BRAND` in `vite.config.ts`.** Tried; Vite loads the config in plain Node, where the
  workspace's `.js`-specifier-over-`.ts` exports fail with `ERR_MODULE_NOT_FOUND`. Hence the
  validated-literal exception, and the same reason `index.html` cannot import anything.
- **Commit only the SVG and rasterise at request time.** Rejected: needs `rsvg-convert` on the
  server and puts a native dependency on the app's startup path. CI has no librsvg either, which
  is why `--check` hashes instead of re-rendering.
- **Keep `favicon.svg`.** Rejected: it was a near-duplicate of `icon.svg`, so it was a second
  master with no job. Deleted; `icon.svg` serves as the SVG favicon.

## Consequences

- One edit changes the mark everywhere it is drawn or referenced, and CI says so when a step is
  missed. Changing the logo is a three-command procedure, not an inventory.
- The signed-out screen shows the real artwork, so a new logo is visible before anyone signs in.
- Rasters are build artefacts committed to the repository. They change in diffs whenever the SVG
  does, which is intended: they are the shipped files.
- `rsvg-convert` is needed only to rebuild, not to check, so contributors without it can still
  run the full `pnpm check`.
