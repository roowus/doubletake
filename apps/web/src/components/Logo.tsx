import { BRAND } from '@doubletake/shared';

/**
 * The brand mark (ADR 0035). `apps/web/public/icon.svg` is the master artwork; the PNGs, the
 * favicon ICO and the notification icon are generated from it by `scripts/build-icons.mjs`.
 * Never write an icon path in a component: render this, or use `BRAND` where only a string can
 * go (the service worker, the server's landing page). Display size comes from CSS so each
 * surface keeps its own scale (`.brand-mark img` and the welcome overrides in `styles.css`).
 */
export function Logo({ className }: { className?: string }) {
  return (
    <img
      src={BRAND.svg}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={className ? `logo-img ${className}` : 'logo-img'}
    />
  );
}
