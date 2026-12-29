#!/usr/bin/env bash
# Starts the private database and the game server. Used by hand, by systemd and by cron.
set -euo pipefail
cd "$(dirname "$0")/.."
bash scripts/pg.sh start
set -a; . ./.env; set +a
export WEB_DIR="${WEB_DIR:-$PWD/frontend/out}"
[ "${1:-}" = setup ] || [ -f .pg/seeded ] || set -- setup
if [ "${1:-}" = setup ]; then ./backend/sql-battle setup; touch .pg/seeded; fi
exec ./backend/sql-battle
