#!/usr/bin/env bash
# Put a candidate build in front of a phone without touching the live app, then either promote
# it or undo it. Runs on the host that serves the app (the examples use rewvis). The mechanics,
# and why the second Caddy site is port-only, live in docs/DEPLOYMENT.md under "Previewing a
# build next to the live one"; this is the scripted form.
#
#   preview-deploy.sh on       serve the preview dir from :7591 behind tailscale serve :8444
#   preview-deploy.sh off      stop only the preview (production is never touched)
#   preview-deploy.sh promote  save production, then copy the preview over it
#   preview-deploy.sh revert   copy the saved production bundle back over production
#   preview-deploy.sh status   what is running and what build each tree holds
#
# The candidate bundle itself is copied to $PREVIEW_DIR by the dev machine:
#   rsync -az --delete apps/web/dist/ <host>:~/doubletake-preview/
#
# One-time setup on a new host: a second Caddy instance at /etc/caddy/preview/Caddyfile (root
# points at $PREVIEW_DIR, /api/* proxies to the server, client routes fall back to /index.html)
# and a systemd unit dt-preview.service running it. Both are in docs/DEPLOYMENT.md.
set -euo pipefail

REPO="${REPO:-$HOME/projects/doubletake}"
DIST="$REPO/apps/web/dist"
PREVIEW_DIR="${PREVIEW_DIR:-$HOME/doubletake-preview}"
SAVED="${SAVED:-/srv/doubletake-revert}"
PORT="${PORT:-7591}"
SERVE_PORT="${SERVE_PORT:-8444}"
UNIT="${UNIT:-dt-preview.service}"

stamp() { grep -oh '[0-9a-f]\{7\} · 2026-[0-9-]*' "$1"/assets/*.js 2>/dev/null | head -1 || echo unknown; }

case "${1:-status}" in
  on)
    sudo systemctl enable --now "$UNIT"
    tailscale serve --bg --https="$SERVE_PORT" "http://127.0.0.1:$PORT"
    echo "preview of $(stamp "$PREVIEW_DIR") is up on tailscale port $SERVE_PORT"
    ;;
  off)
    tailscale serve --https="$SERVE_PORT" off
    sudo systemctl stop "$UNIT" || true
    echo "preview off; production is untouched"
    ;;
  promote)
    sudo rm -rf "$SAVED" && sudo mkdir -p "$SAVED" && sudo cp -R "$DIST/." "$SAVED/"
    echo "saved production $(stamp "$SAVED")"
    rsync -a --delete "$PREVIEW_DIR/" "$DIST/"
    echo "production now runs $(stamp "$DIST"); `revert` puts the saved one back"
    ;;
  revert)
    [ -d "$SAVED" ] || { echo "nothing saved in $SAVED; run promote first" >&2; exit 1; }
    rsync -a --delete "$SAVED/" "$DIST/"
    echo "production back on $(stamp "$DIST")"
    echo "reload the installed app twice; the service worker claims the page and reloads once"
    ;;
  status)
    systemctl is-active "$UNIT" || true
    tailscale serve status
    echo "production: $(stamp "$DIST")"
    echo "preview:    $(stamp "$PREVIEW_DIR")"
    echo "saved:      $(stamp "$SAVED")"
    ;;
  *)
    echo "usage: preview-deploy.sh on|off|promote|revert|status" >&2
    exit 2
    ;;
esac
