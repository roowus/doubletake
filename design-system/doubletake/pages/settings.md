# Settings (`/settings`, `/settings/<section>`; `pages/settings/*`)

Overrides [MASTER](../MASTER.md). Settings must feel like settings: a grouped list, one
section per page, values visible before you tap.

**Index** (`SettingsIndex.tsx`): `h1.page-title` **Settings**, then a search field
(`.searchbar`, 44 px, `--surface-2`) over row labels, hints and keywords, then groups with a
mono uppercase `.sgroup-title` each and rows of label · hint · a live one-line current value
(muted, right-aligned) · chevron. A group is one `.sgroup-body` card (`--surface`, hairline,
`--radius-lg`, `--shadow-sm`) with hairline separators between rows, so a group reads as one
list rather than a stack of cards. Groups and sections:

| Group | Section (`/settings/…`) | Contents |
|---|---|---|
| Account and devices | `devices` | This device, Pair a device (QR + code), Devices list with Revoke (Confirm) |
| Research | `research` | Brain adapters with health and model, default brain, daily cap and today's spend as stat rows, modes explained inline |
| Notifications and channels | `notifications` | Push toggle (Switch) + Test, quiet hours, ntfy / Telegram status |
| | `instagram` | Connect / status / check comment access / poll / Disconnect (Confirm) |
| Data | `data` | Import (Karakeep) and export (Memos), notes folder, backup hint |
| App | `appearance` | Theme Match device / Light / Dark, answer text S / M / L, reduce motion (all `localStorage`, applied as `data-*` on `<html>`) |
| | `about` | Version, server URL, link to the docs |

**Rows** (`.srow`): 52 px min, label at `--text-md` weight 500, hint under it at
`--text-sm` in `--text-muted`, the whole row is the target (link, button or control), and a
`:focus-visible` row draws its ring inset so the card's corners are not clipped. Destructive
rows sit in `--err-ink` and always go through a Confirm dialog. Toggles are Base UI Switch with
the row label as the click target. Section pages (`parts.tsx` `SettingsPage`) use the same
`page-head` as every other page: a 44 px `.icon-link` back arrow and `h1.page-title`, then an
optional intro as `.help.lede` (prose size, muted). Stat rows (cap, spend) use mono numerals.

**Feedback.** Saving is immediate and confirmed with a toast; errors stay inline in a `Note`
with `role="alert"`.

**Do not.** Stack seven identical cards; put a form on the index; hide the current value
behind the chevron; use red for anything that is not destructive.
