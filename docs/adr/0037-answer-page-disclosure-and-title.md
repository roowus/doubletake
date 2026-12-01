# 0037 - Answer page: disclosure and a brain-written title

- Status: accepted
- Date: 2026-11-30

## Context

ADR 0034 rebuilt the answer page as source line, title, prose, then a printed Claims report
and Sources report. On a phone that last part is most of the page: three claims with reasons,
a list of URLs, and below them the share's own caption, which for an Instagram reel is the
whole description plus hashtags. The answer itself is the shortest block on its own page.

Two things make that worse than a length problem:

- The **title** is not chosen for the page. Ingest writes a placeholder ("Instagram reel
  DAbCdEf"), and the worker replaces it with whatever the extractor found as the page title.
  For a reel that is `Jack | Zen UX Design on Instagram: "10 invisible UX details…" #uxdesign
  #uiux #productdesign`. It describes the post, not what the answer says, and it wraps to four
  lines at the top of every page.
- A **table wider than the screen** just stops. The first column is sticky and the rest is
  clipped mid-word with no sign that there is more, so on a phone the right-hand columns of a
  comparison can read as missing data.

## Decision

- **The brain writes the title.** The `answer` block gains an optional `title` (≤ 60
  characters, no hashtags, no handles). When a research run finishes, the worker writes it onto
  the item, so the inbox, the library and the page all agree. Library questions keep their
  question. Follow-ups do not carry a title and never overwrite one. Answers stored before the
  field existed fall back to the item's title as before.
- **The caption is content, not the heading.** It moves into a drawer with everything else the
  brain read.
- **Everything under the answer is a closed drawer.** `Claims`, `Sources` and `Original post`
  are one `<details>` row each (`components/AnswerDrawers.tsx`), and the row's summary carries
  what is inside: the verdict tally, the number of cited sources, the extraction kinds.
  Nothing is hidden so far that you have to open a drawer to learn whether it is worth
  opening. An evidence mark in the prose opens the drawer its claim lives in and flashes the
  row.
- **The brain is told how wide the screen is.** Ingest, the follow-up route and the re-run route
  accept an optional `viewport { width }`; the item keeps it and the brief carries it when it is
  under 700 px. The framing then asks for blocks that fit: a phone column is about 28
  characters, so a three-column comparison becomes bullets. A wide screen sends nothing, and
  the brief says nothing.
- **A block that outruns the column says so.** `components/Wide.tsx` wraps tables and code;
  while the child overflows it masks the child's own right edge and shows a "scroll →" chip,
  and it removes both at the end of the run. The scroll region is made a tab stop, because a
  region that only responds to a finger cannot be read with a keyboard.

## Alternatives considered

- **Keep the reports printed, shorten the caption.** Does not fix the page's shape: the
  evidence is long by nature, and a page about one answer should end at the answer.
- **One "Details" drawer holding claims, sources and the post.** Fewer rows, but the tally is
  then hidden too, so a reader cannot tell a well-sourced answer from an unsourced one without
  opening it.
- **A model call just to make the title.** Costs a run and a round trip to produce one line the
  answer's own brain is already positioned to write.
- **Client-side title from the summary's first clause.** Truncated sentences, and the client
  would have to guess at sentence boundaries.
- **An overlay gradient for the scroll fade.** Invisible on paper: the table's cells paint
  `--bg` themselves, so a transparent-to-`--bg` overlay is a gradient onto the same colour.
  Masking the content works in both themes.
- **A dot indicator under the table.** Says "there is more" without saying which way the
  content moves.

## Consequences

- The page is the answer, with three rows of provenance under it, and reads the same on a
  phone as on a desktop.
- The item's title now changes when an answer lands. Export frontmatter, FTS and the collection
  pages follow it, which is the point; a re-run can retitle a page.
- The mobile and focus audits had to learn to open closed `<details>` first: a closed body lays
  out at zero size, so a control inside one would have been invisible to both gates.
- The two chat snapshots are re-recorded: the page is shorter, and the drawers are closed in
  the default shot.
- A very wide diagram is not wrapped: charts and Mermaid render to the column by design, so
  the fade never appears on them.
