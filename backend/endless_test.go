package main

import (
	"math/rand/v2"
	"os"
	"slices"
	"strings"
	"testing"
)

func endless(level string, cls ...string) *Room {
	r := newRoom("WILD", "endless", level, nil, nil)
	for _, c := range cls {
		r.players = append(r.players, &Player{Token: c, Name: c, Class: c, Avatar: c, ready: true, conn: fakeConn()})
	}
	r.raid.bare = !withCards
	r.begin(t0.Add(-countdown))
	r.tick(t0)
	return r
}

var withCards bool // most rules are easier to test with an empty hand

func TestWildBosses(t *testing.T) {
	themes, err := os.ReadFile("../frontend/lib/themes.ts")
	if err != nil {
		t.Fatal(err)
	}
	rooms, _ := os.ReadFile("../frontend/lib/rooms.ts")
	themes, places := append(themes, rooms...), map[string]bool{}
	art, _ := os.ReadFile("../frontend/lib/bosses.ts")
	if len(bosses) != 35 || len(bossQuests) != 60 {
		t.Fatal(len(bosses), len(bossQuests))
	}
	for _, b := range bosses {
		if places[b.Place] {
			t.Error(b.ID, "needs a room of its own")
		}
		places[b.Place] = true
		var lv []string
		for _, q := range bossQuests {
			if q.Boss == b.ID {
				lv = append(lv, q.Level)
			}
		}
		if slices.Sort(lv); len(lv) > 0 && !slices.Equal(lv, []string{"easy", "medium"}) {
			t.Error(b.ID, "needs one easy and one medium quest", lv)
		}
		if b.Intro == "" || !strings.Contains(string(themes), "\n  "+b.Place+": {") || b.HP < 215 || len(lv) > 0 != strings.Contains(string(art), "\n  "+b.ID+": (g, p)") {
			t.Error(b.ID, "needs an intro, a place and a drawing")
		}
	}
}
func TestEndlessRules(t *testing.T) {
	defer never()()
	r := endless("mixed", "warrior")
	a, met, s := r.players[0], map[string]bool{}, 1
	for floor := range 35 {
		b := r.raid.foe
		if r.raid.room != floor || met[b.ID] {
			t.Fatal("every boss comes once before any returns", floor, b.ID)
		}
		met[b.ID] = true
		asked := map[string]bool{}
		for r.Phase == "battle" {
			asked[a.hero.quest.Slug] = true
			a.hero.hp = a.hero.maxHP / 5
			r.settle(a, 0, good, at(s))
			s++
		}
		own := 0
		for _, q := range bossQuests {
			if q.Boss == b.ID && asked[q.Slug] {
				own++
			}
		}
		if own != 2 && slices.ContainsFunc(bossQuests, func(q Quest) bool { return q.Boss == b.ID }) {
			t.Fatal(b.ID, "asks both of its own quests first", asked)
		}
		if r.Phase != "rest" || len(r.raid.past) != floor+1 {
			t.Fatal(r.Phase, r.raid.past)
		}
		next := grow(r.raid.ahead[0], floor+1)
		r.tick(at(s + 11))
		s += 12
		if now := r.bossView(); now.ID != next.ID || now.HP != next.HP || a.hero.hp != a.hero.maxHP/5+a.hero.maxHP/2 {
			t.Fatal("the next boss is the one that was announced, and a rest heals half", now, next, a.hero.hp)
		}
	}
	a.hero.hp = 1
	if r.tick(r.raid.nextHit); r.Phase != "done" || r.reason != "wiped" || r.raid.won {
		t.Fatal(r.Phase, r.reason)
	}
	if r.again(a) != "" || r.start(a, at(s)) != "" || len(r.raid.past) != 0 {
		t.Fatal("again starts from the first floor")
	}
	r = endless("easy", "bishop", "wizard", "thief")
	r.remove(r.players[2])
	for _, p := range r.players[:2] {
		if p.hero.quest.Level != "easy" {
			t.Error("a Squire starts with easy quests")
		}
	}
	if r.players[0].hero.quest.Slug == r.players[1].hero.quest.Slug {
		t.Error("two heroes hold the same quest")
	}
	if n := depth(t, "mixed", 12, .05, "wizard"); n < 10 {
		t.Error("an expert should get far", n)
	}
	depth(t, "mixed", 12, .05, "wizard", "wizard", "bishop") // must end too
}
func TestEndlessRecord(t *testing.T) {
	r := endless("mixed", "warrior", "bishop")
	if r.endlessRun() != nil {
		t.Error("a run without a win is not a record")
	}
	r.raid.past = []string{"gloop", "peeper"}
	r.remove(r.players[1]) // whoever left still helped to get this far
	if x := r.endlessRun(); x == nil || x.beaten != 2 || x.last != r.raid.foe.Name || len(x.names) != 2 || len(x.clients) != 1 {
		t.Error(x)
	}
}
func TestSkins(t *testing.T) {
	for in, want := range map[string]string{"wizard2": "wizard2", "wizard": "wizard", "bishop2": "wizard", "thief2": "wizard", "": "wizard"} {
		if got := lookOf("wizard", in); got != want {
			t.Error(in, got)
		}
	}
	if classBy(baseOf("wizard2")).ID != "wizard" || okLook("thief2") || !okLook("bishop2") {
		t.Error("a skin is only a look")
	}
}

// depth plays one endless run and returns the number of bosses beaten.
func depth(t *testing.T, level string, secs, miss float64, cls ...string) int {
	r := endless(level, cls...)
	for _, p := range r.players {
		p.conn, p.awayAt = nil, at(1e6)
	}
	next, room := make([]float64, len(cls)), -1
	plan := func(i int, now float64) {
		d := secs
		if r.players[i].hero.quest.Level == "medium" {
			d *= 1.6
		}
		next[i] = now + d*(.7+.6*rand.Float64())
	}
	for s := 0; s < 40000; s++ {
		if r.tick(at(s)); r.Phase == "done" {
			return len(r.raid.past)
		}
		if r.Phase == "battle" && r.raid.room != room {
			room = r.raid.room
			for i := range cls {
				plan(i, float64(s))
			}
		}
		for i, p := range r.players {
			if r.Phase == "battle" && !p.down() && float64(s) >= next[i] {
				if rand.Float64() < miss {
					r.settle(p, 0, wrong, at(s))
					next[i] = float64(s) + 15
				} else {
					r.settle(p, 0, good, at(s))
					plan(i, float64(s))
				}
			}
		}
	}
	t.Error("a run never ended", level, secs, cls)
	return 999
}
func TestEndlessBalance(t *testing.T) {
	withCards = true
	defer func() { withCards = false }()
	mid := func(level string, secs, miss float64, cls ...string) int {
		var l []int
		for range 41 {
			l = append(l, depth(t, level, secs, miss, cls...))
		}
		slices.Sort(l)
		return l[20]
	}
	for _, c := range [][]string{{"warrior"}, {"bishop"}, {"shieldbearer"}, {"wizard"}, {"thief"}, {"warrior", "bishop"}, {"shieldbearer", "wizard", "thief"}, {"bishop", "bishop", "wizard"}} {
		fast, steady, slow, squire := mid("mixed", 25, .1, c...), mid("mixed", 60, .25, c...), mid("mixed", 130, .4, c...), mid("easy", 130, .35, c...)
		t.Logf("%-32v bosses beaten: fast %d, steady %d, slow %d, slow on Squire %d", c, fast, steady, slow, squire)
		if steady < 3 || steady > 20 || fast > 60 || squire < 2 {
			t.Error("endless balance is off for", c)
		}
	}
}
