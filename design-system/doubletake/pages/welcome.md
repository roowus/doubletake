# Welcome / pairing (`pages/Welcome.tsx`)

Overrides [MASTER](../MASTER.md) for the first screen and for signed-out state.

**Job.** Say what Doubletake is in one line and get the person in with the right method for
their device.

**Layout.** Two columns from 900 px: brand statement on paper (the logo beside the "Doubletake"
wordmark, the italic one-sentence product line, three short "how it works" lines with icons) and
the form; a single column on phones with the statement compressed to the lockup plus one line.
The two columns are one content-height row (`align-items: stretch`), so the form card is exactly
as tall as the brand stack and both end on the same edge; the card's primary action is pinned to
its foot with `margin-top: auto` rather than the card growing to the viewport. The logo is
`components/Logo.tsx` at 44 px on phones and 52 px at desktop, never an inline glyph. Tabs on the form: **Pairing code**
(default on phones: scan the QR the desktop shows, or type the six-character code, with the
server address field when native) and **Password** (default on laptops). Primary button says
**Pair this device** or **Sign in**, never "Submit".

**No focus on mount.** Neither the password nor the pairing-code field autofocuses (and the
hosted `/login` form's e-mail field does not either). Autofocus paints the focus ring on the
first frame, so the first thing the owner saw on a sign-in screen was a heavy outlined box over
an empty field, and on a phone it opened the keyboard before they had picked a method.

**States.** Wrong code or password: inline error under the field, input kept. Server
unreachable: a banner with the URL being tried and a Retry. Pairing success: toast and
navigate to Inbox with a view transition.

**Do not.** Show marketing copy longer than three lines; use a hero image; mention "AI".
