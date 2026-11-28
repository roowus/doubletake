# Add / Compose (`/compose`, also the `/share` target; `pages/Compose.tsx`)

Overrides [MASTER](../MASTER.md) for the capture moment.

**Job.** Get a link, text or file in with one thumb and leave. A full page on phones (not a
modal) so the keyboard, the mode control and the button never fight for space.

**Layout.** `h1.page-title` "What did you see?" (or "Shared with Doubletake" when the Web Share
Target prefilled it, with a back arrow at the left of the head), then:

1. **Link or question** (`textarea.compose-input`, `rows={4}`, `--font-prose` at `--text-lg`,
   min-height 7.5rem, `--surface-2`). The field does not auto-grow; four rows hold a pasted URL
   and a one-line question, and the page scrolls for a long paste. The helper line under it
   switches between "Researched as a question." and the list of supported sources as soon as
   what is typed stops looking like a URL.
2. **Note** (optional, single line, placeholder `is this true · compare · save for later`). It
   takes focus only when a share prefilled the link, because that is the field the owner still
   has something to add to.
3. **Mode** as a segmented control (`components/ModeControl.tsx`: Auto · Quick · Standard · Deep
   with a one-line hint under the selected one).
4. **Actions row**: on the left, a ghost brain picker (`Menu`, mono, "Default brain" until one is
   pinned) that only appears when the server reports more than one adapter, then the primary
   **Research** button on the right with the send glyph, disabled while the field is empty or a
   send is in flight ("Sending…"). The row sits at the end of the form rather than pinned to the
   bottom edge; there is no cost hint anywhere on this page, because a cap near its limit is a
   Settings and status-bar fact, not a reason to put a number under a button.

**No focus on mount.** Neither field takes focus when the page opens unless a share prefilled
it: a field that grabs focus also paints its ring, so the first thing the owner saw on the Add
page was a heavy outlined box over an empty form, which read as a validation error. On a phone
it also opened the keyboard before a mode was chosen.

**After send.** Navigate to the new chat with a view transition (`navigateWithTransition`); the
chat opens in its live state.

**Errors.** Inline in a `.banner.error` with `role="alert"` at the foot of the form, the typed
text preserved. Never a blocking dialog.

**Do not.** Ask for a title; show more than one hint at a time; open a modal on phones; use
chips for the mode (they wrap and look like tags); autofocus a field on load.
