package main

import (
	"errors"
	"fmt"
	"log"
	"math"
	"slices"
	"strings"

	"github.com/jackc/pgx/v5/pgconn"
)

// Verdict kinds: correct, wrong, error (the query is bad), fault (our problem, never charged).
type Verdict struct {
	Kind    string `json:"kind"`
	Message string `json:"message"`
	Table   *Table `json:"table,omitempty"`
}
type Judge struct {
	arena *Arena
	want  map[string][2]Table
}

func newJudge(a *Arena) (*Judge, error) {
	j := &Judge{a, map[string][2]Table{}}
	for _, q := range allQuests() {
		w, err := a.Run(q.SQL, false)
		if err != nil {
			return nil, fmt.Errorf("%s: %w", q.Slug, err)
		}
		t, err := a.Run(q.SQL, true)
		if err != nil {
			return nil, fmt.Errorf("%s: %w", q.Slug, err)
		}
		j.want[q.Slug] = [2]Table{w, t}
	}
	return j, nil
}

// same compares rows. Column names never matter. Order matters only when the quest asks for a sort.
func same(a, b Table, ordered bool) bool {
	if a.More || len(a.Rows) != len(b.Rows) || len(a.Cols) != len(b.Cols) {
		return false
	}
	flat := func(t Table) []string {
		out := make([]string, len(t.Rows))
		for i, r := range t.Rows {
			var s strings.Builder
			for _, v := range r {
				if f, ok := v.(float64); ok {
					v = math.Round(f*1e4) / 1e4
				}
				fmt.Fprintf(&s, "%T:%q|", v, fmt.Sprint(v))
			}
			out[i] = s.String()
		}
		if !ordered {
			slices.Sort(out)
		}
		return out
	}
	return slices.Equal(flat(a), flat(b))
}
func plural(n int, w string) string {
	if n == 1 {
		return "1 " + w
	}
	return fmt.Sprintf("%d %ss", n, w)
}

func (j *Judge) Check(q Quest, sql string) Verdict {
	if err := guard(sql); err != nil {
		var r refusal
		if errors.As(err, &r) && r.syntax {
			return Verdict{Kind: "error", Message: "Syntax error: " + r.msg}
		}
		return Verdict{Kind: "error", Message: err.Error()}
	}
	got, err := j.arena.Run(sql, false)
	if err != nil {
		return failure(err)
	}
	want := j.want[q.Slug]
	if !same(got, want[0], q.Ordered) {
		m := "Some values don't match the expected rows."
		switch {
		case len(got.Cols) != len(want[0].Cols):
			m = fmt.Sprintf("You returned %s. The quest needs %d.", plural(len(got.Cols), "column"), len(want[0].Cols))
		case got.More:
			m = fmt.Sprintf("You returned over %d rows. The quest needs %d.", maxRows, len(want[0].Rows))
		case len(got.Rows) != len(want[0].Rows):
			m = fmt.Sprintf("You returned %s. The quest needs %d.", plural(len(got.Rows), "row"), len(want[0].Rows))
		case same(got, want[0], false):
			m = "The rows are right but the order is not."
		}
		return Verdict{"wrong", m, &got}
	}
	hidden, err := j.arena.Run(sql, true)
	if err != nil {
		return failure(err)
	}
	if !same(hidden, want[1], q.Ordered) {
		return Verdict{"wrong", "This works on the data you see, but fails on a second hidden set of rows. Write a rule, not fixed values.", &got}
	}
	return Verdict{"correct", "", &got}
}
func failure(err error) Verdict {
	if errors.Is(err, errTooBig) {
		return Verdict{Kind: "error", Message: errTooBig.Error()}
	}
	var p *pgconn.PgError
	if errors.As(err, &p) {
		if p.Code == "57014" {
			return Verdict{Kind: "error", Message: "The query took too long and was stopped."}
		}
		switch p.Code[:2] {
		case "21", "22", "42", "0A", "53", "54":
			return Verdict{Kind: "error", Message: p.Message}
		}
	}
	log.Println("judge fault:", err)
	return Verdict{Kind: "fault", Message: "The arena had a problem. This run cost you nothing. Try again."}
}
