# SQL Battle

An 8-bit SQL game: duels, a boss raid for one to three players, and a practice book of 30 quests.

- `backend/`: Go server. Judges queries on a read-only PostgreSQL login, runs matches over WebSocket and serves the site.
- `frontend/`: Next.js, Redux and SCSS, exported as static files.
- `frontend/lib/tips.ts`: all tips and rules text. Add a line to a list and it shows up in the game.
- `backend/data/quests.json`: the quests.

Run locally: `cd frontend && npx next build`, `cd backend && go build -o sql-battle .`, then `scripts/run.sh` and open http://localhost:3100.
Deploy: set `DEPLOY_HOST=user@server` in `.env`, then `scripts/deploy.sh`. It restarts the server, which ends matches in progress.
Test: `cd backend && set -a && . ../.env && set +a && go test .`, and `node duel.mjs`, `raid.mjs`, `practice.mjs`, `layout.mjs` in `e2e/`.
`items.mjs` and `raidlost.mjs` need a server started with `TEST_FAST=1`.

Needs Go, Node.js and PostgreSQL (`initdb` and `pg_ctl`). The first start creates a private database in `.pg/` and passwords in `.env`; neither is committed.

Branches: work on `dev`, then merge into `main`. Deploy from `main`.
