package main

import (
	"strings"
	"testing"
)

// The quest book must never carry an answer: only the "solution" message may.
func TestQuestViewHidesAnswer(t *testing.T) {
	for _, q := range allQuests() {
		if q.Story == "" || q.About == "" || q.Example == "" {
			t.Fatal(q.Slug, "needs a story, an explanation and an example")
		}
		v := questView(q, 0, nil)
		for k, x := range v {
			if s, ok := x.(string); ok && strings.Contains(s, q.SQL) {
				t.Fatal(q.Slug, "leaks its answer in", k)
			}
		}
		if v["hint"] != nil || v["sql"] != nil {
			t.Fatal(q.Slug, "leaks help")
		}
	}
}
