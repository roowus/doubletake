// Concentric radius audit. Two rounded corners nest cleanly only when their arcs share a
// centre, which means the inner box's radius is the outer radius minus its inset from the
// outer edge, counting the outer border: `childR = parentR - (border + gap)`.
//
// Three things make a naive version of this check useless, and each is handled below:
//
//   1. It must measure every corner, not just the top left. The first version did the top-left
//      only and examined a single pair across all ten routes, then reported "clean".
//   2. The nearest ancestor is the one that matters, not the parent. Settings rows put an
//      unrounded */ control span between the card and the segmented control, so a
//      parent-only walk never reached the card whose corner the control actually sits in.
//   3. Only pairs that read as a pair are checked. A 10 px legend dot 13 px inside an 18 px
//      card is nowhere near the card's curve; demanding it be rounded to 5 px would be noise,
//      not design. So the child must be within one spacing step (12 px) of the corner on both
//      axes and large enough for its own arc to show.
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const server = spawn('node', ['e2e/fixture-server.mjs'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1200));

const ROUTES = [
  { name: 'inbox', path: '/' },
  { name: 'library', path: '/library' },
  { name: 'things', path: '/library/things' },
  { name: 'collections', path: '/library/collections' },
  { name: 'todo', path: '/todo' },
  { name: 'compose', path: '/compose' },
  { name: 'settings', path: '/settings' },
  { name: 'settings-appearance', path: '/settings/appearance' },
  { name: 'chat', path: '/chat/01M1WPFIXTURE0000000000001' },
  { name: 'welcome', path: '/welcome', auth: false },
];

/** A pair reads as nested only within this inset, in px (one --space-3). */
const ADJACENT = 12;
/** Below this size a child's own corner is a dot, not a curve, and nesting does not apply. */
const MIN_SIZE = 20;

const browser = await chromium.launch();
let problems = 0;

for (const width of [390, 1280]) {
  for (const theme of ['paper', 'ink']) {
    const ctx = await browser.newContext({
      viewport: { width, height: 900 },
      deviceScaleFactor: 1,
    });
    const page = await ctx.newPage();
    for (const route of ROUTES) {
      await page.goto('http://127.0.0.1:4173/');
      await page.evaluate(
        ({ appearance, auth }) => {
          if (auth) localStorage.setItem('doubletake.token', 'dt_fixture_token');
          localStorage.setItem('doubletake.appearance', JSON.stringify(appearance));
        },
        { appearance: { theme, prose: 'm', motion: 'system' }, auth: route.auth !== false },
      );
      await page.goto(`http://127.0.0.1:4173${route.path}`, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);

      const found = await page.evaluate(
        ({ adjacent, minSize }) => {
          const R = (el) => Number.parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
          const name = (el) =>
            `${el.tagName.toLowerCase()}.${String(el.className || '')
              .split(' ')
              .slice(0, 2)
              .join('.')}`;
          // A box paints something a wrong corner would be visible against.
          const paints = (el) => {
            const cs = getComputedStyle(el);
            if (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent')
              return true;
            if (cs.boxShadow && cs.boxShadow !== 'none') return true;
            return [
              cs.borderTopWidth,
              cs.borderRightWidth,
              cs.borderBottomWidth,
              cs.borderLeftWidth,
            ].some((w) => (Number.parseFloat(w) || 0) > 0);
          };
          const out = [];
          for (const child of document.querySelectorAll('*')) {
            if (!paints(child)) continue;
            const cr = R(child);
            if (cr < 1) continue;
            const ccs = getComputedStyle(child);
            if (ccs.position === 'absolute' || ccs.position === 'fixed') continue;
            const cRect = child.getBoundingClientRect();
            if (cRect.width < minSize || cRect.height < minSize) continue;
            // Nearest rounded, painted ancestor: the corner the child actually sits in.
            let p = child.parentElement;
            let pr = 0;
            while (p) {
              if (R(p) >= 1 && paints(p)) {
                pr = R(p);
                break;
              }
              p = p.parentElement;
            }
            if (!pr) continue;
            const pcs = getComputedStyle(p);
            const bw = Number.parseFloat(pcs.borderLeftWidth) || 0;
            const pRect = p.getBoundingClientRect();
            const innerW = pRect.width - 2 * bw;
            const innerH = pRect.height - 2 * bw;
            const left = cRect.left - (pRect.left + bw);
            const right = innerW - (cRect.right - (pRect.left + bw));
            const top = cRect.top - (pRect.top + bw);
            const bottom = innerH - (cRect.bottom - (pRect.top + bw));
            // Inset from the outer edge, per axis, taking the nearer of the two sides.
            const insetX = Math.min(left, right) + bw;
            const insetY = Math.min(top, bottom) + bw;
            if (insetX > adjacent || insetY > adjacent) continue;
            // A pill is its own curve and is exempt; a pill nested in a pill is the one shape
            // the rule cannot express, so it is left alone.
            if (cr >= 990 || pr >= 990) continue;
            // The tighter inset sets how the corner reads.
            const want = pr - Math.min(insetX, insetY);
            if (Math.abs(cr - want) > 1.5) {
              out.push(
                `${name(p)} r${Math.round(pr)} > ${name(child)} r${Math.round(cr)}: inset ${Math.round(
                  Math.min(insetX, insetY),
                )}, want r${Math.round(want)}`,
              );
            }
          }
          return [...new Set(out)];
        },
        { adjacent: ADJACENT, minSize: MIN_SIZE },
      );

      if (found.length) {
        problems += found.length;
        for (const f of found) console.log(`RADIUS ${route.name} @${width} ${theme}: ${f}`);
      }
    }
    await ctx.close();
  }
}

await browser.close();
server.kill();
console.log(
  problems === 0 ? 'RADIUS AUDIT CLEAN' : `${problems} nested-radius problem(s) across routes`,
);
process.exit(problems === 0 ? 0 : 1);
