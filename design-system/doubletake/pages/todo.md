# To do (`/todo`, `pages/Todo.tsx`; row on Library; save buttons on the chat page)

Overrides [MASTER](../MASTER.md) for the owner's saved list ([ADR 0031](../../../docs/adr/0031-todo-list.md)).

**Job.** Keep the parts of answers the owner wants to act on (a place to visit, a tool to
install, a task) somewhere they can tick off, without leaving the answer to put them there.

**Getting things onto the list.** On the chat page, every row in the **Things** tab and every
recommendation has a small bookmark button (`.thing-save`, 32 px hit area inside a 44 px row,
muted until hover, `aria-label="Save <name> to your list"`). Tapping saves at once and shows a
toast ("Saved to your list. Find it under Library, To do."); nothing navigates. The header
menu's **Add a task…** opens a Sheet with a title field and an optional note
(`components/TaskForm.tsx`).

**Library row.** The very top of the Library hub, above the Things and Collections cards: the
check-square glyph, "To do", a one-line hint (loading, the empty-state sentence, or the first
three open titles joined with " · "), the open count as a `count-badge`, a chevron. No accent
rule: the only coloured marks in the app are the answer's evidence marks (ADR 0034).

**List page, top to bottom.**
1. Header: back to Library, `h1.page-title` "To do" with the open count as a `.count-badge`
   inside the heading, and a **Task** ghost button on the right that unfolds the task form in a
   card. The heading is the same 27 px / 700 as every other page; the count sits on its
   baseline and is small mono, not part of the name.
2. Open entries, newest first, in one `.todos` card: tick button (`aria-pressed`, `square` /
   `check-square`, optimistic), body with the kind glyph and the title (an external link when
   the thing has a URL), the note in the prose face italic plus the attributes that matter
   for the kind (address, city, price, brand, install), a footer in mono with the source chat
   link, a Maps link for places and the age. A trash icon button removes behind Confirm.
3. **Done** folds under a `button.ghost.fold` with the count; done rows strike the title and
   go muted, the tick untoggles.

**Empty state.** The shared `.card quiet empty` block, like the Inbox and the Things pages: the
check-square glyph, a bold "Nothing on the list yet" and one sentence saying where entries come
from (the bookmark on an answer, or the **Task** button at the top of this page). A bare
paragraph of prose was the older treatment and read as a page lede rather than as an empty
list. When everything is ticked: "All done. Nice."

**Do not.** Add due dates, priorities or drag ordering; open a dialog to save a thing; move
the list into its own tab; show a done entry above an open one.
