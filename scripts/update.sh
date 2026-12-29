#!/usr/bin/env bash
# Runs on the server every two minutes. Installs the newest build of main from GitHub
# once no match is running, and goes back to the old version if the new one won't start.
set -euo pipefail
cd "$(dirname "$0")/.."
exec 9>.update.lock; flock -n 9 || exit 0
REPO="$(grep ^UPDATE_REPO= .env | cut -d= -f2)"; PORT="$(grep ^PORT= .env | cut -d= -f2)"
BASE="https://github.com/$REPO/releases/download/live"
new="$(curl -fsSL -m 20 "$BASE/version.txt")"
[[ "$new" =~ ^[0-9a-f]{40}$ ]] || { echo "Bad version file"; exit 1; }
[ "$new" = "$(cat VERSION 2>/dev/null)" ] && exit 0
[ "$new" = "$(cat VERSION.failed 2>/dev/null)" ] && exit 0
playing="$(curl -fs -m 5 "localhost:$PORT/status" || echo 0)"
[ "$playing" = 0 ] || { echo "$playing match(es) running, waiting"; exit 0; }
rm -rf .new; mkdir .new; trap 'rm -rf .new' EXIT
curl -fsSL -m 100 "$BASE/server.tar.gz" | tar -xz -C .new --no-same-owner
[ "$(cat .new/VERSION)" = "$new" ] || { echo "Build is still uploading"; exit 0; }
healthy() { for _ in $(seq 40); do curl -fs -m 2 "localhost:$PORT/healthz" >/dev/null && return 0; sleep .5; done; return 1; }
rm -rf .old; mkdir .old; mv backend/sql-battle .old/; mv frontend/out .old/
mv .new/sql-battle backend/; mv .new/out frontend/
rm -f .pg/seeded; systemctl --user restart sql-battle; sleep 1
if healthy; then
  for f in run.sh pg.sh update.sh; do mv .new/scripts/$f scripts/$f; done
  mv .new/VERSION VERSION; echo "Now running $new"
else
  echo "$new did not start, going back"; echo "$new" > VERSION.failed
  rm -rf backend/sql-battle frontend/out; mv .old/sql-battle backend/; mv .old/out frontend/
  rm -f .pg/seeded; systemctl --user restart sql-battle; exit 1
fi
