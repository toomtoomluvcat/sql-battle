package main

import (
	"math"
	"math/rand/v2"
	"slices"
	"time"
)

// In endless mode the bosses are random and never run out.
// Every floor is harder than the one before it. The party rests, but does not heal fully.
const (
	floorHP, floorHit, floorPace = .08, .07, .02   // added per floor
	floorMore                    = .004            // times the floor squared: deep bosses keep up with the cards
	fastest                      = .6              // the attack timer never gets shorter than this share
	restHeal, wakeHeal           = .5, .4          // share of the HP that a rest gives back
	tiring, leastDelay           = .02, .15        // the wizard's delay shrinks per floor, or a fast wizard would never be hit
	introFor                     = 2 * time.Second // the card with the name of the boss
	squireMedium                 = 5               // the first floor where a Squire meets medium quests
)

// lookAhead keeps a few bosses waiting, for the cards that show or choose them.
func (r *Room) lookAhead() {
	for len(r.raid.ahead) < aheadSize {
		r.raid.ahead = append(r.raid.ahead, r.drawBoss())
	}
}

// drawBoss takes the next boss from a shuffled bag, so nobody comes back before everyone had a turn.
func (r *Room) drawBoss() Boss {
	if len(r.raid.bag) == 0 {
		r.raid.bag = slices.Clone(bosses)
		rand.Shuffle(len(r.raid.bag), func(a, b int) { r.raid.bag[a], r.raid.bag[b] = r.raid.bag[b], r.raid.bag[a] })
		if last := len(r.raid.bag) - 1; len(r.raid.ahead) > 0 && r.raid.bag[last].ID == r.raid.ahead[len(r.raid.ahead)-1].ID {
			r.raid.bag[0], r.raid.bag[last] = r.raid.bag[last], r.raid.bag[0]
		}
	}
	last := len(r.raid.bag) - 1
	b := r.raid.bag[last]
	r.raid.bag = r.raid.bag[:last]
	return b
}

// grow makes a boss as strong as its floor, counted from 0.
func grow(b Boss, floor int) Boss {
	n := float64(floor)
	b.HP = int(math.Round(float64(b.HP) * (1 + floorHP*n + floorMore*n*n)))
	b.Hit = int(math.Round(float64(b.Hit) * (1 + floorHit*n + floorMore*n*n)))
	b.Every = int(math.Round(float64(b.Every) * max(fastest, 1-floorPace*n)))
	return b
}
func (r *Room) enterFloor(i int, start time.Time) {
	r.raid.room = i
	r.raid.foe = grow(r.raid.ahead[0], i)
	r.raid.ahead = r.raid.ahead[1:]
	r.lookAhead()
	r.raid.bossMax = int(math.Round(float64(r.raid.foe.HP)*partyHP[len(r.players)]/10) * 10)
	r.raid.bossHP = max(10, r.raid.bossMax-r.raid.carry)
	r.raid.nextHit = start.Add(introFor + r.pace() + time.Duration(r.best("late")*float64(time.Second)))
	r.raid.regenAt, r.raid.carry = start.Add(regenStep), 0
	aegis := 0.0
	for _, p := range r.active() {
		aegis = max(aegis, p.spell("aegis"))
	}
	if r.raid.bare && i > 0 {
		r.wake()
	}
	for _, p := range r.players {
		h := &p.hero
		if h.maxHP == 0 { // left the raid
			continue
		}
		h.shield = min(int(deck.Cap["shield"]), round(p.spell("start")+aegis))
		h.struck, h.pardoned = false, false
		for _, q := range bossQuests { // a boss that returns asks its own quests again
			if q.Boss == r.raid.foe.ID {
				delete(h.seen, q.Slug)
			}
		}
		r.nextQuest(p)
	}
}

// wake is the rest after a boss: the fallen get up, and everyone else heals.
func (r *Room) wake() {
	for _, p := range r.active() {
		h := &p.hero
		if h.hp <= 0 {
			h.hp = int(float64(h.maxHP) * wakeHeal)
		} else {
			h.hp = min(h.maxHP, h.hp+int(float64(h.maxHP)*min(1, restHeal+p.sum("rest")/100)))
		}
	}
}

// nextWild gives a hero one of the boss's own two quests, in random order. After those it draws from all the others.
func (r *Room) nextWild(p *Player) {
	floor := r.raid.room
	free := func(q Quest) bool {
		return !p.hero.seen[q.Slug] && !slices.ContainsFunc(r.players, func(x *Player) bool { return x != p && x.hero.quest.Slug == q.Slug })
	}
	var pool []Quest
	for _, q := range bossQuests {
		if q.Boss == r.raid.foe.ID && free(q) && (r.Level != "easy" || q.Level == "easy" || floor >= squireMedium) {
			pool = append(pool, q)
		}
	}
	if len(pool) == 0 {
		hard := map[string]float64{"easy": .08 * float64(max(0, floor-squireMedium+1)), "mixed": .2 + .08*float64(floor), "medium": 1}[r.Level]
		lv := "easy"
		if rand.Float64() < min(hard, 1) {
			lv = "medium"
		}
		others := slices.Concat(quests, storyQuests)
		for try := 0; try < 2 && len(pool) == 0; try++ {
			for _, q := range others {
				if q.Level == lv && free(q) {
					pool = append(pool, q)
				}
			}
			if len(pool) == 0 { // everything has been solved once: start over
				for _, q := range others {
					if q.Slug != p.hero.quest.Slug {
						delete(p.hero.seen, q.Slug)
					}
				}
			}
		}
	}
	r.give(p, pool[rand.IntN(len(pool))])
}

// bossView is the boss in front of the party. What comes next is a secret, unless a card shows it.
func (r *Room) bossView() *Boss {
	if r.Mode != "endless" || r.raid.foe.ID == "" {
		return nil
	}
	return &r.raid.foe
}
