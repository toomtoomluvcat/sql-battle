package main

import (
	"testing"
	"time"
)

var t0 = time.Date(2027, 1, 1, 12, 0, 0, 0, time.UTC)

func fakeConn() *Client { return &Client{out: make(chan []byte, 100000), stop: func() {}} }
func duel(t *testing.T) (*Room, *Player, *Player) {
	r := newRoom("TEST", "duel", "mixed", nil, nil)
	for _, n := range []string{"A", "B"} {
		p := &Player{Token: n, Name: n, ready: true, conn: fakeConn()}
		r.players = append(r.players, p)
	}
	r.begin(t0.Add(-countdown))
	r.tick(t0)
	if r.Phase != "battle" {
		t.Fatal(r.Phase)
	}
	return r, r.players[0], r.players[1]
}
func at(s int) time.Time { return t0.Add(time.Duration(s) * time.Second) }

func TestScoring(t *testing.T) {
	r, a, b := duel(t)
	r.settle(a, 0, Verdict{Kind: "correct"}, at(0))
	r.settle(b, 0, Verdict{Kind: "correct"}, at(300))
	r.settle(b, 1, Verdict{Kind: "wrong"}, at(300))
	r.settle(b, 1, Verdict{Kind: "error"}, at(300))
	r.settle(b, 1, Verdict{Kind: "fault"}, at(300))
	r.settle(a, 0, Verdict{Kind: "correct"}, at(301)) // a second clear changes nothing
	if a.score != 250 || b.score != 140-60 || b.misses != 2 || worth(4, duelLength) != 240 {
		t.Fatal(a.score, b.score, b.misses, worth(4, duelLength))
	}
	r.tick(r.endAt)
	if r.Phase != "done" || r.winner != 0 || r.reason != "time" {
		t.Fatal(r.Phase, r.winner, r.reason)
	}
}
func TestDraw(t *testing.T) {
	r := newRoom("T", "duel", "mixed", nil, nil)
	seen := map[string]bool{}
	for i := range 5 {
		r.draw()
		if len(r.quests) != 5 || r.quests[2].Level != "easy" || r.quests[3].Level != "medium" {
			t.Fatal(i, r.quests)
		}
		for _, q := range r.quests {
			if seen[q.Slug] {
				t.Fatal("repeat", q.Slug)
			}
			seen[q.Slug] = true
		}
	}
	for _, l := range []string{"easy", "medium"} {
		r.Level = l
		for range 9 {
			if r.draw(); len(r.quests) != 5 {
				t.Fatal(l, len(r.quests))
			}
		}
	}
}
func TestItemRules(t *testing.T) {
	r, a, b := duel(t)
	a.gold, b.gold = 1000, 1000
	ok := func(p *Player, id string, s int) {
		t.Helper()
		if m := r.use(p, id, at(s)); m != "" {
			t.Fatal(id, s, m)
		}
	}
	no := func(p *Player, id string, s int) {
		t.Helper()
		g := p.gold
		if m := r.use(p, id, at(s)); m == "" || p.gold != g {
			t.Fatal("should refuse for free:", id, s)
		}
	}
	no(a, "slime", 10) // peace at the start
	ok(a, "slime", 40)
	no(a, "mirror", 45) // one curse at a time
	no(a, "mirror", 60) // grace until 64
	ok(a, "mirror", 65)
	no(a, "slime", 83) // own cooldown until 85
	no(b, "cleanse", 100)
	ok(b, "aegis", 100)
	g := a.gold
	ok(a, "frost", 105)
	if b.curse == "frost" || !b.shieldUntil.IsZero() || a.gold != g-50 {
		t.Fatal("shield must absorb and the caster must pay")
	}
	no(a, "pickpocket", 110)
	b.lines = 4
	ok(a, "pickpocket", 110)
	ok(a, "fog", 125)
	ok(a, "topsy", 140) // allowed while fog lasts
	ok(b, "cleanse", 141)
	if b.curse != "" || !b.fogUntil.IsZero() {
		t.Fatal("cleanse")
	}
	ok(b, "blessing", 150)
	s := b.score
	r.settle(b, 0, Verdict{Kind: "wrong"}, at(151))
	if b.score != s || b.blessed {
		t.Fatal("blessing")
	}
	ok(b, "courage", 160)
	r.settle(b, 0, Verdict{Kind: "correct"}, at(0))
	if b.got[0] != 270 {
		t.Fatal("courage", b.got[0])
	}
	b.q = 1
	ok(b, "oracle", 170)
	no(b, "oracle", 210)
	a.gold = 5
	no(a, "shrink", 300)
	no(a, "nonsense", 300)
	b.conn = nil
	a.gold = 500
	no(a, "ink", 310)
}

// Even a rival with endless gold can't keep someone cursed most of the time.
func TestCurseCeiling(t *testing.T) {
	r, a, b := duel(t)
	b.lines, a.gold = 5, 1e9
	cursed := 0
	for s := 0; s < 600; s++ {
		for _, it := range items {
			if it.Kind == "curse" && it.ID != "fog" {
				r.use(a, it.ID, at(s))
			}
		}
		if at(s).Before(b.curseUntil) {
			cursed++
		}
	}
	if cursed > 300 {
		t.Fatalf("cursed %d of 600 seconds", cursed)
	}
	// With normal income the share is far lower.
	r, a, b = duel(t)
	b.lines, cursed = 5, 0
	uses := 0
	for s := 0; s < 600; s++ {
		r.tick(at(s))
		for _, it := range items {
			if it.Kind == "curse" && it.ID != "fog" && r.use(a, it.ID, at(s)) == "" {
				uses++
			}
		}
		if at(s).Before(b.curseUntil) {
			cursed++
		}
	}
	t.Logf("normal gold: %d curses, %d of 600 seconds", uses, cursed)
	if cursed > 90 || uses > 8 {
		t.Fatal("too strong", uses, cursed)
	}
}
func TestAwayAndRematch(t *testing.T) {
	r, a, b := duel(t)
	b.conn, b.awayAt = nil, at(10)
	r.tick(at(60))
	if r.Phase != "battle" {
		t.Fatal("too early")
	}
	r.tick(at(71))
	if r.Phase != "done" || r.winner != 0 || r.reason != "forfeit" {
		t.Fatal(r.Phase, r.winner)
	}
	b.conn = fakeConn()
	first := r.quests[0].Slug
	if r.again(b) == "" || r.again(a) != "" || r.Phase != "lobby" || a.ready || b.ready {
		t.Fatal("only the host reopens the room, and characters unlock")
	}
	if r.start(b, at(80)) == "" || r.start(a, at(80)) == "" {
		t.Fatal("must wait for the host and for everyone to be ready")
	}
	b.ready = true
	if m := r.start(a, at(81)); m != "" || r.Phase != "count" || a.score != 0 || r.quests[0].Slug == first {
		t.Fatal("rematch", m, r.Phase)
	}
}
func TestDuelAlone(t *testing.T) {
	r := newRoom("SOLO", "duel", "easy", nil, nil)
	a := &Player{Token: "a", Name: "a", conn: fakeConn()}
	r.players = []*Player{a}
	if m := r.start(a, t0.Add(-countdown)); m != "" {
		t.Fatal(m)
	}
	r.tick(t0)
	a.gold = 500
	if r.use(a, "slime", at(50)) == "" || r.use(a, "blessing", at(50)) != "" {
		t.Fatal("alone, only boons work")
	}
	for q := range 5 {
		r.settle(a, q, Verdict{Kind: "correct"}, at(60))
	}
	if r.Phase != "done" || r.winner != 0 {
		t.Fatal(r.Phase, r.winner)
	}
}
