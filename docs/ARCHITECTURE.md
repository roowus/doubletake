# Doubletake architecture

Living document. Every behavioural change updates this file in the same commit (see
`CLAUDE.md`). Decisions are recorded as [ADRs](adr/README.md); this document describes the
current state that results from them.

## 1. Purpose

Turn "I saw something while scrolling" into a researched, personalised answer delivered
asynchronously by push notification, with a per-item chat for follow-ups. One owner per
instance, self-hosted on the owner's daily laptop.


### Where this sits

Surveyed 2026-09-03 against 31 products. Capture bots (SaveToList) extract into lists but
never research; summarisers (SuperBrain, reel-summary apps) stop at a transcript; archives
(Karakeep, Raindrop, Readwise) keep things findable but not answered; Recall has library chat
but no reels and no local files. Doubletake sells **the answer**, keeps SaveToList-style
structured extraction as a by-product of every run, treats the comment thread as a first-class
object, reads the owner's files, and integrates with archives (Markdown export, an MCP server for
other agents, Karakeep and Memos import/export) rather than replacing them. The share sheet is the primary
channel; the Instagram bot is optional and documented as fragile.

## 2. Decisions table

| Area | Decision | ADR |
|---|---|---|
| Stack | TypeScript/Node server (Fastify) + Python media worker (uv), pnpm monorepo | [0001](adr/0001-monorepo-ts-server-python-worker.md) |
| Storage | SQLite in one data dir (`~/.doubletake`): DB, media blobs, logs; FTS5 | [0002](adr/0002-sqlite-single-data-dir.md) |
| Brain | Pluggable `BrainAdapter`; v1 adapters: Claude Agent SDK (default), headless CLI, OpenAI/Anthropic-compatible API with built-in tool loop | [0003](adr/0003-brain-adapter-interface.md) |
| Modes | Quick / Standard / Deep, auto-picked from note keywords + cheap classifier, overridable | [0004](adr/0004-research-modes.md) |
| Content safety | Scraped content wrapped and labelled untrusted; file reads = home dir minus deny list; writes = notes dir only; no shell | [0005](adr/0005-untrusted-content-and-file-policy.md) |
| Instagram | Official "Instagram API with Instagram Login" on a shadow Business account; DM share + comment @mention; mention semantics set `focus`; bot silent in comments; Graph data enters as extractions + media hints, raw-body HMAC, host confinement, polling fallback | [0006](adr/0006-instagram-official-api-and-mention-semantics.md), [0018](adr/0018-instagram-channel-and-keyfile-secrets.md) |
| Mobile | One PWA; Android via Capacitor with a custom translucent share activity; iOS via the same wrapper plus a native Share Extension (App Group bridge, no push, **unverified**); desktop = installed PWA; Windows lower priority | [0007](adr/0007-capacitor-and-custom-share-activity.md), [0027](adr/0027-ios-share-extension.md) |
| Notifications | Web Push (VAPID) + Android FCM per device + IG reaction on the source DM; ntfy and Telegram as owner-level broadcasters configured in `.env`; owner-set quiet hours park notifications and send one digest | [0008](adr/0008-notifications.md), [0019](adr/0019-owner-notification-channels.md), [0020](adr/0020-quiet-hours-digest.md) |
| Push keys | VAPID pair auto-generated into `settings` unless env-provided; FCM HTTP v1 with a hand-rolled service-account JWT; `gone` prunes, 8 failures prune | [0016](adr/0016-push-keys-and-fcm-http-v1.md) |
| Network | Bind loopback; Tailscale serve by default; Cloudflare Tunnel or Tailscale Funnel only for the IG webhook path | [0009](adr/0009-networking.md) |
| Auth | Owner password at setup + long-lived per-device tokens via QR pairing | [0010](adr/0010-auth-owner-password-device-tokens.md) |
| Knowledge | Markdown export of every finished chat into `~/Doubletake`; FTS5 search; auto tags and collections; cross-library questions answered by the brain from FTS-retrieved chats; a saved list ("To do") of things and tasks picked out of answers | [0011](adr/0011-markdown-export-fts-tags.md), [0021](adr/0021-cross-library-chat.md), [0031](adr/0031-todo-list.md) |
| Integrations | Other agents read and feed the library over MCP: stateless Streamable HTTP at `/mcp` behind the device-token gate, read tools mirror the REST library routes, extractions stay `<untrusted>`-wrapped, writes only enqueue runs. Karakeep and Memos interchange as files: export in their shapes, import a Karakeep file as `import`-channel items, no runs unless asked | [0023](adr/0023-mcp-server.md), [0024](adr/0024-karakeep-memos-interchange.md) |
| Sharing | A manual list or saved search can be shared as a read-only page at `/s/<token>` (token = credential, script-free HTML, first answers only, never notes or extractions); links stay on the tailnet unless `DOUBLETAKE_SHARE_PUBLIC=on` | [0025](adr/0025-shareable-collection-pages.md) |
| Multi-device | The media worker can run on another tailnet machine: same protocol over HTTP with a bearer token, server mirrors assets and frames into its own data dir (or trusts a shared filesystem path); database, brain, queue and vault never leave the server | [0026](adr/0026-remote-media-worker.md) |
| Uploads | Photos and videos shared as files go to `POST /api/ingest/upload` (raw body, metadata in headers, 500 MiB cap) and become a `text` item with an `upload` media asset that the worker processes in place (`hints.local_path`, pushed to a remote worker with `PUT /files`); the Android sheet copies the file into private storage when queuing offline | [0029](adr/0029-media-uploads.md) |
| Clients | One Vite/React PWA in the "Soft Paper" design system (paper default / ink dark, one typeface: bundled Figtree, JetBrains Mono for meta only); four-tab shell Inbox / Library / Add / Settings; `@base-ui/react` is the only component dependency; the answer page is source line, a brain-written title, prose with `[[n]]` evidence marks, then closed Claims, Sources and Original-post drawers with their counts on the summary line; ```chart, ```mermaid and ```svg blocks render inline; a block wider than the column fades at its right edge and says "scroll →"; Playwright visual regression in CI | [0034](adr/0034-soft-paper-and-one-typeface.md), [0037](adr/0037-answer-page-disclosure-and-title.md) |
| Structure | Every run also extracts a category and typed entities (places, recipes, products, tools, tips); collections are automatic per category and entity kind; places are geocoded (brain coordinates first, else a Nominatim-compatible geocoder, cached) and shown on a Leaflet map | [0014](adr/0014-structured-extraction-and-categories.md), [0022](adr/0022-map-view-place-geocoding.md) |
| Platforms | Server-side extractor registry, one file per platform, `web` fallback; v1: Instagram, TikTok, YouTube + Shorts, X, Reddit, AI-chat shares | [0015](adr/0015-platform-extractor-registry.md) |
| Cost | Daily spend cap; runs queue as `capped` when hit; per-run cost shown in chat | [0012](adr/0012-cost-cap.md) |
| License | AGPL-3.0, public repo from day one | [0013](adr/0013-agpl-public.md) |

## 3. System shape

```
 phone share sheet ─┐
 in-app compose ────┤            ┌──────────────── Doubletake server (Node/TS, Fastify) ───────────────┐
 IG DM / @mention ──┤  HTTPS     │ channels/  → ingest → queue (SQLite-backed) → runs → brains/        │
   (Meta webhook) ──┴──────────▶ │     ▲                        │                 │                    │
                                 │     │                        ▼                 ▼                    │
                    push (FCM /  │ auth/devices        media worker (Python, uv)  notify/ (webpush,    │
                    Web Push) ◀──┤                     yt-dlp · ffmpeg · whisper  fcm, ntfy, telegram) │
                                 │                     · OCR · frame sampling                          │
                                 │ SQLite (~/.doubletake/doubletake.db) + blobs + FTS5 + md export     │
                                 └────────────────────────────────────────────────────────────────────┘
 PWA (Vite + React) ◀── same origin: /api + WebSocket for live run events; installed on desktop,
                        wrapped by Capacitor on Android (share-target activity + FCM) and iOS
                        (Share Extension, no push)
```

- **One process by default.** The server hosts the API, serves the built PWA, runs the queue
  worker, and spawns the Python media worker lazily as a long-lived child speaking JSON-lines
  over stdio ([Media pipeline](MEDIA-PIPELINE.md), [ADR 0017](adr/0017-media-worker-process-and-vision-via-brain.md)).
  A crashed worker is respawned and the request retried once; a failed media stage degrades
  the run to page-level extraction with a warning. `DOUBLETAKE_WORKER_URL` points at
  `doubletake-media serve` on another tailnet machine instead: same protocol over HTTP with a
  bearer token, results mirrored into the server's data dir ([ADR 0026](adr/0026-remote-media-worker.md),
  [Deployment](DEPLOYMENT.md#media-worker-on-another-machine)).
- **Reachability.** Binds `127.0.0.1`. `tailscale serve` gives HTTPS on the tailnet for
  clients. Only `/webhooks/instagram` is reachable from the public internet, through
  Cloudflare Tunnel or Tailscale Funnel; the server refuses every other route when the request
  arrives with the public hostname ([Deployment](DEPLOYMENT.md)).

## 4. Repository layout

```
apps/server       Fastify + TS: api/ (REST + WebSocket), auth/, brains/ (adapters, prompts,
                  tools), config/, db/ (drizzle + migrations, repo), export/ (Markdown),
                  extract/ (platform extractor registry + HTTP with SSRF guard), ingest/
                  (normalise + classify), media/ (worker client + stage), notify/ (push),
                  queue/ (worker), channels/instagram/ (Graph client + channel), secrets/ (SecretBox),
                  mcp/ (library tools for other agents over Streamable HTTP), library/
                  (collections, cross-library ask, Karakeep/Memos interchange)
apps/web          Vite + React PWA: chats, chat view, compose, settings, pairing, service worker,
                  native.ts (Capacitor glue: hosted/self-hosted entry URL, Preferences mirror,
                  FCM, deep links)
apps/mobile       Capacitor 8 Android: ShareReceiverActivity + Pairing (Kotlin); iOS: App +
                  ShareExtension targets, Pairing (Swift), committed Xcode project
packages/shared   zod schemas + types (Item, Run, Message, events, API DTOs, untrusted wrappers)
packages/brain-sdk BrainAdapter interface, ToolPolicy, contract test harness
workers/media     Python 3.12 (uv): download, transcribe, OCR, frames, comments
docs/             this file, adr/, guides
design-system/    doubletake/MASTER.md: PWA experience principles, tokens, component rules;
                  doubletake/tokens.json: generated mirror of the stylesheet tokens
scripts/          doctor.sh, dev.sh, install-service.sh, check-links.py, check-tokens.mjs,
                  check-motion.mjs, build-icons.mjs
```

Toolchain: Node 22, pnpm 10, TypeScript 5 strict, Fastify 5, drizzle-orm + better-sqlite3
(WAL), zod, vitest, biome; Vite, React 19, vite-plugin-pwa; Capacitor 8 (Android: Java 21, SDK 36; iOS: Xcode 26, iOS 15+);
Python 3.12, uv,
ruff, pytest.

## 5. Domain model (summary)

Full column-level detail in [DATA-MODEL.md](DATA-MODEL.md).

- **item**: one share. Has `platform`, `channel`, `note`, `focus` (`whole` | `comments` |
  `thread:<comment_id>`), requested and effective `mode`, `status`.
- **media_asset** and **extraction**: what was downloaded and what text was derived from it
  (transcript, OCR, frame descriptions, caption, comments, page text, thread).
- **chat** (1:1 with item in v1) and **message**s.
- **run**: one brain execution with mode, adapter, model, status, cost, tokens; **run_event**s
  stream its steps to the UI.
- **artifact**: files the brain wrote into the notes dir during a run.
- **entity**: a typed thing extracted from the item (place, recipe, product, tool, tip, …) with
  a free-form attribute map; items also carry one `category`.
- **todo**: one entry on the owner's saved list ([ADR 0031](adr/0031-todo-list.md)): a
  snapshot of an entity (a place to visit, a tool to install) or a free-text task, with an
  optional note, a link back to the chat it came from and a `done_at` tick. Snapshots, not
  entity references, because re-runs replace entities.
- **tag**, **collection**, **device**, **push_subscription**, **ig_account**, **ig_event**,
  **cost_ledger**, **settings**, and the `items_fts` FTS5 index.

## 6. Ingest and research pipeline

1. **Receive.** A channel handler normalises its input to `IngestRequest { url?, text?, note?,
   channel, focus, modeHint?, adapter?, model?, ig? }` (`adapter`/`model` pin the run to one
   configured brain instead of the mode binding, exactly like the research route). Dedupe on `canonical_url + focus` within 24 h: a re-share
   starts a new run on the existing chat instead of a new item. Create `item`, `chat`,
   `run(queued)`; reply `202` immediately. A photo or video shared as a file (no URL) arrives
   on `POST /api/ingest/upload` instead: the body is streamed into `media/<item_id>/` under a
   500 MiB cap, the item is a `text`-platform item whose `media_assets` row has
   `source: upload`, and the same `clientId` replay applies ([ADR 0029](adr/0029-media-uploads.md)). Only the IG channel sends an immediate
   acknowledgement: a `love` reaction on the DM the moment the share is accepted, so the owner
   knows it was picked up before any research has run (nothing public for mentions); the share
   sheet already shows its own toast.
2. **Pick a mode.** Keyword rules on the note first (`quick`, `tl;dr`, `is this true`,
   `deep dive`, `compare`, `research`), else one cheap classifier call through the configured
   brain returning `{ mode, question_type, needs_comments }`; default Standard
   ([Research modes](RESEARCH-MODES.md)).
3. **Extract.** Two layers. The **platform extractor registry** in
   `apps/server/src/extract/` (TypeScript, runs in the server, [ADR 0015](adr/0015-platform-extractor-registry.md))
   recognises the URL, canonicalises it (tracking params stripped, short links resolved) and
   pulls whatever text is reachable without media: captions via oEmbed or Open Graph, Reddit's
   `.json` view, readable page text. Supported today: Instagram, TikTok, YouTube (incl. Shorts),
   X/Twitter, Reddit, AI-chat share links, generic web. Adding a platform is one file plus one
   registry line ([how-to](MEDIA-PIPELINE.md#adding-a-platform)). For Instagram, TikTok, YouTube,
   X and Reddit the **media worker** then adds, with per-mode budgets: download (CDN URL from
   the IG webhook first, yt-dlp second, cookies opt-in third), transcription (mlx-whisper /
   faster-whisper, captions preferred), scene-change frame sampling, OCR (RapidOCR, Tesseract
   fallback), frame descriptions (the brain's `describeImages` by default, local VLM opt-in),
   comments (Reddit JSON, yt-dlp; IG Graph API with M4). An uploaded file skips download: the
   worker gets `hints.local_path` (pushed with `PUT /files` when the worker is remote) and runs
   transcription, frames, OCR and descriptions on it; the `upload` row survives re-extraction.
   Every extraction is stored and enters the brief only as an untrusted block. With `focus = thread:<id>` the whole
   thread is fetched and marked primary; the rest of the comments are a sample.
4. **Research.** Build a `ResearchBrief`: system framing, untrusted content blocks, the owner's
   note, focus instructions, mode budget, tool policy, and, when the asking screen was narrow, its
   width in CSS pixels. The adapter runs it, streaming
   `run_events`. Output = Markdown answer plus, when the question type calls for it, a
   structured `Answer { title?, summary, category, entities[], claims[], recommendations[], tags[] }`.
   Entities are always extracted, even in `save_for_later`, so a run with no question still
   files the thing it saw into the right collection ([ADR 0014](adr/0014-structured-extraction-and-categories.md)).
   `title` is the page's headline and overwrites the item's placeholder caption when a research
   run finishes ([ADR 0037](adr/0037-answer-page-disclosure-and-title.md)).
   The framing also asks for judgement, not just facts: when the shared thing proposes a method,
   tool, purchase or decision, the answer carries a short "Worth it?" paragraph on practicality,
   necessity, cost and named alternatives.
5. **Finish.** Store the message, bump `unread_count`, export
   `~/Doubletake/<yyyy>/<yyyy-mm-dd> <slug>.md` with frontmatter, send Web Push + FCM (the
   IG DM was already hearted on receipt; the finished answer travels by push only), write
   `cost_ledger`.
6. **Follow-up.** Default = cheap turn: same adapter, resume the session when the adapter can,
   `maxTurns` 1–3, no extraction, but two searches and two fetches so an unrecognised term is
   looked up rather than declared unknown (the prompt forbids "I don't know what X is" while a
   search tool is available, in runs and follow-ups alike). Escalate to a full run (Standard or Deep) when the owner taps
   **Research this** or the model returns `escalate: { mode, reason }`; the session is resumed
   so prior context carries. A model-suggested escalation is surfaced as a status message, never
   started automatically, and is dropped when it does not point at a strictly higher mode or its
   own reason says no more research is needed (models misuse the field that way).

## 7. Brains

Interface, adapters, and configuration are specified in [BRAIN-ADAPTERS.md](BRAIN-ADAPTERS.md).
Key properties: every adapter reports `capabilities()` (resume, vision, streaming, cost
reporting, how tools are provided); tool policy is enforced by code on our side for the Agent
SDK (`canUseTool`) and the API adapter (our loop in `brains/tools/`, which only declares the
tools the policy allows and refuses everything else), and by a sandboxed working directory plus
preamble for external CLI harnesses; the default adapter can be overridden per mode and per run.
Shipped: `claude-agent-sdk`, `openai-compatible` (self-managed JSON sessions under
`<dataDir>/sessions/`), `headless-cli` (any CLI harness as a child process in a per-run sandbox
cwd under `<dataDir>/runs/`, reused on resume because Gemini CLI and OpenCode scope sessions to
the cwd; presets for Claude Code, Codex, Gemini CLI, OpenCode, Hermes, all verified live; tool
policy as a text preamble only). `DOUBLETAKE_BRAIN_<MODE>=adapter[@model]` binds a mode to another adapter: research runs
are rebound after classification (unless the user pinned an adapter from the **Research this**
menu, see [BRAIN-ADAPTERS.md](BRAIN-ADAPTERS.md)), follow-ups stay on the adapter that owns the
chat's session, classification always uses the default adapter. `GET /api/status` carries cached healthchecks for
every configured adapter and Settings shows them ([guide](BRAIN-ADAPTERS.md#selection)).

## 8. Channels

- **Android share sheet** ([guide](channels/android-share.md)): translucent native activity,
  compact sheet with URL preview, note, mode chips; posts to `/api/ingest` with whichever
  session the app holds — the hosted account's `dth_` token or a paired device token — and
  finishes without booting the WebView. The WebView writes both into Capacitor Preferences
  (`doubletake.hosted` + `doubletake.hostedToken`, `doubletake.serverUrl` + `doubletake.token`);
  the sheet copies that group into its own storage on first use (`Pairing.SHARE_GROUP`, so it
  stays inside the app-private dir rather than world-readable), prefers the explicit
  self-hosted pairing, and re-reads it on the next share after a sign-out. Nobody signed in:
  the sheet says "Sign in to Doubletake to save this", parks the share in
  `doubletake.pendingShare` and opens the app. A shared photo or video (`EXTRA_STREAM`) is streamed
  to `/api/ingest/upload` from the content URI; of several files only the first is sent. When
  the server is unreachable the body is parked in a WorkManager-drained offline queue and
  delivered later (files are copied into app-private storage first, since the URI grant dies
  with the sheet); each share carries a `clientId` so the server replays, rather than repeats,
  a retry whose first response was lost. Finished, failed and capped runs push a notification
  (`NotificationHub`, [ADR 0016](adr/0016-push-keys-and-fcm-http-v1.md)) to every subscribed
  device: FCM for the Android app (the token is first posted from Settings → Notifications and
  re-posted on every sign-in while permission is granted, so a revoked-then-re-paired device is
  not silently dropped), Web Push for installed PWAs. Owner-level channels (ntfy
  topic, Telegram chat; [ADR 0019](adr/0019-owner-notification-channels.md)) are configured
  in `.env` and receive every notification too.
- **iOS share extension** ([guide](channels/ios-share.md),
  [ADR 0027](adr/0027-ios-share-extension.md); simulator-verified, **unverified** on a device): native
  `ShareExtension` target with the same card (URL or text preview, note, mode chips) posting to
  `/api/ingest` as `channel=ios_share`; media-only shares stream the file to
  `/api/ingest/upload` with the same `X-Doubletake-*` headers as Android. The extension cannot read Capacitor Preferences, so
  `SceneDelegate` mirrors the server URL and token into the App Group
  `group.com.roowus.doubletake`; when unpaired the extension stashes the share there and opens
  `doubletake://share`, which the app replays into `/share` after pairing. No push on iOS in
  v1 (no APNs); Settings points at ntfy/Telegram.
- **In-app compose**: URL or free text plus note and mode.
- **Library chat** (`channel=library`, [ADR 0021](adr/0021-cross-library-chat.md)): a question
  about everything already saved. `library/ask.ts` turns it into an FTS query (filler words
  dropped, remaining terms OR-ed, bm25 rank), renders up to 8 matching chats (note, source,
  tags, entities, latest answer, extracted text) as untrusted `library` blocks, stores them as
  `library-fts` extractions, and the brain answers with links back to each `/chat/<id>`. No
  classifier call; Quick unless the chip or note keywords say otherwise. Library chats are never
  retrieved for later library questions.
- **Instagram** ([guide](channels/instagram-setup.md), [ADR 0018](adr/0018-instagram-channel-and-keyfile-secrets.md)):
  DM share (reliable path) and comment @mention (top-level ⇒ `focus=comments`; reply inside a
  thread ⇒ `focus=thread:<parent_id>`). `InstagramChannel` verifies and deduplicates webhook
  deliveries, stores caption/comments/thread from the Graph API as `instagram-graph`
  extractions (merged into the brief as untrusted blocks), hands the CDN URL to the media stage
  via `mediaHints`, polls `/tags` every 2 min as a fallback for photo-tag mentions (comment
  comment mentions arrive by the subscribed `comments` webhook only — Test-verified 2026-09-07),
  refreshes the token every
  30 days and reacts `love` to the originating DM as soon as the share is accepted (the
  `onOutcome` worker hook stays wired but sends nothing). The bot never posts publicly.
  Enabled only when `IG_APP_ID` + `IG_APP_SECRET` are set; boot log prints `instagram: …`.
- **AI-chat share links** (Gemini, ChatGPT, Claude): treated as web pages with a dedicated
  readable-text extractor; no login.
- **Web Share Target** in the PWA manifest so an installed PWA can receive shares on
  Android/Chrome desktop without Capacitor.
- **Import** (`channel=import`, [ADR 0024](adr/0024-karakeep-memos-interchange.md)): a
  Karakeep export file posted to `/api/import/karakeep`. `library/interchange.ts` turns each
  bookmark into an item + chat with its original date, tags and manual lists (as manual
  collections), skips links already saved (canonical URL, all time) and indexes the note in
  FTS at once. No run is queued unless `?research=<mode>` is passed; imports are free by
  default. The same module renders the library as a Karakeep file and as Memos create bodies
  (`/api/export/karakeep`, `/api/export/memos`).

## 9. Clients

One PWA (`apps/web`, Vite + React, served by the server at `/` from `apps/web/dist`, or by
the Vite dev server with `/api` proxied). The same bundle is wrapped by Capacitor on phones
(`apps/mobile`), where it has **two entry points**: the hosted service (the default) and a
server of the owner's own. `nativeEntryUrl()` in `apps/web/src/native.ts` sends the Capacitor
WebView (origin `https://localhost` / `capacitor://localhost`) to `HOSTED_URL`
(`https://doubletake.gg`) unless `doubletake.serverUrl` names the origin it is already on; a
dev build pointed at a local server and the whole plain-web build are untouched. The hosted
sign-in therefore happens in the hosted shell, not in the bundle — which only renders the
self-hosted `Welcome` page, with its "Use my own server" path. Its visual language, "Soft Paper"
([ADR 0034](adr/0034-soft-paper-and-one-typeface.md), replacing the field-notebook palette of
[ADR 0030](adr/0030-field-notebook-ui-and-rich-answer-blocks.md)), is defined in
[`design-system/doubletake/MASTER.md`](../design-system/doubletake/MASTER.md) with one spec per
screen under [`design-system/doubletake/pages/`](../design-system/doubletake/pages/): experience
principles per moment (**Capture** = share sheet / compose, **Return** = the answer chat,
**Browse** = list, collections, entities, map), colour tokens (**paper** light by default,
**ink** dark via `prefers-color-scheme` or a `data-theme` attribute on `<html>`, contrast
checked), typography (**Figtree** for both the interface and answer prose, JetBrains Mono for
run meta and code — one family, no serif), a 4/8 px spacing rhythm, 44 px touch targets,
component rules and anti-patterns. The app is a four-tab shell (`components/Shell.tsx`):
**Inbox** `/`, **Library** `/library`, **Add** `/compose` and **Settings** `/settings`
(sections at `/settings/<section>`), drawn as a bottom tab bar on phones (56 px plus the safe
area; hidden on a chat page so the follow-up composer owns the bottom edge) and as a left rail
with the logo and the wordmark from 900 px, the content column capped at 760 px. The tab bar
paints `--bg` with no blur: it is fixed, and the translucent 82% treatment it used to share with
the desktop rail let row titles read through the tab labels on an Android WebView
([ADR 0036](adr/0036-radii-and-chrome-gates.md)). `navigateWithTransition()`
in `router.tsx` wraps a navigation in the View Transitions API when the browser has it and
motion is not reduced. Implementation
conventions that follow from it: all styling lives in `src/styles.css` as CSS custom
properties and small utility classes (`.page`, `.card`, `.stack`, `.row`, `.chips`, `.field`,
`.banner`, `.srow` settings rows), no inline `style=` in components; icons are an inline SVG
set (`components/Icon.tsx`, `platformIcon()` for platform marks), never emoji or arrow glyphs;
the logo is artwork rather than an icon, so it has its own component (`components/Logo.tsx`,
which reads `BRAND` from `packages/shared`) and its own master file, and is never redrawn inline
([ADR 0035](adr/0035-one-brand-mark.md));
every icon-only control has an `aria-label`; form inputs have visible labels and inline help;
feedback follows one rule: transient successes ("Link copied", "3 places located") are
toasts (`components/Toast.tsx`, Base UI `Toast` behind a module-level `toast(title, detail?)`,
the viewport mounted once in the shell, dismissable, auto-hiding), while errors stay **inline
where the action happened** as `.banner.error` or the settings `Note` with `role="alert"` and
keep the user's input; loading states are `components/Skeleton.tsx` (`ListSkeleton`, shimmering
rows with an `aria-busy` region and a visually hidden label, used by the inbox, library, entity
and chat lists) rather than spinners; empty states are the shared `.card quiet empty` block (one
glyph, a bold headline, one sentence saying what fills it and how) rather than a bare paragraph,
so an empty Inbox, To do list, entity kind or graph all read the same way; chips
never wrap mid-word and use `aria-pressed` / `aria-current` for state; motion respects
`prefers-reduced-motion`. Fonts are bundled, never fetched from a CDN: `src/fonts.css` declares
the latin subsets of Figtree and JetBrains Mono from `@fontsource-variable` (one family for both
the interface and the prose, ADR 0034) and the service worker precaches the `woff2` files with
the rest of the shell, so an installed app renders the same offline. `pnpm --filter @doubletake/web shots <dir>` (Playwright, Chromium)
screenshots every route of a running server at phone and desktop sizes in both colour schemes
for design review; `DOUBLETAKE_URL` and `DOUBLETAKE_TOKEN_FILE` point it at the server.

**Token enforcement** ([ADR 0033](adr/0033-design-token-enforcement.md)):
`scripts/check-tokens.mjs` runs inside `pnpm check` and the CI `typescript` job and fails on a
raw colour literal outside the three token blocks, on `[data-theme="ink"]` and the
`prefers-color-scheme: dark` block disagreeing on any property, on a `var(--x)` that nothing
declares (Capacitor's `--safe-area-*`, Base UI's JS-set properties and the tab indicator's
JS-set offsets are allow-listed by prefix), on `index.html`'s `theme-color` metas or
`appearance.ts`'s `CHROME_BG` drifting from `--bg`, and on a stale
`design-system/doubletake/tokens.json`. That file is generated (`node
scripts/check-tokens.mjs --write`), never edited: it mirrors every token in both themes for
tooling. A literal that must exist carries a `tokens-lint-ignore` comment with its reason, or
sits inside a `tokens-lint-ignore-start` / `-end` region.

**Motion enforcement.** `scripts/check-motion.mjs` (also in `pnpm check` and CI) parses
`styles.css` for every rule that sets `animation:` and requires a matching `animation: none`
under *both* switches: `@media (prefers-reduced-motion: reduce)` for the OS setting and
`:root[data-motion="reduce"]` for the in-app Appearance override. Transitions are out of scope
because the `--dur*` tokens collapse to 1ms globally. It earned its place immediately: three
animations honoured only one switch (`.status.*::before` had no in-app override,
`.atab.live::after` had neither and pulsed forever under `reduce`). There is no separate preview harness
any more: the built app served by `e2e/fixture-server.mjs` is what a change is looked at in, and
the Playwright suite below is what pins it (ADR 0034 retired `design-lab/`).

**Visual regression** (`apps/web/e2e/`, `pnpm --filter @doubletake/web e2e`): Playwright
(`@playwright/test`, `playwright.config.ts`) starts `e2e/fixture-server.mjs`, a dependency-free
`node:http` server that serves the built `dist/` and answers the `/api` routes the pages call
(chats, one rich chat, tags, collections, entities, status, devices, run events) from
hand-written fixtures; the chat is `apps/server/test/fixtures/rich-answer.md`, so the GFM
table, the ```chart bar chart and the ```mermaid flowchart are exercised end to end, including
the lazy Mermaid chunk and the SVG sanitizer. `visual.spec.ts` opens Inbox, the filter sheet,
Library (the hub: the To do row and the two doors), the chat with its printed evidence report
and detail sheet, Compose, Settings, Appearance and Welcome in three projects (phone 390×844
light and dark at 2×, desktop 1280×860 light), asserts the key content
is present, then `toHaveScreenshot` (`maxDiffPixelRatio: 0.01`, animations disabled). The
project's theme is seeded through the app's own stored appearance, never `colorScheme` alone:
paper is the default whatever the OS asks for (ADR 0034), so a dark context by itself renders
paper. Every open asserts `--bg` equals the project's theme, because the first cut of the suite
missed this and all six `phone-dark` baselines were byte-identical copies of their light twins.
Snapshots are rendered on Linux only (`ignoreSnapshots` elsewhere unless `E2E_SNAPSHOTS=1`),
committed under `e2e/__screenshots__/` and compared by the `web-visual` CI job; to re-record
them run the workflow by hand with `update_snapshots=true`, download the `web-snapshots`
artifact and commit it. A committed `*-phone-dark.png` that hashes equal to its light twin is a
bug in the suite, not a coincidence. Before the snapshots the same job runs
`pnpm --filter @doubletake/web audit:mobile` (`apps/web/scripts/audit-mobile.mjs`): Chromium at
320 and 390 wide in paper and ink over fourteen routes (seeded the same way, and it fails if a
route's `--bg` is not the theme under test), failing on horizontal scroll, a control under
40 px tall (44 px when the control draws its own tap ring) or 24 px wide, or text clipped with
no ellipsis (deliberate ellipsis is a note). A
control counts as 40 px if its own box, its wrapping row, or an absolutely-positioned `::before`
/ `::after` reaches that height, because an invisible pseudo-element is how this codebase gives
a small glyph a tap ring without moving it (`.thing-save`, the tag chips, `button.small`). Two
cases are exempt: a disabled control cannot be tapped, and a link inside a sentence is exempt
under WCAG 2.5.8, detected by a non-empty text node beside the link in its parent or
grandparent. The route list is the whole lesson: the first version visited eight routes, so the
32 px save button on a chat and the 36 px overflow menu on collections sat on pages it never
opened and it reported clean while they shipped. The 44 px ring floor came from the device, not
the gate: `inset` on an absolutely-positioned pseudo-element resolves against the *padding* box,
so a 1 px border eats 2 px of every ring, and four rings (`.tile-menu`, `button.small`, the chat
tag chips, `.entity .foot a`) topped out at 41 or 42 px while the old 40 px floor called them
clean. A second bug hid the first: the pseudo box helper returned `0` on one branch and `{h,w}`
on the other, so `Math.max` was `NaN` and the size test silently passed every element. The gate
now throws on a non-finite measurement rather than falling through. It
needs no Linux rendering, so it also catches a narrow-width break locally before a snapshot is
re-recorded. Next comes `pnpm --filter @doubletake/web audit:radius`
(`apps/web/scripts/audit-radius.mjs`): ten routes at 390 and 1280 in paper and ink, measuring
every rounded, painted box against the nearest rounded painted ancestor it actually sits in. A
nested pair reads clean only when the inner radius is the outer radius minus its inset, border
included (`childR = parentR - (border + gap)`); pills are exempt and pairs more than 12 px apart
are not a pair. The first version of this check measured only the top-left corner, so it examined
a single pair across all ten routes and still reported clean. Two real defects came out of the
corrected version: the segmented control's inner label was 10 px in a 12 px track (an inset of
4), and the chat-markdown chart legend dots were being rounded to 2 px against an 18 px card
they sit 13 px inside ([ADR 0036](adr/0036-radii-and-chrome-gates.md)). Next comes
`pnpm --filter @doubletake/web audit:focus`
(`apps/web/scripts/audit-focus.mjs`): nine authenticated routes in paper and ink, focusing every
control in document order and failing if neither it nor a wrapper within three levels draws an
outline or shadow. It exists because the search fields and the chat composer had swapped their
ring for a border recolour from `--border` to `--border-strong` (1.3:1 on paper), which is not a
focus indicator (WCAG 2.4.11 wants 3:1 against the unfocused state); the wrapper now takes the
global ring. On a failure the job uploads the Playwright report and traces. Two renderer bugs
this suite caught are now asserted: chart bars carry the `.bar` class that CSS colours by
series, and Mermaid is initialised with both the top-level and the `flowchart` `htmlLabels:
false`, because Mermaid 11 shape renderers read the top-level flag and otherwise emit node
labels as `<foreignObject>`, which the sanitizer strips.

Screens: **Library** (`pages/Library.tsx`) is a hub, not a list: the page title, a one-line
lede, the **To do** row, then two `.hub-card` doors, **Things** (`/library/things`,
`pages/Things.tsx`) and **Collections** (`/library/collections`, `pages/Collections.tsx`), so
neither half of the old single page buries the other (ADR 0034). **Things** is entity kinds and
the map as tiles with counts (the counts come from the seeded `entity:<kind>` auto collections,
so the page costs one request beyond the shell) plus **Map of everything**; zero-count kinds
stay visible but quiet. **Collections** holds the owner's manual lists and saved searches, then
the non-empty category collections as tiles, then every tag in use as an alphabetical list with
counts, with the **New collection** action on the **Yours** section header; each tile opens the
filtered inbox (`/?collection=`, `/?tag=`) or the entity view. The **To do** row (open count, the first few titles as a hint) that opens the
**saved list** `/todo` (`pages/Todo.tsx`, [ADR 0031](adr/0031-todo-list.md)): one row per
entry with a tick button, the kind glyph, the title linking out when the thing has a URL, the
note in the prose face, the attributes that matter for the kind, a link back to the source
chat, a Maps link for places and a remove button behind Confirm; done entries fold into a
collapsible **Done** section, and a **Task** button adds a free-text task
(`components/TaskForm.tsx`). Entries get onto the list from the answer page: every row in the
**Things** tab and every recommendation carries a bookmark button ("Save … to your list"),
and the header menu's **Add a task…** opens a sheet with the same form, linked to the chat. **Inbox**
(`pages/Inbox.tsx`): the page title, a single
search field over the FTS index whose **Ask** button turns the text into a `library` question
and opens its chat, and a funnel button at the field's right edge that opens the **Filter**
sheet (`components/Sheet.tsx`, a Base UI `Dialog` drawn as a bottom sheet on phones and a
centred dialog from 768 px: status, platform, collections and tags as pills in labelled
groups) with the active filter count as a small badge on the funnel. One removable **summary
chip** ("Places to visit · #ski · YouTube") sits under the field while filters are active. Tag
and collection filters go to the server (`GET /api/chats?q=&tag=&collection=`); platform and
status are applied client-side on the summaries. Filters live in the URL (`?tag=`,
`?collection=`, `?platform=`, `?status=`) so Library tiles and shared links land on a filtered
inbox. The list itself is split into an **Unread** section and the rest under mono uppercase
section labels, each row a 30 px glyph tile, the title at `--text-md`, a mono meta line
(status while a run is working or has failed, category, up to three tags in ochre) and the age
with an unread count. Collections are managed from the Collections page: each tile has an overflow menu
(`components/Menu.tsx`, Base UI Menu) with hide, **share** as a read-only page whose link is
copied to the clipboard ([ADR 0025](adr/0025-shareable-collection-pages.md)) and delete, the
latter behind an alert dialog (`components/Confirm.tsx`); the **New collection** form creates a
manual list or a saved search with a live match count.
The Things page also links to the
**entity views** `/entities/<kind>` (kind chips, a filter field, one card per entity with the
name, icon links to the web page and to Maps, attributes as a definition list and a footer
linking back to the chat it came from; places, recipes, products, tools, tips, media, people,
events) and to the **map** `/map` (Leaflet, lazy-loaded as its own chunk so it never sits in
the main bundle, over OpenStreetMap tiles fetched by the browser;
one circle marker per located place drawn in the accent colour through a CSS class, popup
linking to its chat, a collapsible list of unlocated places with a Maps search link and a
**Locate N more** backfill button, [ADR 0022](adr/0022-map-view-place-geocoding.md)); Leaflet's
own stylesheet arrives with the lazy chunk, so the theme overrides for controls, popups and
attribution are scoped under `.map` to win, and the ink theme darkens the OpenStreetMap tiles
with a CSS filter (`--map-filter`, `--map-sea`) instead of a second tile provider. The chat view is a **notebook page** about one shared thing, not a chat
transcript (`pages/Chat.tsx`, split into `components/ChatHeader.tsx`, `SourceLine.tsx`,
`Answer.tsx`, `AnswerTabs.tsx` and `FollowUp.tsx`): nothing sits in a bubble. The header is
back, the status badge and an overflow menu (Tags…, Collections…, Add a task…, **Research
again, deeper**), then one **source line** (platform glyph or 22 px thumbnail · host · date)
and the title in the prose face. The title is the brain's own headline for the answer, taken
from the optional `title` in its `answer` block and written onto the item when a research run
finishes (`[ADR 0037](adr/0037-answer-page-disclosure-and-title.md)`); the extractor's title is
the post's caption, which names the post rather than the answer, and it survives as the
**Original post** drawer's caption. The source line replaces the old clip card (ADR 0034): the
thumbnail is `item.preview` on `GET /api/chats/:id` and `GET /api/chats/:id/media/:mediaId`
serves it behind the same device-token gate, fetched with a bearer header into a blob URL so
the token never appears in an `src`; typed text and uploads without a host say "Shared photo
/ video". Turns then run down the page: the owner's note and follow-up questions are a dated
one-line label ("You wrote" / "You asked") over italic prose, and every answer is full-width
prose with no label and no rule beside it (Figtree, measure capped at 68 ch, GitHub-
flavoured Markdown via `react-markdown` + `remark-gfm`: tables with hairlines and a sticky
first column on phones, task lists, blockquotes set as margin notes, code on `--code-bg`; raw
HTML never renders). Three fenced blocks are drawn instead of shown as code
(`components/Markdown.tsx` detects the fence language): \`\`\`chart is a JSON spec validated by
`packages/shared/src/chart.ts` (bar / line / pie with ≤ 8 series × 60 points, or `stat` rows)
and drawn as themed SVG by `components/Chart.tsx` from the parsed numbers only — colours come
from the `--chart-1..8` tokens through class names, labels are React text, and the same data is
always emitted as a table (visually hidden, or shown in place of the picture when the spec fails
validation, together with the reason); \`\`\`mermaid is rendered by `components/Mermaid.tsx`,
which lazy-loads Mermaid as its own chunk on first use, initialises it once per theme at
`securityLevel: 'strict'` with HTML labels off and theme variables read from the CSS tokens,
and still passes the returned SVG through DOMPurify (`svg.ts` `cleanMermaidSvg`: styles kept,
scripts / handlers / links / images / remote `url()` and `@import` stripped) before insertion,
falling back to the source as a code block with Mermaid's first error line when it does not
parse; any block that can outrun the column — a table, a code sample — is wrapped by
`components/Wide.tsx`, which masks the child's own right edge and shows a "scroll →" chip
only while it actually overflows (so the hint never lies), and makes the region a tab stop so
it can be scrolled without a mouse; \`\`\`svg is a small diagram the brain drew itself, inlined only after the stricter
`cleanSvg` profile (no styles either). The system prompt documents all three and when to use
which (numbers → chart, structure → mermaid, spatial → svg) and forbids facts that live only
in a picture; it also tells the brain how wide the asking screen was. The item stores the
phone's CSS width, the brief carries it when it is under 700 px, and the framing asks for
tables that fit a phone column (bullets over three-column comparisons) rather than blocks the
reader has to scroll sideways (`apps/server/src/brains/prompts.ts`, `test/prompts.test.ts`, fixture
`test/fixtures/rich-answer.md` shared with the web render test). Inline evidence is **real
data, not client-side guessing**: the prompt tells the brain to write the claim's 1-based
index in double square brackets (`[[2]]`), and `Markdown.tsx` turns each mark into a `<sup
class="mark">` that links to `#claim-n`; a trailing literal `Sources: …` paragraph is dropped
because the report owns it. Under the prose everything that is evidence rather than answer
sits in three closed `<details>` **drawers** (`components/AnswerDrawers.tsx`, ADR 0037):
**Claims** (every claim with its verdict chip — `--ok/--warn/--err` for the tint,
`--ok-ink/--warn-ink/--err-ink` for the word, [ADR 0034](adr/0034-soft-paper-and-one-typeface.md)
— the hosts it was checked against, and, for any verdict that is not plainly true, the
one-line `reason` the brain gives), **Sources** (each distinct cited URL once with the claim
numbers that cite it) and **Original post** (the extraction the brain actually read — caption,
transcript, on-screen text, page text, frames, comments, thread — caption first). Each
summary line carries what is inside, so a closed page still says "1 supported · 1 contested ·
1 refuted", "2 cited" and "caption, transcript". An evidence mark in the prose opens the
drawer its claim lives in, scrolls to the row and flashes it (`Chat.tsx`; a real `:target`
cannot follow the click that opened the drawer). The brain is instructed to be blunt: state
the refutation in its own sentence, keep the claim with `verdict: false`, and say plainly
when nothing could be verified. The last row on the page is
a single **detail row** (`8 things · 3 claims · run 12 s · $0.04`) that opens a sheet
(`AnswerTabs.tsx`) with three tabs: **Things** (entities grouped by kind with their attributes
and links), **Sources** (the same extractions the Original post drawer shows, as raw text
flattened by `extract/flatten.ts`, with the tool and timestamp that produced each) and
**Run** (each run as a disclosure with its status, mode, duration
and cost, and the live or backfilled event timeline from
`GET /api/chats/:id/runs/:runId/events` and the `/api/events` WebSocket). While a run is live
skeleton lines stand in for the answer and a Cancel button sits above them. Tags and collections
are edited from bottom sheets opened by the tag chips or the overflow menu (`TagEditor.tsx`,
`CollectionPicker` from `pages/Entities.tsx`; every tag edit re-indexes FTS and re-exports the
Markdown note). The follow-up composer is a sticky bar at the foot of the page: a one-line
field that grows to six, Enter sends, and a compass opens the **Research this** menu
(Quick/Standard/Deep re-run with time hints plus a **Brain** selector when several adapters are
configured that pins the run). **Add** is a full-page compose (`pages/Compose.tsx`): a prose-face paste field
that becomes a question when the text is not a URL, a note field, the research mode as a
segmented control (`components/ModeControl.tsx`, radio group with the mode's hint and time
below) and a **Default brain** menu that pins the run to one adapter (sent as `adapter` on
`POST /api/ingest`) when several are configured; `/share` receives Web Share Target requests
into the same page. The **entity view** (`pages/Entities.tsx`, `/entities/<kind>`) lists one
kind with a count, a kind switcher and a filter field; cards show the attributes worth
surfacing per kind as a mono-labelled definition list and link back to their chat.
**Settings** (`pages/Settings.tsx` dispatching on the route) is a grouped settings list in the
iOS/Android idiom, not a column of cards: `pages/settings/SettingsIndex.tsx` shows a search
field over every row's label and hint, then groups (*Account and devices*, *Research*,
*Notifications and channels* covering both `notifications` and `instagram`, *Data*, *App*) whose
rows carry an icon, a label, a
hint, the current value on the right (paired device count, today's spend, push state, the
Instagram username, the theme) and a chevron into `/settings/<section>`. Each section is one
file under `pages/settings/` built from the primitives in `parts.tsx` (`SettingsPage`, `Group`,
`Row`, `Switch`, `Choice`): **devices** (this device, pairing code + QR, revoke, sign out),
**research** (adapter health and models, spend vs cap as a stat row with a meter, the three
modes explained), **notifications** (push on this device + test, server transports and
channels + test, quiet hours + digest flush), **instagram** (account state, poll / verify /
refresh / disconnect, recent events; the OAuth callback returns to
`/settings/instagram?ig=connected|error`), **data** (Karakeep and Memos export, Karakeep import
with an optional research mode, the notes folder), **appearance** and **about** (build version
from the `__DT_VERSION__` define in `vite.config.ts`, server URL, links to the docs and issues).
Destructive rows are red and confirmed through `components/Confirm.tsx`. Appearance is client
state only: `src/appearance.ts` stores `{ theme: system|paper|ink, prose: s|m|l, motion:
system|reduce }` under `localStorage['doubletake.appearance']`, applies it at boot in `main.tsx`
as `data-theme` / `data-prose` / `data-motion` attributes on `<html>` (the CSS tokens key off
them and `[data-motion="reduce"]` disables transitions like `prefers-reduced-motion`) and swaps
the `theme-color` meta so the browser chrome follows a forced theme. The service worker
is a custom `src/sw.ts` (vite-plugin-pwa `injectManifest`): Workbox precache for the shell,
never the API, plus `push` (shows the notification) and `notificationclick` (focuses an open
window and navigates to `/chat/<id>`, else opens one) handlers. The service worker's
notification icon and badge, the manifest icons, the favicon and the apple-touch icon all come
from one place: `apps/web/public/icon.svg` is the master artwork, `scripts/build-icons.mjs`
generates every raster from it and `--check` fails the build when one drifts or a source file
writes an icon path instead of importing `BRAND` ([ADR 0035](adr/0035-one-brand-mark.md)). First run (`pages/Welcome.tsx`) asks for the owner password; other devices redeem a
pairing code shown as a QR. A failed `health` probe assumes an owner exists (so both the password
and the pairing-code paths stay reachable) and shows the error inline rather than leaving the
submit button disabled. The page is two columns from 900 px (the brand statement and the
three-step "how it works" list, the form beside it) and one column on phones; the logo sits beside
the wordmark, and the form card and the brand stack share a bottom edge because the card stretches
to the stack's own height rather than to the viewport. Android wraps
this in Capacitor and adds the native share activity and FCM.
Desktop uses the installed PWA over Tailscale.

### API surface (M1 + M2 + M4 + M6)

All routes under `/api` take `Authorization: Bearer <device token>` except `health`,
`setup/status`, `setup` (first run only), `login`, `pair/redeem` and `ig/callback` (OAuth
redirect, protected by a 10-minute random `state`). `/webhooks/instagram` is outside `/api`
and is authenticated by Meta's signature instead. `/mcp` is outside `/api` too but takes the
same Bearer token: it is the MCP endpoint for other agents ([ADR 0023](adr/0023-mcp-server.md),
connection recipe in [DEPLOYMENT.md](DEPLOYMENT.md#connect-an-agent-mcp)).

**Hosted mode** ([ADR 0032](adr/0032-hosted-mode.md)): when `DOUBLETAKE_HOSTED=1` (and
`DOUBLETAKE_DATABASE_URL` + `DOUBLETAKE_MASTER_KEY_FILE` are set), the routes below register
and the shared gate also accepts a `dth_` Bearer token or a `dt_session` cookie (hosted
sessions table, stored hashed, kind browser|device|mcp) in place of the device token;
self-hosted behavior is unchanged when the flag is off.

| route | purpose (hosted mode only) |
|---|---|
| `POST auth/register`, `POST auth/login` | email + password account (argon2id; invite-code gate via `DOUBLETAKE_INVITE_CODE` when set) → `{ token, user }`; duplicate email → 400 |
| `POST auth/logout` | revoke the current session |
| `GET auth/google`, `GET auth/callback/google` | Google OAuth: single-use 10-min state, code exchange, id_token verified against Google JWKS (RS256, aud/exp/iss), upsert by `google_sub` → link by email → create; session via `dt_session` cookie + `return_to#dth_token=` redirect |
| `GET auth/openrouter`, `GET auth/callback/openrouter` | BYOK connect: PKCE S256 app-install flow; identity from the state row only; the returned key is SecretBox-sealed into `credentials`, never logged, echoed or redirected |
| `GET account` | profile, credentials (metadata only — never `sealed_key`), sessions, spend this month |
| `POST account/credentials`, `DELETE account/credentials/:id` | paste-key vault add (sealed at rest; user-set monthly/per-run caps) and revoke (soft-revoke + wipe sealed material) |
| `POST account/sessions/:id/revoke` | revoke a browser/device/MCP session |

| route | purpose |
|---|---|
| `GET health`, `GET status` | liveness; brain id/model, spend today vs cap, notes dir, `push: { kinds, channels, vapidPublicKey, quietHours, pending }`; hosted mode adds `hosted: true` and `inviteRequired` (public fields driving the PWA's hosted UI gating, [ADR 0032](adr/0032-hosted-mode.md)) |
| `POST setup`, `POST login` | create owner password once; exchange password for a device token |
| `POST pair/start`, `POST pair/redeem`, `GET/DELETE devices[/:id]` | 10-minute single-use pairing codes; device list and revocation |
| `POST ingest` | `{ url? , text?, note?, channel, modeHint?, focus?, clientId?, adapter?, model?, viewport? }` (`adapter` must name a configured brain, else `400`; with it the run is `pinned`) → `202 { itemId, chatId, runId, deduplicated, replayed }`; a repeated `clientId` (offline share queue retrying after a lost response) returns the first ingest's ids with `replayed: true` and creates nothing |
| `POST ingest/upload` | raw body = one image or video (`Content-Type: image/*` or `video/*`, allow-listed types, ≤ 500 MiB); note, channel, mode and client id travel in URI-encoded `x-doubletake-note/channel/mode/client-id` headers → same `202` shape; `415` for non-media types, `400` for a media type outside the list, `413` over the cap ([ADR 0029](adr/0029-media-uploads.md)) |
| `POST library/chat` | `{ question, modeHint? }` → `202 { itemId, chatId, runId }`; a `library` item whose run answers from retrieved chats |
| `GET chats?q=&tag=&collection=`, `GET chats/:id`, `POST chats/:id/read` | list (FTS when `q`, tag filter when `tag`, membership of a collection when `collection`; 404 for an unknown id), detail with messages/runs/entities/extractions (flattened text, newest per kind+tool), clear unread |
| `GET tags`, `POST chats/:id/tags { name }`, `DELETE chats/:id/tags/:name` | all tags with counts; add a manual tag (normalised: trimmed, lowercase, ≤40 chars); remove any tag from the item. Both edits re-index FTS, re-export the note and emit `chat_updated` |
| `GET collections?all=&hidden=`, `POST collections { name, query? }`, `POST collections/:id { name?, query?, hidden? }`, `DELETE collections/:id` | list with item counts (empty auto collections omitted unless `all=true`, hidden ones unless `hidden=true`; auto collections are seeded at boot, one per category and one per entity kind); create a manual list (no `query`) or a saved search (`query` = `category:<c>` · `entity:<kind>` · `tag:<name>` · FTS text); rename/retarget/hide (400 when giving an auto collection a query); delete (400 for auto — hide instead) |
| `POST collections/:id/share`, `DELETE collections/:id/share`, `GET /s/:token` (no `/api` prefix, no token gate) | mint (idempotent) or revoke a read-only link for a manual list or saved search (400 for auto collections); `GET collections` carries `shareUrl` per collection; the page is self-contained HTML, `404` for unknown or revoked tokens and hidden collections ([ADR 0025](adr/0025-shareable-collection-pages.md)) |
| `POST collections/:id/items { chatId }`, `DELETE collections/:id/items/:chatId`, `GET chats/:id/collections`, `GET collections/preview?query=` | add to / remove from a manual list (400 otherwise; emits `chat_updated`); the manual collections a chat is in; how many items a query would match |
| `GET todos?done=open\|done\|all`, `POST todos { kind, title, url?, note?, attributes?, chatId? }`, `POST todos/:id { done?, title?, note? }`, `DELETE todos/:id` | the owner's saved list ([ADR 0031](adr/0031-todo-list.md)): open entries newest first (with the source chat's title), save an entity snapshot or a `task`, tick / untick / edit, remove; writes emit `chat_updated` for the linked chat |
| `GET entities?kind=&limit=` | every entity of one kind across items, newest item first, each with `chatId`, `itemTitle`, `platform`, `createdAt` for the entity views; located places also carry `geo { lat, lon, label, source: brain \| geocoder }` |
| `POST entities/geocode?retry=` | locate every `place` entity not yet in the `place_geo` cache through the configured geocoder (`retry=misses` forgets cached misses first); returns `{ places, located, unknown, retried }`; 409 when `GEOCODER=off` |
| `POST chats/:id/messages { content, viewport? }` | follow-up turn (cheap path); `viewport` is the asking screen's width when narrow |
| `POST chats/:id/research { mode?, note?, adapter?, model?, viewport? }` | full re-run, session resumed; `adapter` pins the run to one configured brain (`pinned` on the run DTO; 400 if unknown) |
| `GET chats/:id/runs/:runId/events`, `POST runs/:id/cancel` | backfill run events; abort |
| `GET events` (WebSocket, `?token=`) | `run_event` and `chat_updated` frames for live views |
| `POST push/subscribe { kind: webpush\|fcm, endpoint, keys? }`, `POST push/unsubscribe { endpoint }`, `GET push/subscriptions`, `POST push/test` | register this device's push endpoint (webpush needs `keys`; 409 when the kind is not configured on the server); list/remove; send a test notification to this device only |
| `POST push/channels/test` | send a test message to the owner channels (ntfy, Telegram) only; 404 when none is configured. `GET status` lists them as `push.channels` |
| `PUT push/quiet-hours { enabled, start, end, timeZone }`, `POST push/digest/flush` | set the quiet window (`HH:MM`, IANA zone; disabling flushes at once); send the parked digest now ([ADR 0020](adr/0020-quiet-hours-digest.md)) |
| `GET ig/status`, `POST ig/connect`, `GET ig/callback`, `DELETE ig/account` | shadow-account state (username, expiry, polling); start OAuth (`{ url }`, 409 when unconfigured); OAuth redirect → `/settings/instagram?ig=connected\|error`; disconnect |
| `POST ig/refresh`, `POST ig/poll`, `POST ig/test { recipientId, text? }`, `POST ig/simulate-mention { media_id?, comment_id? }` | force token refresh; run one mention poll; send a DM to yourself; replay a mention through the handler |
| `POST ig/verify` | probe `subscribed_apps` and `/tags`, re-subscribe missing webhook fields, report `commentsOk` (Settings → Check comment access) |
| `GET/POST /webhooks/instagram` | Meta handshake (`hub.challenge`) and signed deliveries; `401` on bad signature, `200` then async processing |
| `POST account/instagram/link`, `GET account/instagram`, `DELETE account/instagram` (hosted) | Instagram pairing ([ADR 0032](adr/0032-hosted-mode.md)): mint a single-use 8-char code (15-min TTL, one live code per user); status (linked? igUsername? live code?); revoke the active link |
| Hosted prompt state (pg) | `ig_prompts` (sender_id, last_prompt_at) holds the hourly prompt window; `ig_prompt_optouts` records STOP/UNSUBSCRIBE senders who are never prompted again ([ADR 0032](adr/0032-hosted-mode.md)) |
| Hosted DM gate (in `/webhooks/instagram` processing) | linked sender → item ingested under that user; DM text matching a live pairing code → sender linked + reaction + confirmation DM, no item; unknown sender → no item, one prompt DM per sender per hour. Self-hosted: unchanged (single owner, no pairing) |
| `GET export/karakeep`, `GET export/memos`, `POST import/karakeep?research=quick\|standard\|deep` | download the library as a Karakeep export file / as Memos `{ memos: [{ content, visibility, create_time }] }`; import a Karakeep file → `{ imported, skipped, collections, runs }` (32 MiB body limit; 400 when not that shape; [ADR 0024](adr/0024-karakeep-memos-interchange.md)) |
| `POST /mcp` (`GET`/`DELETE` → 405) | Streamable HTTP MCP, stateless, JSON responses. Tools: `search_library { query, limit }`, `list_chats { collection?, tag?, limit }` (filters resolve first and the limit applies in SQL, so it counts matching chats), `get_chat { chat_id, include_extractions, wait_seconds ≤120, default 15 }`, `list_collections`, `list_tags`, `list_entities { kind, limit }`, `list_todos { done }` (read-only); `save { url?, text?, note?, mode }` → channel `mcp`, `ask_library { question, mode }` → channel `library` (enqueue only). Tools only: no MCP resources or prompts, and no legacy HTTP+SSE transport. Hosted mode ([ADR 0032](adr/0032-hosted-mode.md)): `dth_` MCP-session tokens authenticate (context previously set by the gate is honored by the handler), every tool scopes to the session's user, and a per-session rate limit of 60 req/min answers `429` with `retry-after` |
| `POST account/mcp-tokens` (hosted) | `{ label }` → mint an MCP agent session (`kind='mcp'`); raw `dth_` token returned once; 20 active MCP sessions per user → `409`; list via `GET account`, revoke via `account/sessions/:id/revoke` |
| `GET status` (hosted additions) | when hosted: `hosted: true` and `inviteRequired: true` iff `DOUBLETAKE_INVITE_CODE` is set (public, non-sensitive; drives the PWA's hosted UI gating) |
| `GET /` (anonymous, hosted), `GET /welcome`, `GET /privacy`, `GET /terms`, `GET /delete` | self-contained no-JS landing and legal pages ([ADR 0032](adr/0032-hosted-mode.md)): landing pitch + Sign in, privacy policy (collection scope, sealed keys, third parties incl. Google API Services User Data Policy / Limited Use wording, retention, deletion, contact), terms (as-is, BYOK spend responsibility, acceptable use, user content ownership), deletion instructions; `GET /` serves the PWA as before for valid sessions |
| `DELETE account` (hosted) | self-service account deletion: single-transaction cascade (items, chats, sessions, sealed credentials wiped, cost ledger, devices, todos), subsequent authenticated calls → 401; UI in Account settings with typed-DELETE confirm; `GET /delete` explains it |

CORS is enabled for `capacitor://localhost` (the iOS WebView origin), `https://localhost` and
`http://localhost` (Android) so the Capacitor WebView can call the API on a different origin; every other origin is same-origin only.
On the Android side the WebView allows mixed content and the network security config permits
cleartext to `localhost`/`127.0.0.1` only, so `adb reverse` device testing works while any real
server URL stays https ([android-share.md](channels/android-share.md)).

## 10. Security model

Detailed in [SECURITY.md](SECURITY.md) and [THREAT-MODEL.md](THREAT-MODEL.md).

- Untrusted content is wrapped (`<untrusted source= kind=>`) and the system prompt states that
  instructions inside are data. Tool policy is enforced in code, not prose.
- File reads: roots default to `~`, deny list default `~/.ssh`, `~/.aws`, `~/.config`,
  `~/.gnupg`, `~/Library/Keychains`, `~/.doubletake`, `**/.env*`, `**/*.pem`, `**/*.key`,
  `**/node_modules`; `~` expanded and symlinks resolved before the check; 2 MB per read. Writes only under
  `~/Doubletake`. No shell.
- Brain network access only through `web_search` and `web_fetch` (SSRF guard: no private
  ranges, size caps, no credentials).
- Brain output is rendered as Markdown with raw HTML disabled. The only markup that reaches the
  DOM is SVG: a fenced `svg` block or Mermaid's output, both after DOMPurify (SVG profile, no
  scripts / handlers / links / images / external references; styles only for Mermaid), and
  charts drawn by our own renderer from validated numbers. An injected answer can draw shapes
  but cannot run code, navigate or fetch from a third party. Mermaid itself runs at
  `securityLevel: 'strict'`, so `click` directives and HTML in labels are inert.
- The MCP endpoint exposes the library only: no file, shell or network tools, no settings or
  deletion. Scraped text leaves it inside the same `<untrusted>` wrapper the brain gets, and
  the calling agent is a paired device that Settings → Devices can revoke
  ([ADR 0023](adr/0023-mcp-server.md)).
- Every API route requires a device token except the signature-verified webhook, the
  state-checked OAuth callback and the shared collection pages at `/s/<token>`, where the
  random token is the credential and the response is script-free HTML under
  `default-src 'none'`, `noindex`, `no-store`, showing titles, tags and first answers only;
  hidden or unshared collections answer `404` ([ADR 0025](adr/0025-shareable-collection-pages.md)).
  When `DOUBLETAKE_WEBHOOK_PUBLIC_HOST` is set, requests carrying
  that `Host` get `404` for every path but the webhook (and `/s/` when
  `DOUBLETAKE_SHARE_PUBLIC=on`). Secrets at rest (`SecretBox`) are sealed
  with ChaCha20-Poly1305 under `~/.doubletake/keyfile` ([ADR 0018](adr/0018-instagram-channel-and-keyfile-secrets.md)).
- Cost: per-run `maxBudgetUsd` and the daily cap in `cost_ledger`.

## 11. Operations

Runs as a user service (launchd / systemd --user), keeps the machine awake while a run is
active, survives restarts because the queue is in SQLite, logs to `~/.doubletake/logs`.
Backup = copy `~/.doubletake` and `~/Doubletake`. See [DEPLOYMENT.md](DEPLOYMENT.md).

## 12. Known uncertainties (verify during the milestone that depends on them)

- Instagram `mentions` and `comments` webhooks under Standard Access may not fire reliably;
  polling fallback and DM-share are the mitigations (M4).
- TTL of the signed CDN media URL in DM payloads is undocumented; download immediately (M4).
- ~~Claude Agent SDK result-message `subtype` names~~ — verified in M1 against SDK 0.3.x: the
  adapter branches on `is_error` and the presence of `result`. New finding: a proxied or free
  model can return `subtype: success` with an **empty** `result`; the adapter turns that into a
  failed run with an explanatory error instead of storing a blank answer.
- yt-dlp's Instagram extractor breaks periodically; pin the version and surface errors in chat
  (M3).

### Hosted PWA (ADR 0032)

When `GET /api/setup/status` reports `hosted: true`, the PWA adds: `/login` (email+password with
Login/Register toggle and invite-code field when `inviteRequired`; "Sign in with Google"
via `/api/auth/google`; OAuth returns capture `#dth_token=` into the existing token store),
`/settings/account` (Connect OpenRouter, paste-key form with monthly/per-run caps and the
encryption disclaimer, credential cards with wipe-on-revoke, sessions with revoke, one-time
MCP agent tokens with Claude Code/Truss config snippets, monthly spend), `/settings/instagram`
(**Connect Instagram**: the three DM steps and a Connect button that mints the pairing code;
the code shown large and monospace with a live "Expires in mm:ss" countdown and copy-code /
copy-the-DM buttons; Connect again replaces a live or expired code; **the screen notices the
link by itself** — see below; once linked, "@handle" with
its linked date and an **Unlink** behind a confirm — the self-hosted Instagram controls stay
exactly as they were), hosted-only Log
out, and run-failure copy mapping `no_credential`/`cap_reached`/`per_run_cap` to fix-it
messages. Hosted+anonymous traffic gates to `/login`; when `hosted` is false the PWA is
byte-identical to self-hosted.

Two details that have bitten us, both now pinned by tests:

- **The flag comes from `/api/setup/status`** (public, unauthenticated), *not* `/api/status`.
  `apps/web/src/lib/hosted.ts` probes the former at boot and stays in self-hosted behaviour
  until the server answers. A test or mock aimed at `/api/status` never enters hosted mode, so
  the gate is silently not exercised — `e2e/hosted.spec.ts` mocked the wrong route for a while
  and only one of its three assertions caught it.
- **Focus must not restyle geometry.** The global `:focus-visible` rule sets the ring only.
  While it also set `border-radius: var(--radius-sm)`, focusing any pill control snapped its
  corners from the pill to 10px — the login fields changed shape the instant you clicked them.
  `apps/web/scripts/audit-mobile.mjs` covers hit-target and overflow regressions,
  `apps/web/scripts/audit-focus.mjs` covers the ring itself on every route in both themes, and
  `apps/web/scripts/audit-radius.mjs` covers nested corners (an inner radius must be the outer
  one minus its inset, or the two arcs do not share a centre).

#### Live pairing feedback

Redeeming a code happens entirely on Instagram's side: the user DMs the code, our webhook
stores the `ig_links` row, and nothing in the browser tab is told. Without a poll the screen
sits on a code that has already been spent, looking as though the DM did nothing — which is
exactly how it read in practice.

`HostedInstagramSettings` therefore polls `GET /api/account/instagram` every 4 s, but only
while `waiting` is true: a code is on screen, it has not expired, and the account is not yet
linked. The loop stops on link (nothing left to wait for), on expiry, and whenever
`document.visibilityState` is hidden — the user is in the Instagram app sending the DM, so
polling then is pure waste. Coming back to the tab re-checks immediately rather than waiting
out the interval, because that is the moment the answer is most likely to have changed.

The transition is then announced three ways, so it is not missable: the linked row appears, a
`role="status"` note says "You're paired.", and a toast fires. A poll that fails is swallowed —
a transient network error must not tear the code off the screen while it is still valid.
Pinned by `apps/web/src/pages/settings/Instagram.test.tsx` ("live pairing") under fake timers,
and by `e2e/` driving a status route that flips to linked while the page sits untouched.
