// Mobile audit: at 390 and 320 wide, check (a) no horizontal scroll and (b) interactive
// elements meet a 40 px minimum target, or 44 px when the control draws its own tap ring.
// Both are hard failures. Deliberate truncation
// (`text-overflow: ellipsis`, i.e. .srow-value, .todo-row-hint, .brain-pick) is reported as a
// note only — it is the intended design, not a layout break.
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const server = spawn('node', ['e2e/fixture-server.mjs'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1200));

// The chat and collections pages are on this list because that is where the small targets
// were: a 32 px save button and a 36 px overflow menu lived on routes the audit never opened,
// so it reported clean while they shipped. Every route a tab or a card can reach belongs here.
const ROUTES = [
  { name: 'welcome', path: '/welcome', auth: false },
  { name: 'login-hosted', path: '/login', auth: false, hosted: true },
  { name: 'inbox', path: '/', auth: true },
  { name: 'chat', path: '/chat/01M1WPFIXTURE0000000000001', auth: true },
  { name: 'library', path: '/library', auth: true },
  { name: 'library-things', path: '/library/things', auth: true },
  { name: 'library-collections', path: '/library/collections', auth: true },
  { name: 'entities', path: '/entities/place', auth: true },
  { name: 'compose', path: '/compose', auth: true },
  { name: 'settings', path: '/settings', auth: true },
  { name: 'settings-appearance', path: '/settings/appearance', auth: true },
  { name: 'settings-notifications', path: '/settings/notifications', auth: true },
  { name: 'todo', path: '/todo', auth: true },
  { name: 'map', path: '/map', auth: true },
];

const browser = await chromium.launch();
let problems = 0;

// `theme` here is the appearance the app is *told* to use, not just the OS hint. Paper is the
// default regardless of `prefers-color-scheme` (ADR 0034), so seeding only `colorScheme` below
// would audit paper twice and never look at ink.
const BG = { light: '#f8f4ea', ink: '#17130e' };

for (const width of [390, 320]) {
  for (const theme of ['light', 'dark']) {
    const ink = theme === 'dark';
    const ctx = await browser.newContext({
      viewport: { width, height: 780 },
      deviceScaleFactor: 2,
      colorScheme: theme,
    });
    const page = await ctx.newPage();
    for (const route of ROUTES) {
      await page.goto('http://127.0.0.1:4173/');
      if (route.auth) {
        await page.evaluate(
          ({ appearance }) => {
            localStorage.setItem('doubletake.token', 'dt_fixture_token');
            // Hosted and welcome routes never read the appearance, but setting it is harmless.
            localStorage.setItem('doubletake.appearance', JSON.stringify(appearance));
          },
          { appearance: { theme: ink ? 'ink' : 'paper', prose: 'm', motion: 'system' } },
        );
      }
      await page.goto(`http://127.0.0.1:4173${route.path}`, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(250);

      if (route.auth) {
        const bg = await page.evaluate(() =>
          getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(),
        );
        if (bg !== (ink ? BG.ink : BG.light)) {
          console.error(
            `THEME ${route.name} @${width} ${theme}: --bg is ${bg}, expected ${
              ink ? BG.ink : BG.light
            }`,
          );
          problems++;
        }
      }
      const report = await page.evaluate(() => {
        const de = document.documentElement;
        const out = {
          overflow: de.scrollWidth - de.clientWidth,
          small: [],
          clipped: [],
          truncated: [],
        };
        const label = (el) => {
          const t = (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 28);
          return `${el.tagName.toLowerCase()}.${(el.className || '').toString().split(' ')[0]}${
            t ? ` "${t}"` : ''
          }`;
        };
        // A `<details>` that is closed lays out its body at zero size, so a row only a
        // disclosure reveals can hide a 30 px control or a clipped line from this audit
        // entirely. The fixture page's drawers are all closed by design, so open every one
        // before measuring, and restore them after.
        const closed = [...document.querySelectorAll('details:not([open])')];
        for (const d of closed) d.open = true;
        // WCAG 2.5.8 exempts a target "in a sentence, or in a block of text": a source host
        // inside a line of prose, or a 9.5 px claim mark, cannot be padded to 44 without
        // breaking the reading. The test is structural: the link shares a flow container with
        // text that is not the link, i.e. it sits inside a sentence rather than in a box of its
        // own. A bare link in a card footer does not qualify and is reported.
        const inProse = (el) => {
          if (el.tagName !== 'A') return false;
          const p = el.parentElement;
          if (!p) return false;
          if (!/^(P|LI|SPAN|DIV|SUP|FIGCAPTION|EM|STRONG|CITE)$/.test(p.tagName)) return false;
          // Walk up to a couple of levels: a source host is a bare text node, but a claim mark
          // sits inside `<sup>` and the flow text lives one level above that.
          let node = p;
          for (let i = 0; i < 2 && node; i++) {
            for (const n of node.childNodes) {
              if (n.nodeType === 3 && (n.textContent || '').trim().length > 0) return true;
            }
            node = node.parentElement;
          }
          return false;
        };
        for (const el of document.querySelectorAll('a, button, input, select, textarea, [role]')) {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          const cs = getComputedStyle(el);
          if (cs.visibility === 'hidden' || cs.display === 'none') continue;
          // A disabled control cannot be tapped, so the floor does not apply. A rendered
          // markdown task-list checkbox is disabled by definition (it is a decoration of the
          // text), and flagging it would only teach people to ignore the gate.
          if (el.disabled) continue;
          if (inProse(el)) continue;
          // An element inside a labelled row gets the row's hit area; measure the row instead.
          const row = el.closest('label, .row, .check, .seg, .srow, .segmented, li');
          const rr = row ? row.getBoundingClientRect() : r;
          // A pseudo-element may also widen the target: an invisible absolutely-positioned box
          // is how this codebase gives a small glyph a 44 px tap ring (the switch's ::before,
          // the tag chip's ::after, .thing-save's ::after). Both pseudos count, or a fix would
          // pass in one place and fail the gate in another.
          const box = (which) => {
            const cs2 = getComputedStyle(el, which);
            if (cs2.content === 'none') return { h: 0, w: 0 };
            return {
              h: Number.parseFloat(cs2.height) || 0,
              w: Number.parseFloat(cs2.width) || 0,
            };
          };
          const pb = box('::before');
          const pa = box('::after');
          // Both branches must be numbers: an earlier version mixed `0` with `{h,w}`, so
          // `Math.max` returned NaN, and the size test below silently passed everything. A gate
          // that falls through on NaN is not evidence of anything, so this is spelled out.
          const eh = Math.max(pb.h, pa.h);
          const ew = Math.max(pb.w, pa.w);
          if (!Number.isFinite(eh) || !Number.isFinite(ew))
            throw new Error(`NaN target box for ${label(el)}`);
          const h = Math.max(r.height, rr.height, eh);
          const w = Math.max(r.width, rr.width, ew);
          // A control that drew a ring for itself is claiming the 44 px floor, so it is held to
          // 44, not the default 40. `inset` resolves against the padding box, so a border eats
          // 2 px of every ring: four controls sat at 41 or 42 px on a real phone while this gate
          // called them clean against its 40 px floor. Anything without a ring is still measured
          // against 40, to leave the existing scale alone.
          // (The same NaN trap above meant this floor was never even consulted; fixing the
          // arithmetic is what surfaced the four.)
          const floor = eh > 0 ? 44 : 40;
          if (h < floor - 0.5 || w < 24 - 0.5) {
            out.small.push(`${label(el)} ${Math.round(w)}x${Math.round(h)} (floor ${floor})`);
          }
        }
        for (const el of document.querySelectorAll('h1, h2, h3, p, span, a, button, label, li')) {
          if (el.children.length) continue;
          const cs = getComputedStyle(el);
          // Ellipsis means "we meant to cut this off" — a note, not a defect. Clipping with no
          // ellipsis means the text is silently lost, which is a real defect.
          if (el.scrollWidth > el.clientWidth + 1 && cs.overflowX === 'hidden') {
            const deliberate = cs.textOverflow === 'ellipsis' || cs.whiteSpace === 'nowrap';
            (deliberate ? out.truncated : out.clipped).push(label(el));
          }
        }
        for (const d of closed) d.open = false;
        return out;
      });

      if (report.overflow > 0) {
        problems++;
        console.log(`H-SCROLL ${route.name} @${width} ${theme}: ${report.overflow}px`);
      }
      for (const s of [...new Set(report.small)]) {
        problems++;
        console.log(`SMALL-TARGET ${route.name} @${width} ${theme}: ${s}`);
      }
      for (const c of [...new Set(report.clipped)]) {
        problems++;
        console.log(`CLIPPED ${route.name} @${width} ${theme}: ${c}`);
      }
      for (const t of [...new Set(report.truncated)]) {
        console.log(`note: ellipsis ${route.name} @${width} ${theme}: ${t}`);
      }
    }
    await ctx.close();
  }
}

await browser.close();
server.kill();
console.log(problems === 0 ? 'MOBILE AUDIT CLEAN' : `${problems} problems`);
