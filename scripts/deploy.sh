#!/usr/bin/env bash
# Builds everything here and installs it in ~/sql-battle on the server, as a user service.
# It touches nothing outside that folder except the one user service file.
set -euo pipefail
cd "$(dirname "$0")/.."
HOST="${1:-$(grep -s ^DEPLOY_HOST= .env | cut -d= -f2)}"
[ -n "$HOST" ] || { echo "Set DEPLOY_HOST=user@server in .env, or pass it as the first argument." >&2; exit 1; }
(cd frontend && npx next build >/dev/null)
(cd backend && CGO_ENABLED=1 go build -tags netgo,osusergo -ldflags '-s -w -linkmode external -extldflags "-static"' -o sql-battle.linux . 2>/dev/null)
ssh "$HOST" 'mkdir -p ~/sql-battle/{backend,frontend,scripts} ~/.config/systemd/user'
rsync -az --delete frontend/out "$HOST":sql-battle/frontend/
rsync -az scripts/pg.sh scripts/run.sh "$HOST":sql-battle/scripts/
rsync -az backend/sql-battle.linux "$HOST":sql-battle/backend/sql-battle.new
ssh "$HOST" 'set -e; cd ~/sql-battle; mv backend/sql-battle.new backend/sql-battle; rm -f .pg/seeded
cat > ~/.config/systemd/user/sql-battle.service <<U
[Unit]
Description=SQL Battle game
[Service]
ExecStart=/bin/bash %h/sql-battle/scripts/run.sh
Restart=always
RestartSec=3
TimeoutStopSec=20
MemoryMax=2G
[Install]
WantedBy=default.target
U
systemctl --user daemon-reload; systemctl --user enable -q sql-battle; systemctl --user restart sql-battle
loginctl enable-linger 2>/dev/null || true
for i in $(seq 20); do curl -fs localhost:3100/healthz >/dev/null 2>&1 && break; sleep .5; done
curl -fs localhost:3100/healthz; echo; loginctl show-user "$USER" -p Linger; systemctl --user is-active sql-battle; journalctl --user -u sql-battle -n 6 --no-pager -o cat'
