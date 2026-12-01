# Architecture decision records

One file per decision, numbered, never deleted. Superseding a decision means a new ADR whose
"Status" says which one it replaces, and the old one gets `Status: superseded by NNNN`.

| # | Title | Status |
|---|---|---|
| [0001](0001-monorepo-ts-server-python-worker.md) | pnpm monorepo, TypeScript server, Python media worker | accepted |
| [0002](0002-sqlite-single-data-dir.md) | SQLite in a single data directory | accepted |
| [0003](0003-brain-adapter-interface.md) | Pluggable brain adapter interface | accepted |
| [0004](0004-research-modes.md) | Quick / Standard / Deep research modes | accepted |
| [0005](0005-untrusted-content-and-file-policy.md) | Untrusted content isolation and file access policy | accepted |
| [0006](0006-instagram-official-api-and-mention-semantics.md) | Instagram via official API; comment-mention semantics | accepted |
| [0007](0007-capacitor-and-custom-share-activity.md) | One PWA; Capacitor Android with a custom share activity | accepted |
| [0008](0008-notifications.md) | Web Push + FCM + IG reaction; notifier interface | accepted |
| [0009](0009-networking.md) | Loopback bind; Tailscale by default; tunnel for the webhook only | accepted |
| [0010](0010-auth-owner-password-device-tokens.md) | Owner password and per-device tokens | accepted |
| [0011](0011-markdown-export-fts-tags.md) | Markdown export, FTS5, auto tags | accepted |
| [0012](0012-cost-cap.md) | Daily spend cap and per-run budgets | accepted |
| [0013](0013-agpl-public.md) | AGPL-3.0, public from day one | accepted |
| [0014](0014-structured-extraction-and-categories.md) | Structured extraction, categories, auto-collections | accepted |
| [0015](0015-platform-extractor-registry.md) | Platform extractor registry in the server (IG, TikTok, YouTube/Shorts, X, Reddit, AI chat, web) | accepted |
| [0016](0016-push-keys-and-fcm-http-v1.md) | VAPID keys generated into settings; FCM over HTTP v1 without the Google SDK; subscription pruning | accepted |
| [0017](0017-media-worker-process-and-vision-via-brain.md) | Media worker as a spawned Python child over JSON-lines; crash → respawn + one retry; frame descriptions via the brain | accepted |
| [0018](0018-instagram-channel-and-keyfile-secrets.md) | Instagram channel wiring: Graph data as extractions + media hints, raw-body HMAC, host confinement, mention polling fallback; secrets at rest sealed with the machine keyfile only (amends 0006, 0010) | accepted |
| [0019](0019-owner-notification-channels.md) | ntfy and Telegram as owner-level `Broadcaster`s configured in `.env`, not per-device push subscriptions (amends 0008) | accepted |
| [0020](0020-quiet-hours-digest.md) | Quiet hours: a `DigestGate` parks run notifications in `pending_notifications` and sends one digest when the window ends (amends 0008) | accepted |
| [0021](0021-cross-library-chat.md) | Cross-library chat: `library` channel, FTS OR-retrieval over past chats fed to the brain as untrusted blocks and stored as `library-fts` extractions (extends 0011) | accepted |
| [0022](0022-map-view-place-geocoding.md) | Map view: place entities located from brain `lat`/`lon` first, else a Nominatim-compatible geocoder with hits and misses cached in `place_geo`, off the run's critical path; Leaflet `/map` with browser-fetched OSM tiles (extends 0014) | accepted |
| [0023](0023-mcp-server.md) | MCP server for other agents: stateless Streamable HTTP at `/mcp` behind the device-token gate; read tools mirror the REST library routes as Markdown with extractions still wrapped `<untrusted>`, write tools only enqueue `save`/`ask_library`; no file, shell or network tools | accepted |
| [0024](0024-karakeep-memos-interchange.md) | Karakeep and Memos interchange: export the library as Karakeep's own export file and as Memos create bodies; import a Karakeep file as `import`-channel items with tags, original dates and manual lists as collections, deduplicated by canonical URL over all time; no runs unless `?research=` is passed | accepted |
| [0025](0025-shareable-collection-pages.md) | Shareable read-only collection pages: a manual list or saved search gets a random path token, `GET /s/<token>` renders a script-free HTML page of titles, tags and first answers (never the note or extractions); tailnet-only unless `DOUBLETAKE_SHARE_PUBLIC=on` opens `/s/` on the tunnel host | accepted |
| [0026](0026-remote-media-worker.md) | Remote media worker: `doubletake-media serve` exposes the same line protocol over HTTP (NDJSON stream + `/files`) behind a bearer token on the tailnet; `DOUBLETAKE_WORKER_URL` selects `RemoteMediaClient`, which mirrors assets and frames into the server's data dir, or trusts a shared path when told to | accepted |
| [0027](0027-ios-share-extension.md) | iOS share extension: native `ShareExtension` target posting to `/api/ingest` as channel `ios_share`; App Group bridge (`SceneDelegate` mirrors the Capacitor Preferences pairing values, extension stashes pending shares and opens `doubletake://share`); no APNs in v1; scaffold committed, **unverified** on a device (extends 0007) | accepted |
| [0028](0028-hosted-service-deferred.md) | Hosted bring-your-own-key service (sign-up site, per-user tenants on the same core, connectors instead of local folders): designed and costed, **deferred** 2026-09-04; design kept in private `roowus/doubletake-cloud`; self-hosting stays the product; names the auth/config/SecretBox seams to keep narrow | accepted (deferral) |
| [0029](0029-media-uploads.md) | Photos and videos shared as files: `POST /api/ingest/upload` takes the raw body with metadata headers (allow-listed types, 500 MiB in-stream cap, `clientId` replay), stores it under `media/<item_id>/`, marks the item with a preserved `source: upload` asset, the worker extracts in place via `hints.local_path` (pushed to a remote worker with `PUT /files`); Android sheet uploads `EXTRA_STREAM` and copies the file before queuing offline; iOS unchanged for now | accepted |
| [0031](0031-todo-list.md) | A saved list ("To do") the owner fills from answers: bookmark any extracted thing (a place to visit, a tool to try) or recommendation, or add a free-text task; entries are snapshots with a link back to the chat, ticked off with `done_at`; `todos` table, `/api/todos`, `/todo` page, read-only MCP `list_todos` | accepted |
| [0030](0030-field-notebook-ui-and-rich-answer-blocks.md) | "Field notebook" web UI: paper-default / ink themes, bundled serif+sans+mono, margin rail as signature element, four-tab shell (Inbox, Library, Add, Settings) with the answer as full-width prose and never a bubble; `@base-ui/react` as the only component dependency; ```chart (zod spec, own SVG renderer) and ```mermaid (strict, sanitized, lazy) join ```svg as the rich answer-block contract; Playwright visual regression in CI | accepted |
| [0032](0032-hosted-mode.md) | Hosted mode revived: `DOUBLETAKE_HOSTED=1` flag, additive Postgres schema, `user_id` tenancy in the repo layer, session auth (Google/email), SecretBox-sealed BYOK with spend caps, OpenRouter PKCE connect; self-hosted unchanged | accepted |
| [0033](0033-design-token-enforcement.md) | Design tokens enforced by script, not prose: `scripts/check-tokens.mjs` in `pnpm check` and CI (no raw colour literals, both dark token blocks agree, no undeclared `var()`, browser chrome colours equal `--bg`, generated `tokens.json`); mobile audit wired into the `web-visual` job; `design-lab/` as the local preview harness | accepted (lab harness retired by 0034) |
| [0034](0034-soft-paper-and-one-typeface.md) | "Soft Paper": warmer palette and 18 px cards, one typeface (Figtree) for UI and prose, the margin rail removed, the answer page rebuilt as source line + title + prose + a printed Claims/Sources report with `[[n]]` inline evidence marks, entities and run folded into one footer sheet, blunt caveats required of the brain, every screen restyled, Library as a hub with Things and Collections, colour split into a fill step and an `-ink` step so chip text clears 4.5:1 on paper, `design-lab/` retired (supersedes 0030's type/rail/answer tabs and 0033's lab) | accepted |

| [0035](0035-one-brand-mark.md) | One brand mark: `public/icon.svg` is the only artwork, every raster is generated from it by `scripts/build-icons.mjs` and checked in CI, `BRAND` in `packages/shared` names the paths and `components/Logo.tsx` the one renderer; the inline glyph and the duplicate `favicon.svg` are gone | accepted |
| [0036](0036-radii-and-chrome-gates.md) | Nested radii follow `innerR = outerR - (border + gap)` and `audit:radius` measures every corner on ten routes; the tab bar paints `--bg` opaque because the blurred glass let row titles read through the tab labels on an Android WebView | accepted |
| [0037](0037-answer-page-disclosure-and-title.md) | The answer page is headed by a title the brain writes (`title` in the `answer` block), and Claims, Sources and the shared post are closed drawers whose summary lines carry their tallies; blocks wider than the column mask their own edge and say "scroll →"; the asking screen's width rides the brief when it is under 700 px so the brain picks blocks that fit | accepted |

## Template

```markdown
# NNNN — Title

- Status: proposed | accepted | superseded by NNNN
- Date: YYYY-MM-DD

## Context
What situation forced a decision. Facts, constraints, what was researched.

## Decision
One paragraph, imperative.

## Alternatives considered
Bullet per alternative with the reason it lost.

## Consequences
What becomes easier, what becomes harder, what must be revisited and when.
```
