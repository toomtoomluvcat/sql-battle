package main

import (
	"context"
	"errors"
	"fmt"
	"net"
	"os"
	"strconv"
	"strings"
	"sync/atomic"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

const maxRows, maxBytes = 200, 1_000_000

type Table struct {
	Cols []string `json:"cols"`
	Rows [][]any  `json:"rows"`
	More bool     `json:"more,omitempty"`
}

var errTooBig = errors.New("The result is too large.")

func env(k string) string {
	v := os.Getenv(k)
	if v == "" {
		fmt.Fprintf(os.Stderr, "Missing %s. Start with scripts/run.sh\n", k)
		os.Exit(1)
	}
	return v
}
func dsn(user, pwKey, db string) string {
	return fmt.Sprintf("host=%s port=%s user=%s password=%s dbname=%s sslmode=disable", env("PG_DIR"), env("PG_PORT"), user, env(pwKey), db)
}
func openPool(user, pwKey, db string, size int32, dial func(context.Context, string, string) (net.Conn, error)) (*pgxpool.Pool, error) {
	c, err := pgxpool.ParseConfig(dsn(user, pwKey, db))
	if err != nil {
		return nil, err
	}
	c.MaxConns = size
	if dial != nil {
		c.ConnConfig.DialFunc = dial
	}
	return pgxpool.NewWithConfig(context.Background(), c)
}

// meter counts bytes read, so a huge result is cut off before it fills memory.
type meter struct {
	net.Conn
	n   atomic.Int64
	big atomic.Bool
}

func (m *meter) Read(b []byte) (int, error) {
	n, err := m.Conn.Read(b)
	if m.n.Add(int64(n)) > maxBytes {
		m.big.Store(true)
		m.Conn.Close()
		return 0, errTooBig
	}
	return n, err
}

// Arena runs player queries as a read-only role, in a database that holds only the story tables.
type Arena struct{ pool *pgxpool.Pool }

func openArena() (*Arena, error) {
	p, err := openPool("battle_player", "PG_PLAYER_PASSWORD", "battle_arena", 4, func(ctx context.Context, n, a string) (net.Conn, error) {
		c, err := (&net.Dialer{}).DialContext(ctx, n, a)
		if err != nil {
			return nil, err
		}
		return &meter{Conn: c}, nil
	})
	return &Arena{p}, err
}

// Run executes one guarded statement inside a read-only transaction that is always rolled back.
func (a *Arena) Run(sql string, hidden bool) (t Table, err error) {
	ctx, stop := context.WithTimeout(context.Background(), 6*time.Second)
	defer stop()
	c, err := a.pool.Acquire(ctx)
	if err != nil {
		return t, err
	}
	pc := c.Conn().PgConn()
	m := pc.Conn().(*meter)
	m.n.Store(0)
	broken := false
	defer func() {
		if !broken {
			_, e := pc.Exec(ctx, "ROLLBACK").ReadAll()
			broken = e != nil
		}
		if m.big.Load() && !t.More {
			err = errTooBig
		}
		if broken {
			pc.Conn().Close()
			c.Conn().Close(ctx)
		}
		c.Release()
	}()
	path := "world"
	if hidden {
		path = "trial"
	}
	if _, err = pc.Exec(ctx, "BEGIN READ ONLY; SET LOCAL statement_timeout = 1500; SET LOCAL search_path = "+path).ReadAll(); err != nil {
		broken = true
		return t, err
	}
	// The extended protocol accepts exactly one statement.
	r := pc.ExecParams(ctx, sql, nil, nil, nil, nil)
	for _, f := range r.FieldDescriptions() {
		t.Cols = append(t.Cols, f.Name)
	}
	t.Rows = [][]any{}
	for r.NextRow() {
		if len(t.Rows) == maxRows {
			t.More, broken = true, true // drop the connection instead of draining the rest
			return t, nil
		}
		row := make([]any, len(r.Values()))
		for i, v := range r.Values() {
			row[i] = decode(v, r.FieldDescriptions()[i].DataTypeOID)
		}
		t.Rows = append(t.Rows, row)
	}
	_, err = r.Close()
	if t.Cols == nil {
		for _, f := range r.FieldDescriptions() {
			t.Cols = append(t.Cols, f.Name)
		}
	}
	return t, err
}
func decode(v []byte, oid uint32) any {
	if v == nil {
		return nil
	}
	switch oid {
	case 16:
		return string(v) == "t"
	case 20, 21, 23, 700, 701, 1700:
		if f, err := strconv.ParseFloat(string(v), 64); err == nil && f == f && f < 1e300 && f > -1e300 {
			return f
		}
	}
	return string(v)
}

// setup creates roles, databases and story rows. It is safe to repeat and keeps match records.
func setup(ctx context.Context) error {
	admin, err := pgx.Connect(ctx, dsn("postgres", "PG_SUPER_PASSWORD", "postgres"))
	if err != nil {
		return err
	}
	defer admin.Close(ctx)
	run := func(c *pgx.Conn, sql string) {
		if err == nil {
			_, err = c.PgConn().Exec(ctx, sql).ReadAll()
		}
	}
	exists := func(q, v string) (ok bool) {
		if err == nil {
			err = admin.QueryRow(ctx, "SELECT EXISTS("+q+")", v).Scan(&ok)
		}
		return
	}
	for role, key := range map[string]string{"battle_app": "PG_APP_PASSWORD", "battle_player": "PG_PLAYER_PASSWORD"} {
		verb := "CREATE"
		if exists("SELECT 1 FROM pg_roles WHERE rolname = $1", role) {
			verb = "ALTER"
		}
		run(admin, verb+" ROLE "+role+" LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT PASSWORD '"+strings.ReplaceAll(env(key), "'", "''")+"'")
	}
	for _, db := range []string{"battle_app", "battle_arena"} {
		if !exists("SELECT 1 FROM pg_database WHERE datname = $1", db) {
			run(admin, "CREATE DATABASE "+db)
		}
		run(admin, "REVOKE ALL ON DATABASE "+db+" FROM PUBLIC")
	}
	run(admin, `REVOKE CONNECT ON DATABASE postgres, template1 FROM PUBLIC;
GRANT CONNECT ON DATABASE battle_app TO battle_app; GRANT CONNECT ON DATABASE battle_arena TO battle_player;
ALTER ROLE battle_player SET default_transaction_read_only = on; ALTER ROLE battle_player SET statement_timeout = '2s';
ALTER ROLE battle_player SET temp_file_limit = '16MB'; ALTER ROLE battle_player SET work_mem = '4MB';
ALTER ROLE battle_player SET idle_in_transaction_session_timeout = '10s'; ALTER ROLE battle_player CONNECTION LIMIT 6`)
	if err != nil {
		return err
	}
	arena, err := pgx.Connect(ctx, dsn("postgres", "PG_SUPER_PASSWORD", "battle_arena"))
	if err != nil {
		return err
	}
	defer arena.Close(ctx)
	run(arena, "BEGIN; REVOKE ALL ON SCHEMA public FROM PUBLIC")
	for name, data := range map[string]rowsByTable{"world": world, "trial": trial} {
		run(arena, "DROP SCHEMA IF EXISTS "+name+" CASCADE")
		if err == nil {
			err = seed(ctx, arena, name, data, false)
		}
		run(arena, "GRANT USAGE ON SCHEMA "+name+" TO battle_player; GRANT SELECT ON ALL TABLES IN SCHEMA "+name+" TO battle_player")
	}
	run(arena, "COMMIT")
	if err != nil {
		return err
	}
	app, err := pgx.Connect(ctx, dsn("postgres", "PG_SUPER_PASSWORD", "battle_app"))
	if err != nil {
		return err
	}
	defer app.Close(ctx)
	run(app, `REVOKE ALL ON SCHEMA public FROM PUBLIC; GRANT USAGE ON SCHEMA public TO battle_app;
CREATE TABLE IF NOT EXISTS matches (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, room text NOT NULL, mode text NOT NULL, level text NOT NULL, quests text[] NOT NULL, started_at timestamptz NOT NULL, ended_at timestamptz NOT NULL DEFAULT now(), reason text NOT NULL);
CREATE TABLE IF NOT EXISTS match_players (match_id bigint REFERENCES matches, seat int, name text NOT NULL, avatar text NOT NULL, class text NOT NULL, score int NOT NULL, cleared int NOT NULL, misses int NOT NULL, won boolean NOT NULL, PRIMARY KEY (match_id, seat));
CREATE TABLE IF NOT EXISTS endless_runs (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, level text NOT NULL, names text[] NOT NULL, looks text[] NOT NULL, beaten int NOT NULL, last_boss text NOT NULL, secs int NOT NULL, ended_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS endless_best ON endless_runs (level, beaten DESC);
GRANT SELECT, INSERT ON matches, match_players, endless_runs TO battle_app`)
	return err
}

// seed builds one schema. flip inserts rows backwards, which the tests use to catch unstable sorting.
func seed(ctx context.Context, c *pgx.Conn, name string, data rowsByTable, flip bool) error {
	if _, err := c.PgConn().Exec(ctx, "CREATE SCHEMA "+name+"; SET LOCAL search_path = "+name+"; "+ddl).ReadAll(); err != nil {
		return err
	}
	for _, t := range tables {
		rows := data[t]
		for i := range rows {
			r := rows[i]
			if flip {
				r = rows[len(rows)-1-i]
			}
			ph := make([]string, len(r))
			args := make([]any, len(r))
			for j, v := range r {
				ph[j] = "$" + strconv.Itoa(j+1)
				if f, ok := v.(float64); ok {
					v = int(f)
				}
				args[j] = v
			}
			if _, err := c.Exec(ctx, "INSERT INTO "+t+" VALUES ("+strings.Join(ph, ",")+")", args...); err != nil {
				return fmt.Errorf("%s: %w", t, err)
			}
		}
	}
	return nil
}
