package main

import (
	"testing"
	"time"
)

func party(level string, cls ...string) *Room {
	r := newRoom("RAID", "endless", level, nil, nil)
	for _, c := range cls {
		r.players = append(r.players, &Player{Token: c, Name: c, Class: c, Avatar: c, ready: true, conn: fakeConn()})
	}
	r.raid.bare = true
	r.begin(t0.Add(-countdown))
	r.raid.foe = Boss{ID: "dummy", Name: "Dummy", HP: 200, Hit: 14, Every: 22} // round numbers for the sums below
	r.raid.bossMax = int(200*partyHP[len(cls)] + .5)
	r.raid.bossHP, r.raid.nextHit = r.raid.bossMax, t0.Add(r.pace())
	r.tick(t0)
	return r
}

// never turns luck off: no dodges, no double strikes.
func never() func() {
	old := roll
	roll = func(float64) bool { return false }
	return func() { roll = old }
}

var good, wrong, typo = Verdict{Kind: "correct"}, Verdict{Kind: "wrong"}, Verdict{Kind: "error"}

// Clock starts in 2027 so settleRaid uses the test's time.
func TestFightRules(t *testing.T) {
	defer never()()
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
	a.hero.quest.Level = "easy" // the first quest can be a medium one
	r.settle(a, 0, good, at(30))
	if r.raid.bossHP != 60 || a.hero.quest.Slug == first {
		t.Fatal("one clear is one strike", r.raid.bossHP)
	}
	r.settle(a, 0, good, at(31))
	if r.Phase != "rest" {
		t.Fatal(r.Phase)
	}
}
func TestClassSkills(t *testing.T) {
	defer never()()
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
	if r.raid.nextHit.Sub(n) != time.Duration(float64(r.pace())*.6) {
		t.Fatal("wizard")
	}
	r.tick(r.raid.nextHit)
	if b.hero.hp != 145 || b.hero.shield != 8 {
		t.Fatal("shield absorbs", b.hero.hp, b.hero.shield)
	}
	r = party("mixed", "thief")
	p := r.players[0]
	if r.tick(r.raid.nextHit); p.hero.hp != 176 {
		t.Fatal(p.hero.hp)
	}
	roll = func(chance float64) bool { return chance >= 25 } // the thief dodges 30% and strikes twice in 25%
	if r.tick(r.raid.nextHit); p.hero.hp != 176 {
		t.Fatal("dodge", p.hero.hp)
	}
	r.settle(p, 0, good, at(3))
	if r.Phase != "rest" {
		t.Fatal("double strike")
	}
}
func TestWipeAndLeave(t *testing.T) {
	defer never()()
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
