#!/usr/bin/env bash
# A private Postgres cluster for the game. It listens only on a unix socket in
# .pg/run, so nothing on the network can reach it and other clusters are untouched.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; P="$ROOT/.pg"; PORT=5544
BIN="$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)"
case "${1:-status}" in
start)
  if [ ! -f "$ROOT/.env" ]; then
    (umask 077; cat > "$ROOT/.env" <<EOF
PORT=3100
HOST=0.0.0.0
PG_DIR=$P/run
PG_PORT=$PORT
PG_SUPER_PASSWORD=$(openssl rand -hex 24)
PG_APP_PASSWORD=$(openssl rand -hex 24)
PG_PLAYER_PASSWORD=$(openssl rand -hex 24)
EOF
)
  fi
  if [ ! -f "$P/data/PG_VERSION" ]; then
    mkdir -p "$P/run"; chmod 700 "$P" "$P/run"
    "$BIN/initdb" -D "$P/data" -U postgres -E UTF8 --locale=C --auth=scram-sha-256 \
      --pwfile=<(grep ^PG_SUPER_PASSWORD "$ROOT/.env" | cut -d= -f2) >/dev/null
    cat >> "$P/data/postgresql.conf" <<EOF
listen_addresses = ''
port = $PORT
unix_socket_directories = '$P/run'
shared_buffers = 32MB
max_connections = 30
jit = off
max_parallel_workers_per_gather = 0
max_wal_size = 256MB
EOF
  fi
  "$BIN/pg_ctl" -D "$P/data" status >/dev/null 2>&1 && exit 0
  # Cap memory per process, so a hostile query cannot starve the machine.
  ulimit -v 900000
  "$BIN/pg_ctl" -D "$P/data" -l "$P/pg.log" -w start >/dev/null ;;
stop) "$BIN/pg_ctl" -D "$P/data" -m fast stop ;;
status) "$BIN/pg_ctl" -D "$P/data" status ;;
esac
