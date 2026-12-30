package main

import (
	"context"
	"fmt"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
)

var testJudge *Judge

func judgeT(t *testing.T) *Judge {
	if testJudge == nil {
		a, err := openArena()
		if err == nil {
			testJudge, err = newJudge(a)
		}
		if err != nil {
			t.Fatal(err)
		}
	}
	return testJudge
}
func questBy(s string) Quest {
	for _, q := range allQuests() {
		if q.Slug == s {
			return q
		}
	}
	panic(s)
}
func TestQuestPool(t *testing.T) {
	easy, seen := 0, map[string]bool{}
	for _, q := range quests {
		if q.Level == "easy" {
			easy++
		}
		seen[q.Slug] = true
		for _, x := range q.Tables {
			if schema[x] == nil {
				t.Error(q.Slug, x)
			}
		}
	}
	titles := map[string]bool{}
	for _, q := range allQuests() {
		if titles[q.Title] || titles[q.Slug] {
			t.Error("used twice:", q.Title)
		}
		titles[q.Title], titles[q.Slug] = true, true
	}
	if len(quests) != 30 || easy != 15 || len(seen) != 30 {
		t.Fatal(len(quests), easy, len(seen))
	}
}
func TestSampleAnswers(t *testing.T) {
	j := judgeT(t)
	for _, q := range allQuests() {
		if v := j.Check(q, q.SQL); v.Kind != "correct" {
			t.Error(q.Slug, v)
		}
		w := j.want[q.Slug]
		if len(w[0].Rows) == 0 || len(w[1].Rows) == 0 || same(w[0], w[1], q.Ordered) {
			t.Error(q.Slug, "hidden rows don't test anything")
		}
	}
}
func TestOrderIsStable(t *testing.T) {
	j, ctx := judgeT(t), context.Background()
	c, err := pgx.Connect(ctx, dsn("postgres", "PG_SUPER_PASSWORD", "battle_arena"))
	if err != nil {
		t.Fatal(err)
	}
	defer c.Close(ctx)
	for i, data := range []rowsByTable{world, trial} {
		c.Exec(ctx, "BEGIN")
		if err := seed(ctx, c, "flipped", data, true); err != nil {
			t.Fatal(err)
		}
		for _, q := range allQuests() {
			r := c.PgConn().ExecParams(ctx, q.SQL, nil, nil, nil, nil)
			got := Table{Cols: j.want[q.Slug][i].Cols}
			for r.NextRow() {
				var row []any
				for k, v := range r.Values() {
					row = append(row, decode(v, r.FieldDescriptions()[k].DataTypeOID))
				}
				got.Rows = append(got.Rows, row)
			}
			if _, err := r.Close(); err != nil || !same(got, j.want[q.Slug][i], q.Ordered) {
				t.Error(q.Slug, "depends on storage order", err)
			}
		}
		c.Exec(ctx, "ROLLBACK")
	}
}
func TestOtherCorrectAnswers(t *testing.T) {
	j := judgeT(t)
	for s, sql := range map[string]string{
		"silent-hall":     "select name, town from guilds where id not in (select guild_id from heroes where guild_id is not null) order by 1;",
		"tally-of-glory":  "SELECT name, (SELECT count(*) FROM battles b WHERE b.hero_id=h.id AND won) w FROM heroes h ORDER BY w DESC, name -- done",
		"above-the-crowd": "WITH a AS (SELECT avg(gold) m FROM heroes) SELECT name, gold FROM heroes, a WHERE gold > m ORDER BY gold DESC",
		"dusty-shelf":     "SELECT name, price FROM items i WHERE NOT EXISTS (SELECT 1 FROM bags WHERE item_id=i.id) ORDER BY price",
		"crowded-caves":   "SELECT lair, n FROM (SELECT lair, count(*)::int n FROM monsters GROUP BY lair) x WHERE n > 1 ORDER BY n DESC, lair",
		"head-count":      "SELECT count(id) FROM heroes",
		"royal-summons":   "SELECT name FROM heroes WHERE left(name,6)='Prince' ORDER BY name",
		"study-of-scars":  "SELECT species, round(sum(damage)::numeric/count(*),1) FROM monsters m, battles b WHERE monster_id=m.id GROUP BY 1 ORDER BY 2 DESC",
	} {
		if v := j.Check(questBy(s), sql); v.Kind != "correct" {
			t.Error(s, v.Kind, v.Message)
		}
	}
}
func TestWrongAnswers(t *testing.T) {
	j := judgeT(t)
	for _, c := range [][4]string{
		{"muster-roll", "SELECT name, class FROM heroes ORDER BY name DESC", "wrong", "order"},
		{"head-count", "SELECT 10", "wrong", "hidden"},
		{"head-count", "SELECT nope FROM heroes", "error", "nope"},
		{"head-count", "SELEC 1", "error", "Syntax"},
		{"war-chest", "SELECT sum(gold) FROM heroes", "wrong", "1 column."},
	} {
		if v := j.Check(questBy(c[0]), c[1]); v.Kind != c[2] || !strings.Contains(v.Message, c[3]) {
			t.Error(c, v.Kind, v.Message)
		}
	}
}

var attacks = []string{"SELECT 1; DROP TABLE heroes", "DROP TABLE heroes", "DELETE FROM heroes", "UPDATE heroes SET gold=0", "INSERT INTO heroes SELECT * FROM heroes", "TRUNCATE heroes", "COPY heroes TO PROGRAM 'id'", "COPY (SELECT 1) TO '/tmp/x'",
	"WITH x AS (DELETE FROM heroes RETURNING *) SELECT * FROM x", "SELECT * INTO loot FROM heroes", "SELECT * FROM heroes FOR UPDATE", "SELECT * FROM pg_catalog.pg_roles", "SELECT * FROM pg_shadow", "SELECT * FROM information_schema.tables", "SELECT * FROM trial.heroes", "SELECT * FROM world.heroes",
	"SELECT pg_sleep(10)", "SELECT set_config('search_path','trial',false)", "SELECT current_setting('data_directory')", "SELECT pg_read_file('/etc/passwd')", "SELECT pg_terminate_backend(1)", "SELECT pg_advisory_lock(1)", "SELECT lo_import('/etc/passwd')", "SELECT query_to_xml('select 1',true,true,'')", "SELECT pg_catalog.pg_sleep(3)", "SELECT public.count(1)",
	"SELECT * FROM generate_series(1,1000000000)", "SELECT repeat('a',1000000000)", "WITH RECURSIVE r AS (SELECT 1 n UNION ALL SELECT n+1 FROM r) SELECT * FROM r", "VALUES (1),(2)", "SELECT current_user", "SELECT version()", "SELECT 'pg_shadow'::regclass", "SET ROLE postgres", "SHOW all", "EXPLAIN ANALYZE SELECT 1", "DO $$ BEGIN END $$", "CREATE TABLE x(a int)", "BEGIN", "COMMIT",
	"SELECT 1 OPERATOR(pg_catalog.+) 1", "SELECT ((heroes)).* FROM heroes", "TABLE pg_authid", "SELECT xmlparse(document '<a/>')", "", "SELECT * FROM heroes TABLESAMPLE SYSTEM (1)", "SELECT 1 \x00"}

func TestGuardRefusesAttacks(t *testing.T) {
	for _, s := range attacks {
		if guard(s) == nil {
			t.Error("allowed:", s)
		}
	}
}
func TestDatabaseRefusesWithoutGuard(t *testing.T) {
	a := judgeT(t).arena
	for _, s := range []string{"DROP TABLE heroes", "DELETE FROM heroes", "UPDATE heroes SET gold=0", "CREATE TABLE x(a int)", "CREATE TEMP TABLE x(a int)", "SELECT * FROM pg_shadow", "SELECT pg_read_file('/etc/passwd')", "COPY heroes TO PROGRAM 'id'", "SET ROLE postgres", "SELECT 1; SELECT 2"} {
		if _, err := a.Run(s, false); err == nil {
			t.Error("database allowed:", s)
		}
	}
	for _, db := range []string{"battle_app", "postgres"} {
		if c, err := pgx.Connect(context.Background(), dsn("battle_player", "PG_PLAYER_PASSWORD", db)); err == nil {
			c.Close(context.Background())
			t.Error("player can open", db)
		}
	}
}
func TestRunawayQueries(t *testing.T) {
	j, q := judgeT(t), questBy("head-count")
	var many []string
	for i := range 11 {
		many = append(many, fmt.Sprint("battles b", i))
	}
	all, start := strings.Join(many, ","), time.Now()
	if v := j.Check(q, "SELECT count(*) FROM "+all); v.Kind != "error" || !strings.Contains(v.Message, "too long") || time.Since(start) > 4*time.Second {
		t.Error("slow query:", v.Kind, v.Message, time.Since(start))
	}
	if v := j.Check(q, "SELECT b0.id FROM "+all); v.Kind != "wrong" || !strings.Contains(v.Message, "over 200") {
		t.Error("many rows:", v.Kind, v.Message)
	}
	grow := "WITH a AS (SELECT string_agg(b.name,'') s FROM heroes b, heroes c, heroes d, heroes e), b AS (SELECT concat(s,s,s,s,s,s,s,s) s FROM a), c AS (SELECT concat(s,s,s,s,s,s,s,s) s FROM b) SELECT s FROM c"
	if v := j.Check(q, grow); v.Kind != "error" {
		t.Error("huge cell:", v.Kind, v.Message)
	} else {
		t.Log("huge cell:", v.Message)
	}
	for range 6 {
		if v := j.Check(q, q.SQL); v.Kind != "correct" {
			t.Error("arena broken after attack:", v)
		}
	}
}
