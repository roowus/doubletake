// Keyboard audit: on every route, in paper and ink, focus each control in document order and
// fail if the focused element draws no visible cue. The global rule is `:focus-visible { outline:
// 2px solid var(--focus) }`, but a bare `<input>` with no border of its own sits inside a bordered
// wrapper (`.searchbar`, `.composer .bar`), so the wrapper may carry the ring instead: the check
// walks up to three ancestors and credits an outline or box-shadow there.
//
// Why this exists: the two search fields and the chat composer suppressed their own ring and
// relied on recolouring the wrapper border from `--border` to `--border-strong`. On paper that is
// a 1.3:1 change, which is not a focus indicator (WCAG 2.4.11 asks for 3:1 against the unfocused
// state). Nothing in the suite looked at focus, so it went unnoticed through the whole restyle.
//
// `el.focus({ focusVisible: true })` is used rather than real Tab presses: it exercises the same
// selector without depending on tab order, which the per-page specs assert separately.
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
];

const SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

const browser = await chromium.launch();
let problems = 0;

for (const theme of ['paper', 'ink']) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  const page = await ctx.newPage();

  for (const route of ROUTES) {
    await page.goto('http://127.0.0.1:4173/');
    await page.evaluate(
      ({ appearance }) => {
        localStorage.setItem('doubletake.token', 'dt_fixture_token');
        localStorage.setItem('doubletake.appearance', JSON.stringify(appearance));
      },
      { appearance: { theme, prose: 'm', motion: 'system' } },
    );
    await page.goto(`http://127.0.0.1:4173${route.path}`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);

    // Open every closed drawer first: a claim's source link lives inside one, and a closed
    // `<details>` lays its body out at zero size, so the walk below would never reach it.
    await page.evaluate(() => {
      for (const d of document.querySelectorAll('details:not([open])')) d.open = true;
    });

    const result = await page.evaluate((sel) => {
      const ringOf = (el) => {
        const cs = getComputedStyle(el);
        if (cs.outlineStyle !== 'none' && Number.parseFloat(cs.outlineWidth) >= 1) return true;
        return cs.boxShadow !== 'none';
      };
      const label = (el) =>
        `${el.tagName.toLowerCase()}.${String(el.className || '').split(' ')[0]} "${(
          el.getAttribute('aria-label') ||
          el.textContent ||
          ''
        )
          .trim()
          .slice(0, 28)}"`;
      const problems = [];
      let checked = 0;
      for (const el of document.querySelectorAll(sel)) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        if (getComputedStyle(el).visibility === 'hidden') continue;
        el.focus({ focusVisible: true });
        // Not every control takes focus (a disabled-looking button still matches the selector).
        if (document.activeElement !== el) continue;
        checked++;
        let node = el;
        let ring = false;
        for (let depth = 0; depth < 3 && node; depth++, node = node.parentElement) {
          if (ringOf(node)) {
            ring = true;
            break;
          }
        }
        if (!ring) problems.push(label(el));
      }
      return { checked, problems };
    }, SELECTOR);

    if (result.problems.length) {
      problems += result.problems.length;
      for (const p of result.problems) {
        console.log(`NO-RING ${route.name} ${theme}: ${p}`);
      }
    }
  }
  await ctx.close();
}

await browser.close();
server.kill();
console.log(problems === 0 ? 'FOCUS AUDIT CLEAN' : `${problems} problems`);
