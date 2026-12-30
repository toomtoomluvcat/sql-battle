# SQL Battle

An 8-bit SQL game: duels, an endless boss mode for one to three players, a story mode, and a practice book of 170 quests.

- `backend/`: Go server. Judges queries on a read-only PostgreSQL login, runs matches over WebSocket and serves the site.
- `frontend/`: Next.js, Redux and SCSS, exported as static files.
- `frontend/lib/tips.ts`: all tips and rules text. Add a line to a list and it shows up in the game.
- `backend/data/`: the quests (`quests.json`, `boss_quests.json`, `story_quests.json`), the bosses (`bosses.json`) and the story (`story.json`).
- `backend/data/cards.json`: the cards and hero stats of endless mode. The server plays by it and sends it to the website, so a new number is changed in one place. `backend/cards.go` holds the rules, and `frontend/lib/cardart.ts` draws the pictures. A new card needs a line in the file, a picture, and a rule if it does something new. `go test -run Deck .` tells you what is missing.
- `frontend/lib/bosses.ts`: the drawings of the endless bosses, made of moving parts. `frontend/lib/idle.ts` moves everyone else.
- `frontend/lib/rooms.ts`: one room for every boss. `frontend/lib/music.ts`: original tunes, played by the browser (no sound files).
- `frontend/lib/taunts.ts`: when the boss makes fun of you, and with which bubbles.
- `frontend/lib/skins.ts`: every look a hero can wear. The steps for a new skin are at the top. `node e2e/skins.mjs` checks that all its animations work.
- `frontend/lib/moves.ts`: how each fighting style attacks, blocks, gets hurt and fidgets. `mockup/moves/` shows them all: run `make.mjs` in it after a change.
- `frontend/lib/sql.ts`: the words the editor knows, and how a query is formatted.
- `mockup/cards/`: the design of the roguelike cards, a preview only. `cards.js` has the rules, `sim.mjs` plays thousands of runs to check the balance.
- `mockup/skins/`: every look with all its animations. Run `make.mjs` in it after adding a skin.
- `mockup/idle/`: a page that shows every idle animation. Run `make.mjs` in it after changing a drawing.

Run locally: `cd frontend && npx next build`, `cd backend && go build -o sql-battle .`, then `scripts/run.sh` and open http://localhost:3100.
Deploy: push to `main`. GitHub Actions tests it, puts the website on GitHub Pages and publishes a server build. The server checks for a new build every two minutes and installs it when no match is running.
First install on a server: set `DEPLOY_HOST=user@server` in `.env` and run `scripts/deploy.sh`. On the server, set `UPDATE_REPO=owner/repo` and `ALLOW_ORIGIN=owner.github.io` in `~/sql-battle/.env`, then run it again. The repo variable `WS_URL` holds the public `wss://` address of the server.
Test: `cd backend && set -a && . ../.env && set +a && go test .`, and `node duel.mjs`, `endless.mjs`, `cards.mjs`, `music.mjs`, `moves.mjs`, `story.mjs`, `practice.mjs`, `layout.mjs`, `editor.mjs`, `skins.mjs`, `tidy.mjs` in `e2e/`.
`items.mjs` and `MODE=lost node endless.mjs` need a server started with `TEST_FAST=1`.

Needs Go, Node.js and PostgreSQL (`initdb` and `pg_ctl`). The first start creates a private database in `.pg/` and passwords in `.env`; neither is committed.

Branches: work on `dev`, then merge into `main`. A push to `main` goes live.
