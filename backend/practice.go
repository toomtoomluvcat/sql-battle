package main

import (
	"strings"
	"time"
)

// Practice needs no room: no clock, no score, and the same judge as a real match.

// questView is what a player may see of a quest. The answer and the hidden rows stay out.
func questView(q Quest, worth int, j *Judge) map[string]any {
	t := map[string]any{}
	for _, n := range q.Tables {
		t[n] = map[string]any{"cols": schema[n], "rows": world[n]}
	}
	m := map[string]any{"slug": q.Slug, "level": q.Level, "title": q.Title, "npc": q.NPC, "skill": q.Skill, "story": q.Story, "about": q.About, "task": q.Task, "example": q.Example, "ordered": q.Ordered, "tables": t, "order": q.Tables, "worth": worth}
	if j != nil {
		m["expected"] = j.want[q.Slug][0]
	}
	return m
}

// practice answers the quest book messages. It reports false for any other message.
func (h *Hub) practice(c *Client, m inbound) bool {
	if m.T == "book" {
		list := []map[string]any{}
		for _, q := range quests {
			list = append(list, questView(q, 0, h.judge))
		}
		c.send(map[string]any{"t": "book", "quests": list})
		return true
	}
	if m.T != "try" && m.T != "hint" && m.T != "solution" {
		return false
	}
	for _, q := range quests {
		if q.Slug != m.Slug {
			continue
		}
		switch {
		case m.T == "hint":
			c.send(map[string]any{"t": "help", "slug": q.Slug, "kind": "hint", "text": q.Hint})
		case m.T == "solution":
			c.send(map[string]any{"t": "help", "slug": q.Slug, "kind": "solution", "text": q.SQL})
		case strings.TrimSpace(m.SQL) == "":
			c.send(map[string]any{"t": "error", "message": "Write a query first."})
		case time.Since(c.tried) < 700*time.Millisecond || !c.trying.CompareAndSwap(false, true):
			c.send(map[string]any{"t": "error", "message": "Your last run is still going."})
		default:
			c.tried = time.Now()
			go func() {
				defer c.trying.Store(false)
				c.send(map[string]any{"t": "tried", "slug": q.Slug, "result": Result{h.judge.Check(q, m.SQL), 0}})
			}()
		}
		return true
	}
	c.send(map[string]any{"t": "error", "message": "That quest isn't in the book."})
	return true
}
