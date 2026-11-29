#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

COMPOSE="docker compose --env-file .env.local -f docker-compose.dev.yml"
URL="http://localhost:3000"

if [ ! -f .env.local ]; then
    echo "[start] .env.local missing. Copy example-dev.env.local to .env.local first."
    exit 1
fi

echo "[start] bringing up db + shadowdb..."
$COMPOSE up --wait -d db shadowdb

open_browser() {
    if command -v cmd.exe >/dev/null 2>&1; then
        cmd.exe /c start "" "$URL" >/dev/null 2>&1 || true
    elif command -v xdg-open >/dev/null 2>&1; then
        xdg-open "$URL" >/dev/null 2>&1 || true
    elif command -v open >/dev/null 2>&1; then
        open "$URL" >/dev/null 2>&1 || true
    fi
}

(
    for _ in $(seq 1 60); do
        if curl -sf -o /dev/null "$URL"; then
            open_browser
            exit 0
        fi
        sleep 1
    done
) &

echo "[start] starting next dev on $URL"
exec pnpm exec next dev
