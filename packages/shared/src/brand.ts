/**
 * The brand mark, in one place.
 *
 * `apps/web/public/icon.svg` is the master artwork. Everything else (the PNGs, the apple-touch
 * icon, the ICO, the sizes each surface asks for) is derived from it by `scripts/build-icons.mjs`,
 * and `node scripts/build-icons.mjs --check` fails the build when a derivative stops matching the
 * SVG or a source file writes an icon path by hand.
 *
 * Components import `Logo` (`apps/web/src/components/Logo.tsx`); files that can only hold a
 * string, such as the service worker and the server's landing page, import these paths. A logo
 * change is therefore: edit `icon.svg`, run `node scripts/build-icons.mjs`, commit.
 */
export const BRAND = {
  /** The master artwork, also served at this path at runtime. */
  svg: '/icon.svg',
  png192: '/icon-192.png',
  png512: '/icon-512.png',
  ico: '/favicon.ico',
  name: 'Doubletake',
} as const;
