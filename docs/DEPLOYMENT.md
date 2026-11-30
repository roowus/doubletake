# Deployment

Target: the laptop you already use, running 24/7 as a user service.

## Install
```sh
git clone https://github.com/roowus/doubletake ~/projects/doubletake && cd ~/projects/doubletake
scripts/doctor.sh                 # node 22, pnpm 10, uv, ffmpeg (+ optional tailscale, gh, java, adb)
cp .env.example .env              # at minimum: brain credentials
pnpm install && (cd workers/media && uv sync)
pnpm dev                          # first run creates ~/.doubletake and asks for the owner password
```

## Development
`pnpm dev` (= `scripts/dev.sh`) loads `.env`, starts the server with `tsx watch` on
`DOUBLETAKE_PORT` (default 7391) and the Vite dev server on 5173 with `/api` (including the
WebSocket) proxied to the server. Open http://127.0.0.1:5173 for hot reload, or build the PWA
with `pnpm --filter @doubletake/web build` and open the server port directly: the server serves
`apps/web/dist` at `/` whenever that folder exists (`DOUBLETAKE_WEB_DIST` overrides the path).

Server environment (all optional, see `.env.example`): `DOUBLETAKE_DATA_DIR`,
`DOUBLETAKE_NOTES_DIR`, `DOUBLETAKE_READ_ROOTS`, `DOUBLETAKE_READ_DENY`, `DOUBLETAKE_BIND`,
`DOUBLETAKE_PORT`, `DOUBLETAKE_PUBLIC_URL`, `DOUBLETAKE_WEB_DIST`, `DOUBLETAKE_LOG_LEVEL`,
`DOUBLETAKE_BRAIN`, `DOUBLETAKE_BRAIN_MODEL`, `DOUBLETAKE_DAILY_CAP_USD`.

## Run as a service
`scripts/install-service.sh` (M1) writes:

- **macOS**: `~/Library/LaunchAgents/com.roowus.doubletake.plist` with `KeepAlive`, `RunAtLoad`,
  logs to `~/.doubletake/logs/`. The absolute node path is resolved at install time; never rely
  on `process.execPath` from inside the plist because version managers shim it.
- **Linux**: `~/.config/systemd/user/doubletake.service` with `Restart=always`, plus
  `loginctl enable-linger $USER` so it runs without a login session.

## Keep the machine awake
- macOS: the server calls `caffeinate -i` (via a child process, not a brain tool) for the
  duration of a run; for always-on set `sudo pmset -a sleep 0` or use Amphetamine. Lid-closed
  operation needs power connected.
- Linux: `systemd-inhibit` around runs; disable suspend in the power settings for always-on.
The queue is in SQLite, so a sleep in the middle of a run only delays it; the run resumes on wake.

## Network

### Clients (default: Tailscale)
```sh
tailscale serve --bg --https=443 http://127.0.0.1:7391
```
Gives `https://<machine>.<tailnet>.ts.net` with a valid certificate. Set that as
`DOUBLETAKE_PUBLIC_URL` (used in QR pairing and push deep links). Install Tailscale on the
phone and desktop.

### Previewing a build next to the live one
A phone should be able to try a new bundle without the live app being touched. Serve the
candidate from its own loopback port behind its own `tailscale serve` port: the origin differs
from production's, so the service worker, the precache and any `localStorage` state are
separate, and `/api/*` is proxied to the same server so the data is real.

```sh
rsync -az --delete apps/web/dist/ <host>:~/doubletake-preview/
# a second, port-only Caddy site on 127.0.0.1:7591 (root ~/doubletake-preview,
# /api/* -> 127.0.0.1:7391, try_files fallback to /index.html for client routes)
tailscale serve --bg --https=8444 http://127.0.0.1:7591
```
The site block must be `:7591` (or any port-only address), not `127.0.0.1:7591`: a site keyed
to a host answers an empty `200` for every other `Host` header, and `tailscale serve` forwards
the tailnet hostname, so the address form decides whether the preview renders at all. Taking it
down is `tailscale serve --https=8444 off`; production is unaffected either way.
`apps/web/scripts/preview-deploy.sh` does the whole cycle on the host: `on`/`off` for the
preview, `promote` to save the live `dist` to `/srv/doubletake-revert` and copy the candidate
over it, `revert` to put the saved one back, and `status` to print the build stamp in each tree.
After a revert the service worker claims the page and reloads it once.

### Push notifications
- **Web Push** works out of the box: the server generates a VAPID key pair on first boot and
  keeps it in the database ([ADR 0016](adr/0016-push-keys-and-fcm-http-v1.md)). Set
  `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` only if you want to bring your own pair (for example
  when restoring onto a new machine and keeping browser subscriptions alive). Browsers require
  HTTPS for push, which `tailscale serve` provides. Enable it per browser in Settings →
  Notifications, then **Send test**.
- **FCM (Android app)**: create a Firebase project, add an Android app with the Capacitor
  `appId`, put `google-services.json` in `apps/mobile/android/app/` (git-ignored), generate a
  service-account key (Project settings → Service accounts) and point
  `FCM_SERVICE_ACCOUNT_PATH` at the JSON. The boot log prints `push: webpush+fcm` when both
  are active; `FCM disabled: …` explains a missing or malformed file.
- **FCM from the CLI** (what the dev setup used; no Firebase console needed):
  ```sh
  npm i -g firebase-tools && firebase login          # non-TTY shells fall back to a paste-the-code flow
  firebase projects:create <project-id> --display-name Doubletake --non-interactive
  firebase apps:create ANDROID Doubletake --package-name com.roowus.doubletake --project <project-id> --non-interactive
  firebase apps:sdkconfig ANDROID --project <project-id> --out apps/mobile/android/app/google-services.json
  gcloud auth login
  gcloud iam service-accounts keys create ~/.doubletake/fcm-service-account.json \
    --iam-account firebase-adminsdk-fbsvc@<project-id>.iam.gserviceaccount.com --project <project-id>
  chmod 600 ~/.doubletake/fcm-service-account.json
  ```
  Firebase creates the `firebase-adminsdk-fbsvc@…` service account itself; the key is a
  secret, keep it out of the repo (`~/.doubletake` is not a read root for the brain either).
  Rebuild the APK after `google-services.json` lands. Gotcha on macOS: the Homebrew
  `gcloud-cli` cask failed here (missing `virtualenv`, then a broken `pyexpat` in
  `python@3.14`); the tarball install to `~/google-cloud-sdk` works with
  `CLOUDSDK_PYTHON` pointed at a Python 3.10–3.13 (system Python 3.9 is unsupported).
  `gcloud auth login --no-launch-browser` cannot take the code from a non-TTY shell; run the
  browser flow from a real terminal.
- Subscriptions that the push service reports as gone, or that fail 8 times in a row, are
  removed automatically; the client re-subscribes on next open.
- **Quiet hours** ([ADR 0020](adr/0020-quiet-hours-digest.md)): Settings → Notifications →
  Quiet hours. Inside the window nothing is sent (devices and owner channels alike); when it
  ends, one digest ("3 answers ready") arrives within a minute. **Send now** pushes the digest
  early. The window is stored server-side with an explicit time zone, so set it to the phone's.
- **ntfy** ([ADR 0019](adr/0019-owner-notification-channels.md)): set `NTFY_TOPIC` (and
  `NTFY_URL` for a self-hosted server, `NTFY_TOKEN` for a protected topic) and subscribe to the
  topic in the ntfy app. Every finished/failed/capped run publishes a message whose **Click**
  action opens the chat (needs `DOUBLETAKE_PUBLIC_URL`). Pick a long random topic name: on
  ntfy.sh anyone who guesses it can read it. Settings → Notifications → **Send test to
  channels** exercises it.
- **Telegram** (**unverified** against the live Bot API; covered by tests with a fake `fetch`):
  create a bot with @BotFather, set `TELEGRAM_BOT_TOKEN`, send the bot one message, read your
  chat id from `https://api.telegram.org/bot<token>/getUpdates` (`message.chat.id`) and set
  `TELEGRAM_CHAT_ID`. Messages carry an inline **Open chat** button when the server has a
  public URL. Both channels are owner-level: no device subscription, no toggle in the UI,
  failures are logged (`… notification failed: …`) and never disable the channel.

### Media worker on another machine
The Python media worker ([ADR 0026](adr/0026-remote-media-worker.md)) can run on any tailnet
machine, for example a Mac mini or a Linux box with a GPU, while the server stays on the laptop.
On the worker machine:

```sh
git clone https://github.com/roowus/doubletake && cd doubletake/workers/media
uv sync --extra media --extra whisper-mlx        # or --extra whisper-cpu on Linux / Intel
export DOUBLETAKE_WORKER_TOKEN="$(openssl rand -base64 24)"   # keep it; the server needs the same value
uv run doubletake-media serve --bind "$(tailscale ip -4)" --port 7392 --data-dir ~/.doubletake-worker
```

On the server, in `.env`: `DOUBLETAKE_WORKER_URL=http://<worker tailnet ip>:7392` and
`DOUBLETAKE_WORKER_TOKEN=<same token>`, then restart. The boot log prints
`media: remote http://…`; a failed `ping` is a warning, and runs then degrade to page-level
extraction with a `Media pipeline (worker_unavailable)` note until the worker answers.
Downloaded files and frames are copied to the server's data dir after each extraction, so
backups and the UI are unchanged; the worker keeps its own copy under `--data-dir`, which you
may clear at any time. The worker reads `DOUBLETAKE_VISION` and `DOUBLETAKE_WHISPER_BACKEND`
from its own environment when remote (the server only sets them for a spawned child), so put
them next to the token. `DOUBLETAKE_VISION=local` then runs on the worker machine (that is where
a GPU helps); `cloud` vision is still done by the server through the brain. Verified live on
2026-09-06 with the server on a Mac and the worker on a Fedora machine over Tailscale; a
`systemd --user` unit with `EnvironmentFile=%h/.config/doubletake/worker.env` holding the
token is a good way to keep it running (`loginctl enable-linger <user>` so it survives logout).
A run whose answer carries `Transcription unavailable: faster-whisper not installed` means the
worker's environment lacks the whisper extra: rerun `uv sync` there with the same `--extra`
flags as above (a bare `uv sync` removes extras it is not told about) and restart the unit.

If both machines mount one filesystem at the same absolute path (a NAS share, a synced
folder), start the worker with `--shared-paths` and set `DOUBLETAKE_WORKER_SHARED_PATHS=on` on
the server: the worker writes straight into the server's `media/<item_id>/` and nothing is
copied. Run the worker as a service the same way as the server (a launchd plist or systemd
unit whose command is the `uv run … serve …` line, with the token in its environment). Bind to
the tailnet IP only; `--bind 0.0.0.0` without a token is refused, and with one it still exposes
the worker's files to anyone who guesses it.

### Map view geocoder
The map ([ADR 0022](adr/0022-map-view-place-geocoding.md)) locates saved places with the public
OpenStreetMap Nominatim service by default (one request per new place, 1 s apart, results
cached in the database). Set `GEOCODER_EMAIL` to a contact address as Nominatim's usage
policy asks, point `GEOCODER_URL` at a self-hosted Nominatim or Photon-compatible instance to
keep place names off the public service, or set `GEOCODER=off` to send nothing (the map then
shows only places the brain located). Map tiles are fetched by the browser from
`tile.openstreetmap.org`; the server never proxies them. After upgrading, open **Map** and
press **Locate N more** once to geocode places saved earlier.

### Connect an agent (MCP)
The server speaks the Model Context Protocol at `https://<host>/mcp`
([ADR 0023](adr/0023-mcp-server.md)): Streamable HTTP, stateless, authenticated with an
ordinary device token. Mint one for the agent so it can be revoked on its own: Settings →
**Pair a device** → **Show pairing code**, then

```sh
curl -s -X POST https://<host>/api/pair/redeem -H 'content-type: application/json' \
  -d '{"code":"ABC123","deviceName":"claude-code","platform":"mcp"}'
```

and keep the `token` (`dt_…`). Then, for Claude Code:

```sh
claude mcp add --transport http doubletake https://<host>/mcp \
  --header "Authorization: Bearer dt_…"
```

Claude Desktop, Cursor and most other clients take the same thing as JSON:

```json
{ "mcpServers": { "doubletake": { "type": "http", "url": "https://<host>/mcp",
  "headers": { "Authorization": "Bearer dt_…" } } } }
```

Clients that only speak stdio can bridge with `npx mcp-remote https://<host>/mcp --header
"Authorization: Bearer dt_…"`. The agent then has `search_library`, `list_chats`, `get_chat`,
`list_collections`, `list_tags`, `list_entities`, `list_todos` (read-only) plus `save` and
`ask_library`,
which queue work exactly like the share sheet; the answer arrives in the app and the agent can
wait for it with `get_chat { wait_seconds }`. The endpoint is refused on the tunnel hostname,
so it is reachable over the tailnet only. Revoke the agent from Settings → Devices.

The usual agent flow is `save` then `get_chat` on the returned chat id. `get_chat` waits 15
seconds by default, so that pair works in one call; it returns immediately when the chat is
already answered. Raise `wait_seconds` (max 120) or call again if a run is still going. The
SDK client's own default request timeout is 60 s, so keep a single call under that.

`list_chats` filters by `tag` and `collection` in the query, so `limit` counts matching chats
rather than chats examined: a tag with three matches returns three even at `limit: 3`.

Limitations, so you know what to expect:

- **Tools only.** The server exposes no MCP resources or prompts, so the library is reachable
  by tool call, not by browsing. There is no push either; the agent polls `get_chat`.
- **Streamable HTTP only.** The older HTTP+SSE transport (`GET /mcp` opening an event stream)
  is not served: `GET` and `DELETE` answer `405`. Use a Streamable-HTTP client or `mcp-remote`.
- **Not for browser clients.** CORS allows only the app's own origins and does not expose the
  `mcp-*` headers, so a page cannot drive `/mcp`. Server-side agents are unaffected.

### Karakeep and Memos
Settings → **Import and export** ([ADR 0024](adr/0024-karakeep-memos-interchange.md)).

- **To Karakeep**: **Download Karakeep export**, then in Karakeep Settings → Import → *Import
  from Karakeep export*. Links, text, tags, notes (owner note + first answer), dates and manual
  collections (as lists) come across.
- **From Karakeep**: in Karakeep Settings → Export, download the JSON, then pick it under
  **Import Karakeep file**. Bookmarks become items with their tags, dates and lists; links you
  already saved are skipped. Nothing is researched unless you choose *research each* first (or
  call `POST /api/import/karakeep?research=quick` yourself); a large import then queues one run
  per item and the daily cap paces them.
- **To Memos**: **Download Memos export** gives `{ memos: [ { content, visibility,
  create_time } ] }`, one Markdown memo per item with `#tags`. Post them with a token from
  Memos Settings → Access tokens (verified 2026-09-07 against Memos 0.30.0 in a container:
  each memo object is the request body as-is, `create_time` is honoured and the `#tags`
  come back in `tags[]`):

  ```sh
  jq -c '.memos[]' doubletake-memos-*.json | while read -r m; do
    curl -s -X POST https://memos.example/api/v1/memos \
      -H "Authorization: Bearer $MEMOS_TOKEN" -H 'content-type: application/json' \
      -d "$m" >/dev/null
  done
  ```

  Do not wrap the object as `{"memo": …}`: Memos 0.30 answers `200` with an empty memo
  instead of an error. A short-lived token also comes from
  `POST /api/v1/auth/signin { "passwordCredentials": { "username", "password" } }`
  (`accessToken` in the response) when you would rather not mint a personal access token.

### Instagram webhook (public, one path)
Pick one:
- **Cloudflare Tunnel**: `cloudflared tunnel create doubletake`, route a hostname, config
  `ingress: - hostname: hook.example.com path: ^/webhooks/instagram service: http://127.0.0.1:7391`
  then `- service: http_status:404`. Set `DOUBLETAKE_WEBHOOK_PUBLIC_HOST=hook.example.com`.
- **Tailscale Funnel**: put the webhook on its **own port** so the PWA proxy on 443 stays
  tailnet-only. Funnel is per port: `--set-path` on 443 would flip the whole 443 config,
  including `tailscale serve` for the PWA, onto the public internet (observed 2026-09-05; the
  host guard below still 404s everything else, but do not rely on it alone).
  `tailscale funnel --bg --https=8443 --set-path=/webhooks/instagram http://127.0.0.1:7391/webhooks/instagram`,
  set `DOUBLETAKE_WEBHOOK_PUBLIC_HOST=<machine>.<tailnet>.ts.net:8443` (with the port, so the
  host guard leaves the PWA on 443 alone) and give Meta the callback
  `https://<machine>.<tailnet>.ts.net:8443/webhooks/instagram`. `tailscale funnel --https=443 off`
  also drops the tailnet-only serve config; re-add it with `tailscale serve --bg http://127.0.0.1:7391`.

The server rejects any non-webhook route whose `Host` equals `DOUBLETAKE_WEBHOOK_PUBLIC_HOST`.

### Shared collection pages
A shared collection's link ([ADR 0025](adr/0025-shareable-collection-pages.md)) uses
`DOUBLETAKE_PUBLIC_URL`, so out of the box only people on your tailnet can open it. To hand
links to anyone, set `DOUBLETAKE_SHARE_PUBLIC=on` and widen the tunnel to the `/s/` prefix as
well (Cloudflare: a second ingress rule `path: ^/s/`; Funnel: `tailscale funnel --set-path=/s
http://127.0.0.1:7391/s`). New links then use the public hostname; existing ones keep working
on both. Everything else on that hostname still answers `404`.

## Backups
Copy `~/.doubletake` (stop the service first or use `sqlite3 .backup`) and `~/Doubletake`.
Restore = copy back. Secrets need the same owner password.

## Upgrades
`git pull && pnpm install && (cd workers/media && uv sync --extra media --extra whisper-…) && pnpm build`
(repeat the `--extra` flags you installed with; `uv sync` drops the ones you leave out), then
restart the service.
Migrations run on start. Breaking changes are listed in `CHANGELOG.md` (from M1). The
server registers the web bundle's hashed files at boot, so rebuilding `apps/web` without a
restart leaves the new `index.html` pointing at files the running server does not know; they
answer 404 (never `index.html`) until you restart.

## Windows
Runs under WSL2 with the Linux instructions; native Windows is untested.
