# Roadmap

Milestones are sequential. Each has acceptance criteria that a person can check by hand;
"done" means every criterion holds and the docs describe what shipped.

## M0 — Docs before code — DONE 2026-09-03

- Repo scaffold green in CI (biome, tsc, vitest, ruff, pytest, link check).
- Every document linked from the README exists and cross-links resolve.
- ADRs 0001–0013 written; decisions table in `ARCHITECTURE.md` points at them.

## M1 — Vertical slice — code complete 2026-09-03, owner acceptance pending

Paste a URL (or text) in the compose box → Claude Agent SDK researches it in Standard mode →
answer appears in a chat. Verified end to end against a real model (Haiku 4.5 through a local
router): quick mode, structured answer with category, entities, tags, Markdown export, cost
recorded. Beyond the original scope, M1 also shipped the server-side platform extractor
registry with Instagram, TikTok, YouTube (incl. Shorts), X/Twitter, Reddit and AI-chat share
links ([ADR 0015](adr/0015-platform-extractor-registry.md)).

- `apps/server` boots, creates `~/.doubletake/doubletake.db` with migrations, serves the PWA.
- `POST /api/ingest` creates item + chat + run; queue worker executes runs one at a time.
- `claude-agent-sdk` adapter implements `run()` and `followUp()` with session resume;
  `canUseTool` enforces `ToolPolicy` (read roots/deny, notes-dir writes, no shell).
- Text-only extraction in the server (readable page text, oEmbed/Open Graph captions, Reddit
  JSON) through the platform extractor registry — no media yet.
- PWA shows chat list with unread badge, chat view with streamed run events and cost line,
  compose box, owner login and device pairing (QR).
- Structured `Answer` parsed from the model output; category and entities stored and shown as
  cards under the answer; tags and category in export frontmatter.
- Markdown export written to `~/Doubletake` on completion.
- Contract tests in `packages/brain-sdk` pass against the adapter with a mocked SDK.

## M2 — Android share sheet + push (done 2026-09-03)

Done: server push layer (Web Push + FCM notifiers, `NotificationHub`, `push/*` routes,
notifications on answered/failed/capped, CORS for Capacitor); PWA service worker with push +
click handlers and the Settings toggle; Capacitor 8 project in `apps/mobile` with
`ShareReceiverActivity` and `Pairing` (Kotlin), pairing screen with server URL, pending-share
replay, FCM registration and notification deep links in `apps/web/src/native.ts`.
Verified on a Galaxy S25 FE (2026-09-03) and, for pairing plus FCM delivery, on a Pixel 4 XL over `adb reverse` (2026-09-04) and, for notification tap-to-open with the app killed, on an API 36 emulator (2026-09-06): pairing (code and QR URL), share sheet for URL and
text shares, failure toast + retry, unpaired share → pair → replay, no-FCM refusal in Settings
(details in [android-share.md](channels/android-share.md)). Firebase project provisioned from
the CLI ([DEPLOYMENT.md](DEPLOYMENT.md)), server boots `push: webpush+fcm`, APK carries
`google-services.json`. Verified later the same day over the tailnet (Tailscale on the phone):
FCM notifications arrive with the app killed and deep-link to the chat; pairing by QR URL
against the `ts.net` hostname; real shares from Chrome, the Reddit app (the Reddit app short
link needed a resolver + an Atom fallback in the extractor) and the Instagram app (reel link,
answered with a notification). M2 acceptance is complete. The offline queue for the share
sheet (WorkManager + `clientId` replay on the server) shipped 2026-09-06.

- Capacitor project builds a debug APK; QR pairing stores server URL + device token.
- `ShareReceiverActivity` receives `text/plain` from Instagram, Reddit, Chrome, YouTube; shows
  the compact sheet; posts to `/api/ingest`; never boots the WebView.
- Web Push (VAPID) and FCM both deliver a notification that deep-links to the chat when the app
  is killed.
- Mode chips (Auto / Quick / Standard / Deep) honoured end to end.

## M3 — Media pipeline

Status: **live-verified 2026-09-03** on YouTube (quick run, 73 s end to end: yt-dlp download,
captions, 2 scene frames, RapidOCR, 2 cloud frame descriptions in 9 s, classify, agent answer with
claims table, Markdown export, $0.09) and on Instagram (public reel, page-level + media). The
mlx-whisper path was exercised on the same clip's audio (`whisper-small-mlx`, 2 s warm, ~15 s
first-time model download). The first live run timed out because one-shot brain calls did not
pin the model (fixed in `94c26a1`). Reddit video live-verified 2026-09-06 (r/oddlysatisfying
resin turtle: v.redd.it download through yt-dlp on the remote worker, 4 frames, OCR, cloud
frame descriptions, Atom-feed comments after a rate-limit wait, quick answer $0.08). Caption-less
video live-verified 2026-09-06: a narrated clip with no subtitle track uploaded through
`POST /api/ingest/upload` was transcribed by `faster-whisper small` on the remote Fedora worker
(transcript word-perfect, 2 frames, OCR, cloud frame descriptions, quick answer $0.008), and the
music-only Reddit clip now ends in "No speech detected; transcription skipped." instead of a
filler-only caption track. M3 acceptance is complete.

- Worker protocol (JSON-lines over stdio) implemented; server restarts a crashed worker.
- Instagram reel / YouTube / Reddit video: download, transcript (mlx-whisper on Apple Silicon,
  faster-whisper on Linux), scene-change frames, RapidOCR, cloud frame descriptions via the
  brain; local VLM behind `DOUBLETAKE_VISION=local`.
- Comments fetched for Reddit (server extractor) and YouTube (worker); per-mode caps respected;
  extraction budget per mode.
- Untrusted wrappers applied to every extraction; a fixture with an injected instruction is
  ignored by the brain in tests.
- Photo and video uploads from the share sheets ([ADR 0029](adr/0029-media-uploads.md)):
  `POST /api/ingest/upload` streams the file into `media/<item_id>/`, the worker runs the same
  pipeline on it (`hints.local_path`, pushed to a remote worker with `PUT /files`), the Android
  sheet uploads `EXTRA_STREAM` and queues a private copy when offline, the chat shows the photo
  or a frame as the share card. Covered by server, remote-client and worker tests; verified live
  on the API 36 emulator from Google Photos (2026-09-06).

## M4 — Instagram channel

- Meta app in Live mode; webhook verified with `X-Hub-Signature-256`; events deduped.
- DM share: media downloaded from the CDN URL immediately; note = message text; `love`
  reaction sent on completion.
- Comment @mention: `focus` derived from whether the mention comment has a parent; thread
  fetched fully; nothing posted publicly.
- Token refresh job; connect/disconnect flow in settings.
- **Verify or refute**: mention webhook under Standard Access. If it does not fire, ship the
  polling fallback and document the limitation prominently.
- Status 2026-09-03: **code complete** ([ADR 0018](adr/0018-instagram-channel-and-keyfile-secrets.md);
  channel module, webhook + host guard, OAuth connect, refresh job, polling fallback, Graph
  extractions, DM reaction; 19 tests against a fake Graph client). **Live verification pending**
  (needs a Meta app, shadow Business account and tunnel; checklist in the
  [guide](channels/instagram-setup.md#6-live-verification-checklist-m4-acceptance)). Settings
  card for connect/status/poll/refresh/disconnect shipped.

## M5 — More brains — done 2026-09-04 (all six adapters/presets verified live)

- ✅ `headless-cli` adapter with presets for `claude -p`, Codex, Gemini CLI, OpenCode, Hermes
  (unit-tested with a fake `spawn`; all five run live with resume through the local router,
  2026-09-04: codex-cli 0.153.4, Gemini CLI 0.58.0, OpenCode 1.18.29, Hermes 0.21.0).
- ✅ `openai-compatible` adapter with our tool loop (web_search via SearXNG/Brave/Tavily,
  web_fetch, read_file, list_dir, write_sandbox_file) and self-managed conversation storage
  (`apps/server/src/brains/{openai-compatible.ts,tools/}`; unit-tested against a fake endpoint
  and run live against 9Router's OpenAI endpoint with tool calls + follow-up).
- ✅ Per-mode adapter override (`DOUBLETAKE_BRAIN_QUICK/STANDARD/DEEP=adapter[@model]`, runs
  rebound after classification, follow-ups pinned to the session's adapter) and per-adapter
  healthchecks in `GET /api/status` + Settings → Server. Per-run override from the **Research
  this** menu (Brain selector → `adapter`/`model` pin) shipped 2026-09-06.

## M6 — Search, tags, collections

- ✅ FTS5 over title, note, transcript, OCR, answers, entities; search box + tag chips in the
  chat list (`GET /api/chats?q=&tag=`, `GET /api/tags`).
- ✅ Auto tags from the run's `tags[]`; manual tags (`POST/DELETE /api/chats/:id/tags`) editable
  from the chat header.
- ✅ Auto collections per category and entity kind seeded at boot; manual collections and
  saved searches (`/api/collections`, `?collection=` filter, chip row + picker in the PWA).
- ✅ Entity views per kind (`/entities/<kind>`, `GET /api/entities?kind=`): places with map
  links, recipes with ingredients, products with price and link, tools with install line.
- ✅ Transcript, OCR, frame descriptions, caption, comments and page text visible in the
  **Sources** panel of the chat view (`extractions[]` on `GET /api/chats/:id`).
- ✅ Re-export on edit; frontmatter stable (tags slugified + sorted), entities as frontmatter
  arrays (`places:`, `recipes:`, `products:`, `tools:`, `people:`).

## M7 — Soft Paper, every screen (ADR 0034) — done 2026-11-28

- ✅ Tokens, one typeface (Figtree for UI and prose, JetBrains Mono for meta) and the margin rail
  removed; `scripts/check-tokens.mjs` and the mobile audit stay green through the change.
- ✅ The answer page rebuilt: source line, title, prose with `[[n]]` evidence marks, a printed
  Claims report and Sources report, one detail row into a Sheet for Things and runs.
- ✅ Every other screen on the same scale: Inbox, Library as a hub with Things and Collections,
  To do, entity views, map, Map of everything, Compose, Settings and its sections, Welcome and
  Login. Per-screen specs under `design-system/doubletake/pages/`.
- ✅ `design-lab/` retired; the fixture-served build plus the Playwright suite is how a change is
  looked at.
- ✅ Contrast swept over nine routes in both themes. It found three failures, all on paper chat
  chips, and fixed them by splitting colour into a fill (`--ok/--warn/--err`) and an ink
  (`--ok-ink/-warn-ink/-err-ink`) rather than darkening the fills that dots and charts use.
  Re-swept: no low-contrast text runs left.
- ✅ The dark half of both visual gates actually renders ink. The suite and the mobile audit both
  drove `colorScheme` alone, which does nothing when paper is the app's default, so all six
  `phone-dark` baselines were copies of their light twins and the audit checked paper twice.
  Both now seed the appearance and assert `--bg` matches the theme under test.
- ✅ Focus ring audited. The search fields and the chat composer suppressed their own ring and
  leaned on a `--border` to `--border-strong` recolour (1.3:1, invisible). Their wrappers now
  take the global ring, and `audit:focus` walks nine routes in both themes so a control with no
  visible cue fails CI.
- ✅ Motion preference checked by script. The `.status` pulse ignored the in-app Appearance
  switch, and `.atab.live::after` pulsed forever under `reduce`; `scripts/check-motion.mjs` now
  fails `pnpm check` unless every animated selector is switched off by both the OS setting and
  the in-app override.
- ✅ Nested radii follow the concentric rule, `innerR = outerR - (border + gap)`. `audit:radius`
  measures all four corners on ten routes at both widths and themes. It found the segmented
  control's label at 10 px inside a 5 px inset and fixed it to 8; a first version that measured
  only the top-left corner examined exactly one pair and was discarded.
- Acceptance: `pnpm check` and `python3 scripts/check-links.py` green, `audit:mobile` reports zero
  findings at 320 and 390 px in both themes, snapshots re-recorded on Linux CI, no second
  typeface or preview harness left in the tree.

## M8 — The page is the answer (ADR 0037) — in progress

- ✅ A research answer carries its own `title`, and the worker writes it onto the item when
  the run finishes; the extractor's caption survives only as the Original post drawer.
- ✅ Claims, Sources and Original post are closed drawers; each summary line carries the tally
  so nothing is hidden past the point of deciding whether to open it.
- ✅ An evidence mark opens the drawer its claim is in, scrolls to the row and flashes it.
- ✅ Tables and code wider than the column mask their right edge and show "scroll →" until the
  end of the run, in both themes; the region is a tab stop.
- ✅ The mobile and focus audits open closed `<details>` before measuring, so a control inside
  a drawer can no longer pass by being invisible.
- ✅ The asking screen's width (`viewport { width }`) rides ingest, follow-ups and re-runs into
  the brief when it is under 700 px, and the framing asks for blocks that fit a phone column.
- ⬜ Re-record the two chat baselines in CI.

## Later (not scheduled)

~~Telegram and ntfy notification channels~~ (done 2026-09-04, [ADR 0019](adr/0019-owner-notification-channels.md)) · ~~iOS share extension~~ (done 2026-09-04, photo/video upload 2026-09-06, simulator-verified, [ADR 0027](adr/0027-ios-share-extension.md); **unverified** on a device) · ~~tailscale multi-device
(worker on another machine, shared data dir)~~ (done 2026-09-04, [ADR 0026](adr/0026-remote-media-worker.md)) · ~~MCP server exposing the library to other
agents~~ (done 2026-09-04, [ADR 0023](adr/0023-mcp-server.md)) · ~~Karakeep / Memos import and export~~ (done 2026-09-04, [ADR 0024](adr/0024-karakeep-memos-interchange.md)) · ~~shareable read-only collection pages (SaveToList's
shared lists)~~ (done 2026-09-04, [ADR 0025](adr/0025-shareable-collection-pages.md)) · ~~cross-library chat ("what did I save about ski wax?") over FTS, Recall-style~~ (done 2026-09-04, [ADR 0021](adr/0021-cross-library-chat.md)) ·
~~map view over place entities~~ (done 2026-09-04, [ADR 0022](adr/0022-map-view-place-geocoding.md)) · ~~digest notifications (batch quiet-hours pushes)~~ (done 2026-09-04, [ADR 0020](adr/0020-quiet-hours-digest.md)).

Hosted bring-your-own-key service (accounts, per-user BYOK with spend caps, Postgres tenancy
behind `DOUBLETAKE_HOSTED=1`): researched and deferred 2026-09-04 for cost reasons
([ADR 0028](adr/0028-hosted-service-deferred.md)); **revived 2026-10-10**
([ADR 0032](adr/0032-hosted-mode.md)); design and milestones live in the private
`roowus/doubletake-cloud`. Self-hosting remains unchanged and is the product this repo ships.
