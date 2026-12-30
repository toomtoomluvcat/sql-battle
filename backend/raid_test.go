package main

import (
	"math/rand/v2"
	"testing"
	"time"
)

func party(level string, cls ...string) *Room {
	r := newRoom("RAID", "raid", level, nil, nil)
	for _, c := range cls {
		r.players = append(r.players, &Player{Token: c, Name: c, Class: c, Avatar: c, ready: true, conn: fakeConn()})
	}
	r.begin(t0.Add(-countdown))
	r.tick(t0)
	return r
}

var good, wrong, typo = Verdict{Kind: "correct"}, Verdict{Kind: "wrong"}, Verdict{Kind: "error"}

// Clock starts in 2027 so settleRaid uses the test's time.
func TestRaidRules(t *testing.T) {
	r := party("mixed", "warrior")
	a := r.players[0]
	first := a.hero.quest.Slug
	if r.Phase != "battle" || r.raid.bossMax != 200 || a.hero.hp != 210 {
		t.Fatal(r.Phase, r.raid, a.hero.hp)
	}
	r.settle(a, 0, wrong, at(1)) // misses are free
	r.settle(a, 0, typo, at(2))
	if a.hero.hp != 210 || a.misses != 2 {
		t.Fatal("miss", a.hero.hp)
	}
	r.tick(at(23))
	if a.hero.hp != 210 {
		t.Fatal("too early")
	}
	r.tick(at(24)) // then the timed attack lands on schedule
	if a.hero.hp != 196 {
		t.Fatal("timer", a.hero.hp)
	}
	r.settle(a, 0, good, at(30))
	if r.raid.bossHP != 60 || a.hero.quest.Slug == first {
		t.Fatal("one clear is one strike", r.raid.bossHP)
	}
	r.settle(a, 0, good, at(31))
	if r.Phase != "rest" {
		t.Fatal(r.Phase)
	}
	r.tick(at(42))
	if r.Phase != "battle" || r.raid.room != 1 || a.hero.hp != 210 {
		t.Fatal("next room", r.Phase, r.raid.room, a.hero.hp)
	}
	for s := 43; r.Phase != "done" && s < 400; s++ {
		if r.Phase == "battle" {
			r.settle(a, 0, good, at(s))
		}
		r.tick(at(s))
	}
	if !r.raid.won || r.raid.room != 4 || r.reason != "victory" || !r.won(0) {
		t.Fatal("victory", r.Phase, r.raid)
	}
}
func TestClassSkills(t *testing.T) {
	thiefTwice = func(float64) bool { return true }
	defer func() { thiefTwice = func(float64) bool { return rand.IntN(4) == 0 } }()
	r := party("mixed", "bishop", "shieldbearer", "wizard")
	b, s, w := r.players[0], r.players[1], r.players[2]
	if r.raid.bossMax != 540 {
		t.Fatal("party scaling", r.raid.bossMax)
	}
	b.hero.hp, w.hero.hp = 100, 0
	r.settle(b, 0, good, at(1))
	if b.hero.hp != 145 || w.hero.hp != 60 {
		t.Fatal("bishop", b.hero.hp, w.hero.hp)
	}
	r.settle(s, 0, good, at(2))
	if b.hero.shield != 22 {
		t.Fatal("shield")
	}
	n := r.raid.nextHit
	r.settle(w, 0, good, at(3))
	if r.raid.nextHit.Sub(n) != time.Duration(float64(r.pace())*wizardDelay) {
		t.Fatal("wizard")
	}
	r.tick(r.raid.nextHit)
	if b.hero.hp != 145 || b.hero.shield != 8 {
		t.Fatal("shield absorbs", b.hero.hp, b.hero.shield)
	}
	r = party("mixed", "thief")
	p := r.players[0]
	for i, want := range []int{176, 162, 162, 148} {
		if r.tick(r.raid.nextHit); p.hero.hp != want {
			t.Fatal("dodges every third attack", i, p.hero.hp)
		}
	}
	r.settle(p, 0, good, at(3))
	if r.Phase != "rest" {
		t.Fatal("double strike")
	}
}
func TestRaidWipeAndLeave(t *testing.T) {
	r := party("mixed", "warrior", "thief")
	a, b := r.players[0], r.players[1]
	r.remove(b)
	if r.Phase != "battle" {
		t.Fatal("one ally leaving must not end it")
	}
	if r.settle(a, 0, wrong, at(1)); len(r.log) == 0 || r.log[len(r.log)-1]["kind"] != "failed" {
		t.Fatal("the log keeps battle events", r.log)
	}
	a.hero.hp = 5
	r.tick(r.raid.nextHit)
	if r.Phase != "done" || r.reason != "wiped" || r.raid.won {
		t.Fatal(r.Phase, r.reason)
	}
	if m := r.again(a); m != "" || len(r.players) != 1 || r.start(a, at(9)) != "" || r.Phase != "count" || len(r.log) != 0 {
		t.Fatal("retry alone", m, r.Phase, len(r.players))
	}
}

// Plays whole raids at a steady pace. secs is the time one hero needs for an easy quest; medium takes 60% longer.
func simulate(level string, secs float64, miss float64, cls ...string) bool {
	r := party(level, cls...)
	for _, p := range r.players { // no connection: skip building messages nobody reads
		p.conn, p.awayAt = nil, at(1e6)
	}
	next := make([]float64, len(cls))
	plan := func(i int, now float64) {
		d := secs
		if r.players[i].hero.quest.Level == "medium" {
			d *= 1.6
		}
		next[i] = now + d*(.7+.6*rand.Float64())
	}
	for i := range cls {
		plan(i, 0)
	}
	room := 0
	for s := 0; s < 6000 && r.Phase != "done"; s++ {
		r.tick(at(s))
		if r.raid.room != room {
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
	return r.raid.won
}
func TestRaidBalance(t *testing.T) {
	rate := func(level string, secs, miss float64, cls ...string) int {
		w := 0
		for range 100 {
			if simulate(level, secs, miss, cls...) {
				w++
			}
		}
		return w
	}
	for _, c := range classes {
		steady, slow, squire := rate("mixed", 60, .25, c.ID), rate("mixed", 130, .4, c.ID), rate("easy", 130, .35, c.ID)
		t.Logf("solo %-13s steady %d%%  slow %d%%  slower player on Squire %d%%", c.ID, steady, slow, squire)
		if steady < 60 || slow > 70 || squire < 60 {
			t.Error("solo balance is off for", c.ID)
		}
	}
	for _, p := range [][]string{{"warrior", "bishop"}, {"shieldbearer", "wizard", "thief"}, {"warrior", "bishop", "wizard"}, {"warrior", "warrior", "warrior"}} {
		steady, slow := rate("mixed", 60, .25, p...), rate("mixed", 150, .4, p...)
		t.Logf("party %v steady %d%%  slow %d%%", p, steady, slow)
		if steady < 60 {
			t.Error("party balance is off for", p)
		}
	}
}
