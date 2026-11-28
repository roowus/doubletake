// Every animation in styles.css must be switchable off by the motion preference.
//
// ADR 0030 made motion CSS-only and required it to stop on request. That is enforced two ways:
// the OS setting (`@media (prefers-reduced-motion: reduce)`) and the in-app Appearance override
// (`:root[data-motion="reduce"]`). Both are real paths and the in-app switch cannot rely on the
// media query, so each `animation:` declaration needs a counterpart under *each*.
//
// This caught `.atab.live::after`, which pulsed forever under `reduce` because its rule was
// added after the reduced-motion blocks and nothing checked. Instead of an allow-list, the check
// matches by selector text: for every selector that declares an animation, some rule under each
// preference must mention that selector and set `animation: none`. Transitions are not animations
// (the duration tokens collapse globally to 1ms), so they are out of scope.
import { readFileSync } from 'node:fs';

const raw = readFileSync(new URL('../apps/web/src/styles.css', import.meta.url), 'utf8');
// Comments sit inside selector lists (`/* … */ .pair-success { … }`); drop them first so the
// prelude is only selector text.
const css = raw.replace(/\/\*[\s\S]*?\*\//g, '');

/** Split top-level blocks so `@media` bodies stay attached to their condition. */
function parseRules(text) {
  const rules = [];
  let i = 0;
  while (i < text.length) {
    const open = text.indexOf('{', i);
    if (open === -1) break;
    const prelude = text.slice(i, open).trim();
    // Walk to the matching close brace so nested at-rules survive intact.
    let depth = 1;
    let j = open + 1;
    while (j < text.length && depth > 0) {
      if (text[j] === '{') depth++;
      else if (text[j] === '}') depth--;
      j++;
    }
    const body = text.slice(open + 1, j - 1);
    rules.push({ prelude, body });
    i = j;
  }
  return rules;
}

const rules = parseRules(css);

/** Selectors (comma-split) that set an animation, with the media/data-motion context they sit in. */
function animations(rule, context = '') {
  const prelude = rule.prelude;
  if (
    prelude.startsWith('@media') ||
    prelude.startsWith('@supports') ||
    prelude.startsWith('@layer')
  ) {
    const ctx = `${context} ${prelude}`.trim();
    return parseRules(rule.body).flatMap((r) => animations(r, ctx));
  }
  if (prelude.startsWith('@keyframes') || prelude.startsWith('@font-face')) return [];
  const props = rule.body;
  if (!/(^|;)\s*animation\s*:/.test(props)) return [];
  // `animation: none` is the override, not a thing to override.
  const setsNone = /(^|;)\s*animation\s*:\s*none\b/.test(props);
  if (setsNone) return [];
  return prelude
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((sel) => ({ sel, context }));
}

const all = rules.flatMap((r) => animations(r));

/** Selectors that are switched off under a given condition. */
function disabledUnder(needle) {
  const out = new Set();
  const collect = (inner) => {
    if (!/(^|;)\s*animation\s*:\s*none\b/.test(inner.body)) return;
    for (const s of inner.prelude.split(',')) {
      // The in-app override is written as `:root[data-motion="reduce"] .thing`; compare on the
      // part after the condition so it can meet the plain `.thing` an animation was declared on
      // (and the same for a media block, where the selector needs no prefix at all).
      const sel = s.trim();
      const stripped = sel.includes(`[${needle}]`) ? sel.slice(sel.indexOf(']') + 1).trim() : sel;
      if (stripped) out.add(stripped);
    }
  };
  for (const rule of rules) {
    if (rule.prelude.includes(needle) && rule.prelude.startsWith('@')) {
      for (const inner of parseRules(rule.body)) collect(inner);
      continue;
    }
    // A plain rule that mentions the condition (the `:root[data-motion=…]` form).
    if (rule.prelude.includes(needle) && !rule.prelude.startsWith('@')) collect(rule);
  }
  return out;
}

const osOff = disabledUnder('prefers-reduced-motion: reduce');
const appOff = disabledUnder('data-motion="reduce"');

const problems = [];
for (const { sel } of all) {
  if (!osOff.has(sel))
    problems.push(`${sel}: no \`@media (prefers-reduced-motion: reduce)\` override`);
  if (!appOff.has(sel)) problems.push(`${sel}: no \`:root[data-motion="reduce"]\` override`);
}

if (problems.length) {
  for (const p of problems) console.error(`MOTION ${p}`);
  console.error(`${problems.length} animation(s) cannot be switched off`);
  process.exit(1);
}
console.log(
  `motion clean (${new Set(all.map((a) => a.sel)).size} animated selector(s) honour both switches)`,
);
