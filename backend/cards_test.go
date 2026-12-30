package main

import (
	"math/rand/v2"
	"os"
	"slices"
	"strings"
	"testing"
	"time"
)

// hold starts a fight with a dummy boss and gives every hero some cards.
func hold(t *testing.T, cls string, cards ...string) (*Room, *Player) {
	r := party("mixed", strings.Fields(cls)...)
	p := r.players[0]
	for _, id := range cards {
		if cardBy(id) == nil {
			t.Fatal("no card", id)
		}
		p.take(id)
	}
	p.hero.quest.Level = "easy"
	r.raid.bossMax, r.raid.bossHP = 1000, 1000
	return r, p
}
func TestDeck(t *testing.T) {
	art, _ := os.ReadFile("../frontend/lib/cardart.ts")
	code, _ := os.ReadFile("cards.go")
	src, _ := os.ReadFile("endless.go")
	seen, own := map[string]bool{}, map[string]int{}
	for _, c := range deck.Cards {
		own[c.Of]++
		if seen[c.ID] || c.Max < 1 || c.Name == "" || !slices.ContainsFunc(deck.Rarity, func(x Rarity) bool { return x.ID == c.R }) {
			t.Error("bad card", c.ID)
		}
		seen[c.ID] = true
		if !strings.Contains(string(art), "\n  "+c.Art+": [") {
			t.Error(c.ID, "has no picture")
		}
		for k := range c.E {
			if !strings.Contains(string(code)+string(src), `"`+k+`"`) && k != "redraw" {
				t.Error(c.ID, "promises", k, "but no rule uses it")
			}
			if !strings.Contains(c.Text, "{"+k+"}") && k != "redraw" && k != "pardon" {
				t.Error(c.ID, "does not say", k)
			}
		}
	}
	for _, c := range classes {
		if own[c.ID] != 3 || c.Attack == 0 || c.Text == "" || strings.Contains(c.Text, "{") {
			t.Error(c.ID, own[c.ID], c)
		}
	}
}
func TestCardEffects(t *testing.T) {
	defer never()()
	dealt := func(cls string, want int, set func(*Room, *Player), cards ...string) {
		t.Helper()
		r, p := hold(t, cls, cards...)
		if set != nil {
			set(r, p)
		}
		r.settle(p, 0, good, at(1))
		if got := 1000 - r.raid.bossHP; got != want {
			t.Error(cls, cards, "dealt", got, "not", want)
		}
	}
	struck := func(_ *Room, p *Player) { p.hero.struck = true }
	hurt := func(_ *Room, p *Player) { p.hero.hp = p.hero.maxHP / 3 }
	dealt("warrior", 140, nil)
	dealt("warrior", 170, nil, "giantoath", "giantoath")
	dealt("warrior", 140, nil, "bloodmoon")
	dealt("warrior", 180, hurt, "bloodmoon")
	dealt("bishop", 108, nil, "whetstone")
	dealt("bishop", 140, nil, "banner")
	dealt("bishop", 100, struck, "banner")
	dealt("bishop", 160, nil, "echo")
	dealt("bishop", 120, nil, "sling")
	dealt("bishop", 170, nil, "pact")
	dealt("bishop warrior", 108, nil, "knot")
	dealt("wizard", 115+126, func(_ *Room, p *Player) { p.hero.clears = 2 }, "comet")
	dealt("bishop", 127, func(_ *Room, p *Player) { p.hero.hp -= 45 }, "bell")
	roll = func(float64) bool { return true }
	dealt("thief", 240, nil, "twin") // one more strike, and the shadow for 40%
	dealt("warrior", 280, nil, "gambler")
	roll = func(float64) bool { return false }

	r, p := hold(t, "bishop", "embers")
	p.hero.hp = 50
	if r.settle(p, 0, good, at(1)); p.hero.hp != 50+45+10 {
		t.Error("embers", p.hero.hp)
	}
	r, p = hold(t, "warrior", "tonic", "toast", "moss")
	p.hero.hp = 100
	if r.settle(p, 0, good, at(1)); p.hero.maxHP != 230 || p.hero.hp != 100+11 { // 6% of 140, and 4 at 70 magic
		t.Error("tonic, toast, moss", p.hero.maxHP, p.hero.hp)
	}
	r, p = hold(t, "shieldbearer", "bulwark", "thornmail")
	r.settle(p, 0, good, at(1))
	if n := r.raid.bossHP; p.hero.shield != 28 {
		t.Error("bulwark", p.hero.shield)
	} else if r.tick(r.raid.nextHit); r.raid.bossHP != n-20 || p.hero.shield != 14 {
		t.Error("thorns", r.raid.bossHP, p.hero.shield)
	}
	r, p = hold(t, "warrior", "storm", "pardon")
	r.raid.bossHP = 6
	if r.tick(r.raid.nextHit); r.raid.bossHP != 1 || r.Phase != "battle" || p.hero.hp != 210 {
		t.Error("lightning never finishes a boss, and the first attack is pardoned", r.raid.bossHP, p.hero.hp)
	}
	if r.tick(r.raid.nextHit); p.hero.hp != 196 {
		t.Error("only the first attack", p.hero.hp)
	}
	r, p = hold(t, "wizard", "moonwell")
	p.hero.hp, r.raid.regenAt, r.raid.nextHit = 100, at(10), at(500)
	if r.tick(at(31)); p.hero.hp != 103 {
		t.Error("regen", p.hero.hp)
	}
	r, p = hold(t, "wizard", "hourglass")
	n := r.raid.nextHit
	if r.settle(p, 0, good, at(1)); r.raid.nextHit.Sub(n) != time.Duration(float64(r.pace())*.75) {
		t.Error("hourglass", r.raid.nextHit.Sub(n))
	}
	r, p = hold(t, "warrior", "phoenix")
	p.hero.hp = 3
	if r.tick(r.raid.nextHit); p.hero.hp != 105 || r.Phase != "battle" {
		t.Error("phoenix", p.hero.hp, r.Phase)
	}
	p.hero.hp = 3
	if r.tick(r.raid.nextHit); r.Phase != "done" {
		t.Error("only once", r.Phase)
	}
	r, p = hold(t, "warrior", "cleaver", "porridge", "bedroll", "sand", "borrowed")
	r.raid.bossHP, p.hero.hp = 40, 21
	r.settle(p, 0, good, at(1))
	r.raid.room++
	r.enterFloor(1, at(5))
	if r.raid.bossMax-r.raid.bossHP != 100 || p.hero.shield != 7 || p.hero.hp != 21+121 {
		t.Error("cleaver, porridge, bedroll", r.raid.bossMax-r.raid.bossHP, p.hero.shield, p.hero.hp)
	}
	if w := r.raid.nextHit.Sub(at(5)); w != introFor+r.pace()+12*time.Second || r.slowed() != .06 {
		t.Error("slow and late", w)
	}
	r, p = hold(t, "bishop warrior", "seconddawn")
	r.players[1].hero.hp = 0
	if r.settle(p, 0, good, at(1)); r.players[1].hero.hp != 210 {
		t.Error("second dawn", r.players[1].hero.hp)
	}
	r, _ = hold(t, "shieldbearer thief", "aegis")
	if r.enterFloor(0, at(1)); r.players[1].hero.shield != 32 {
		t.Error("aegis is for the party", r.players[1].hero.shield)
	}
}
func TestDraft(t *testing.T) {
	withCards = true
	defer func() { withCards = false }()
	r := endless("mixed", "thief", "warrior")
	a, b := r.players[0], r.players[1]
	if r.Phase != "draft" || len(a.hero.offer) != 3 || len(b.hero.offer) != 3 || r.bossView() != nil {
		t.Fatal(r.Phase, a.hero.offer)
	}
	for _, p := range r.players {
		for _, id := range p.hero.offer {
			if c := cardBy(id); c.Of != "" && c.Of != p.Class {
				t.Error("card of another class", id)
			}
		}
	}
	want := a.hero.offer[1]
	r.pickCard(a, 7, at(1))
	r.pickCard(a, 1, at(1))
	r.pickCard(a, 0, at(1)) // the choice stands
	if a.hero.cards[want] != 1 || len(a.hero.cards) != 1 {
		t.Fatal(a.hero.cards)
	}
	if r.tick(at(5)); r.Phase != "draft" {
		t.Fatal("it waits for the others")
	}
	r.pickCard(b, 0, at(6))
	if r.tick(at(8)); r.Phase != "battle" || r.raid.room != 0 || a.hero.quest.Slug == "" {
		t.Fatal(r.Phase, r.raid.room)
	}
	r.raid.bossHP = 1
	r.settle(a, 0, good, at(9))
	if r.Phase != "rest" {
		t.Fatal(r.Phase)
	}
	a.hero.cards, b.hero.cards = map[string]int{"dice": 1, "compass": 1, "fan": 1}, map[string]int{}
	if r.tick(at(12)); r.Phase != "draft" || r.raid.room != 1 || len(a.hero.offer) != 4 || len(b.hero.offer) != 3 {
		t.Fatal("the next room starts with a card", r.Phase, r.raid.room, a.hero.offer)
	}
	if v := r.aheadView(a); len(v) != 2 || len(r.aheadView(b)) != 0 || v[0]["about"] != nil {
		t.Fatal("a compass shows two bosses, and only to its owner", v)
	}
	r.redraw(a)
	r.redraw(a)
	if a.hero.cards["dice"] != 0 || len(a.hero.offer) != 4 {
		t.Fatal("dice", a.hero.cards)
	}
	other, left := r.raid.ahead[1].ID, r.raid.ahead[0].ID
	r.aim(a, 1)
	r.aim(b, 1) // has no compass
	a.hero.offer[0] = "tonic"
	r.pickCard(a, 0, at(13))
	if r.tick(at(40)); r.Phase != "battle" || r.raid.foe.ID != other || r.raid.ahead[0].ID != left || len(b.hero.cards) != 1 {
		t.Fatal("whoever is slow gets a card, and the compass decides", r.Phase, r.raid.foe.ID, other, b.hero.cards)
	}
	r.raid.bossHP = 1
	r.settle(b, 0, good, at(41))
	r.tick(at(44))
	r.pickCard(a, 0, at(45))
	if r.remove(b); time.Until(r.raid.draftEnd) > 2*time.Second && r.raid.draftEnd.After(at(47)) {
		t.Fatal("nobody waits for a player who left")
	}
}

// Luck has to help, and no pile of cards may break the stats.
func TestOffers(t *testing.T) {
	count := func(luck int) (n int) {
		r := party("mixed", "warrior", "thief")
		p := r.players[0]
		p.hero.cards = map[string]int{"locket": luck}
		for range 3000 {
			for _, id := range r.offer(p) {
				if c := cardBy(id); c.R == "epic" || c.R == "legendary" {
					n++
				}
			}
		}
		return
	}
	if a, b := count(0), count(4); float64(b) < float64(a)*1.2 {
		t.Error("luck does nothing", a, b)
	}
	r := party("mixed", "thief", "warrior")
	p := r.players[0]
	for range 400 {
		o := r.offer(p)
		if len(o) == 0 {
			break
		}
		p.take(o[rand.IntN(len(o))])
	}
	for id, n := range p.hero.cards {
		if n > cardBy(id).Max {
			t.Error("too many", id, n)
		}
	}
	if p.dodge() > 60 || p.luck() > 100 || len(r.offer(p)) > 4 {
		t.Error(p.dodge(), p.luck(), r.offer(p))
	}
}
