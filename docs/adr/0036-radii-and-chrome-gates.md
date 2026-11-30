# 0036 — Nested radii and the opaque tab bar are checked by script

- Status: accepted
- Date: 2026-11-29

## Context

ADR 0034 settled the look but left two of its rules as prose. Both were then broken by the
shipped code, and neither was visible to any existing gate.

**Nested radii.** A rounded control inside a rounded card reads as a mistake when the two arcs
do not share a centre, and the usual shorthand for the rule ("outer radius minus the gap") is
one border short: what actually has to line up is the inner edge against the outer edge, so
`innerR = outerR - (border + gap)`. The one real violation in the built app was the segmented
control: its label sat 4 px inside a 12 px track (1 px border plus 3 px padding) and was drawn
at 10 px, where the arc wants 8. Nothing caught it, and worse, a first draft of the checker
reported "clean" while examining exactly one pair across ten routes, because it measured only
the top-left corner and only direct children.

**The tab bar.** The four-tab shell borrowed the landing header's treatment, a translucent
paper at 82% with a 10 px blur. The landing header is sticky over a page that scrolls beneath
it, so the glass reads as intentional there. The tab bar is fixed over a scrolling list, and
on an Android WebView row titles read straight through the tab labels, which looks like the
text has smeared rather than like a deliberate effect.

## Decision

1. **`innerR = outerR - (border + gap)` is the rule, and `apps/web/scripts/audit-radius.mjs`
   enforces it** in `pnpm check`'s sibling gate set and in the `web-visual` CI job. It walks
   the nearest painted, rounded ancestor (not the parent: a settings row puts an unrounded
   `span` between the card and the control), measures all four corners using each corner's own
   nearest edge inset, and checks `npx audit:radius` over ten routes at 390 and 1280 px in both
   themes. Two exemptions: a pill (`r >= 990`) is its own curve, and a pair is checked only
   when the child sits within one spacing step (12 px) of the corner, because a 10 px dot deep
   inside an 18 px card is not a nested corner.

2. **The inner radius is the token, not a hand-tuned number.** `--radius-segment: 8px` with a
   comment stating the arithmetic (12 - 1 - 3), so the next change to the track's padding
   shows up as an audit failure against a token rather than as a wrong-looking arc nobody can
   explain.

3. **The tab bar paints `--bg` flat, with no blur.** `--chrome-bg` and `--chrome-blur` remain
   for the desktop rail, which is not over scrolling content.

4. **A detector that has never failed is not evidence.** The radius audit was proven by
   reintroducing the 10 px segment and watching it report four problems and exit 1, then
   reverting. The first, top-left-only version was discarded rather than trusted because
   instrumenting it showed it examined one pair.

## Alternatives considered

- **Leave both as prose in `MASTER.md`.** That is what they were, and both were broken.
- **Enforce the popular `outer = inner + gap` form.** It is what most guides print and it is
  wrong by the border width; at 12 px radii a 1 px error is visible.
- **Check every rounded pair unconditionally.** Rejected: legend dots, avatars and small
  badges inside cards are not nested corners, and flagging them would train everyone to ignore
  the gate.
- **Keep the blur on the tab bar and raise the opacity.** Still translucent, still a second
  question ("is this glass or is this a rendering bug on this device"). Paper and ink are their
  own colours; there is nothing behind a fixed bar worth showing.
- **Make the tab bar translucent only on desktop.** Two appearances for one element, for no
  benefit; the rail already carries the desktop treatment.

## Consequences

Easier: a new control inside a card either follows the arithmetic or fails CI; the segment
token says why it is 8 and not 9; the tab bar cannot regress to glass without a visible diff
on every route; the radius gate is proven to fail.

Harder: one more route list to keep current when a screen is added, and a genuinely
intentional concentric-looking pair needs either a token change or a comment in the audit's
exemption list. The audit depends on the built `dist`, so it must run after `pnpm build`,
which the CI job and the `audit:*` scripts' docs already require.
