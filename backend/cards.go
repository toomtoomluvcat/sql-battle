package main

import (
	"math"
	"math/rand/v2"
	"slices"
	"strconv"
	"strings"
	"time"
)

// Cards make every endless run different. Before each boss room a hero takes one card out of three, and keeps it until the run ends.
// data/cards.json holds all the numbers. The website shows the same file, so a card can't say one thing and do another.
type Card struct {
	ID    string             `json:"id"`
	Name  string             `json:"name"`
	Of    string             `json:"of,omitempty"`  // only for this class
	Not   string             `json:"not,omitempty"` // useless for this class
	R     string             `json:"r"`
	Max   int                `json:"max"`
	Art   string             `json:"art"`
	E     map[string]float64 `json:"e"` // what one copy adds
	Text  string             `json:"text"`
	Party bool               `json:"party,omitempty"` // needs an ally
	Once  bool               `json:"once,omitempty"`
}
type Rarity struct {
	ID     string  `json:"id"`
	Name   string  `json:"name"`
	Weight float64 `json:"weight"`
	Luck   float64 `json:"luck"` // how much of the weight 100 luck adds
}

// Deck is the whole of data/cards.json.
type Deck struct {
	Rarity  []Rarity           `json:"rarity"`
	Cap     map[string]float64 `json:"cap"`
	Classes map[string]struct {
		HP     int                `json:"hp"`
		Attack float64            `json:"attack"`
		Dodge  float64            `json:"dodge"`
		Luck   float64            `json:"luck"`
		Magic  float64            `json:"magic"`
		Text   string             `json:"text"`
		E      map[string]float64 `json:"e"`
	} `json:"classes"`
	Cards []Card `json:"cards"`
}

const (
	draftFor  = 25 * time.Second // a card is picked for whoever is slower
	draftOver = 1100 * time.Millisecond
	aheadSize = 6
	riseHeal  = 60 // HP of an ally that a bishop raises
	regenStep = 10 * time.Second
)

var (
	deck Deck
	// roll is true in chance of 100 cases. The tests replace it.
	roll = func(chance float64) bool { return rand.Float64()*100 < chance }
)

// dealClasses gives every class its numbers from the deck.
func dealClasses() {
	for i := range classes {
		c := &classes[i]
		d := deck.Classes[c.ID]
		c.HP, c.Attack, c.Dodge, c.Luck, c.Magic, c.Text = d.HP, d.Attack, d.Dodge, d.Luck, d.Magic, d.Text
		for k, v := range d.E {
			c.Text = strings.ReplaceAll(c.Text, "{"+k+"}", strconv.Itoa(int(v)))
		}
	}
}
func cardBy(id string) *Card {
	if i := slices.IndexFunc(deck.Cards, func(c Card) bool { return c.ID == id }); i >= 0 {
		return &deck.Cards[i]
	}
	return nil
}

// sum adds up one number over all the cards of a hero.
func (p *Player) sum(k string) (n float64) {
	for id, have := range p.hero.cards {
		n += cardBy(id).E[k] * float64(have)
	}
	return
}

// The stats of a hero in endless mode, with cards.
func (p *Player) attack() float64 { return classBy(p.Class).Attack + p.sum("attack") }
func (p *Player) dodge() float64 {
	return min(deck.Cap["dodge"], classBy(p.Class).Dodge+p.sum("dodge"))
}
func (p *Player) luck() float64  { return min(deck.Cap["luck"], classBy(p.Class).Luck+p.sum("luck")) }
func (p *Player) magic() float64 { return classBy(p.Class).Magic + p.sum("magic") }

// spell is a card number that magic makes stronger. gift is a number of the class itself, which already counts the magic a class starts with.
func (p *Player) spell(k string) float64 { return p.sum(k) * p.magic() / 100 }
func (p *Player) gift(k string) float64 {
	return deck.Classes[p.Class].E[k] * p.magic() / classBy(p.Class).Magic
}
func (p *Player) half() bool { return p.hero.hp*2 < p.hero.maxHP }

// active heroes are still part of the run, even when they have fallen.
func (r *Room) active() (l []*Player) {
	for _, p := range r.players {
		if p.hero.maxHP > 0 {
			l = append(l, p)
		}
	}
	return
}

// best is the highest value of a card number in the party, for cards that change the boss.
func (r *Room) best(k string) (n float64) {
	for _, p := range r.active() {
		n = max(n, p.sum(k))
	}
	return
}

// offer draws the cards that a hero can choose from: first a rarity by luck, then a card of it. Class cards count twice.
func (r *Room) offer(p *Player) []string {
	free := func(c Card, out []string) bool {
		return (c.Of == "" || c.Of == p.Class) && c.Not != p.Class && (!c.Party || len(r.active()) > 1) && p.hero.cards[c.ID] < c.Max && !slices.Contains(out, c.ID)
	}
	out, n := []string{}, 3
	if p.sum("cards") > 0 {
		n = int(p.sum("cards"))
	}
	for len(out) < n {
		total := 0.0
		for _, x := range deck.Rarity {
			total += x.Weight * (1 + x.Luck*p.luck()/100)
		}
		at, want := rand.Float64()*total, deck.Rarity[0].ID
		for _, x := range deck.Rarity {
			if at -= x.Weight * (1 + x.Luck*p.luck()/100); at < 0 {
				want = x.ID
				break
			}
		}
		var pool, any []string
		for _, c := range deck.Cards {
			if !free(c, out) {
				continue
			}
			for range map[bool]int{true: 2, false: 1}[c.Of != ""] {
				if any = append(any, c.ID); c.R == want {
					pool = append(pool, c.ID)
				}
			}
		}
		if len(pool) == 0 {
			pool = any
		}
		if len(pool) == 0 {
			break
		}
		out = append(out, pool[rand.IntN(len(pool))])
	}
	return out
}

// beginDraft lets everyone choose a card before the next room. The boss waits.
func (r *Room) beginDraft(now time.Time) {
	r.Phase, r.raid.draftEnd = "draft", now.Add(draftFor)
	for _, p := range r.active() {
		p.hero.offer, p.hero.picked, p.hero.choice = r.offer(p), "", 0
	}
}
func (p *Player) take(id string) {
	h, c := &p.hero, cardBy(id)
	if h.cards == nil {
		h.cards = map[string]int{}
	}
	h.cards[id]++
	h.picked = id
	if n := int(c.E["hp"]); n > 0 {
		h.maxHP += n
		if h.hp > 0 {
			h.hp += n
		}
	}
	if n := c.E["cost"]; n > 0 {
		h.maxHP = int(math.Round(float64(h.maxHP) * (1 - n/100)))
		h.hp = min(h.hp, h.maxHP)
	}
}

// pickCard takes card i of the offer. The draft ends shortly after the last one.
func (r *Room) pickCard(p *Player, i int, now time.Time) {
	if r.Mode != "endless" || r.Phase != "draft" || p.hero.maxHP == 0 || p.hero.picked != "" || i < 0 || i >= len(p.hero.offer) {
		return
	}
	p.take(p.hero.offer[i])
	r.event("took", p, map[string]any{"card": p.hero.picked})
	if !slices.ContainsFunc(r.active(), func(x *Player) bool { return x.hero.picked == "" && x.conn != nil }) {
		r.raid.draftEnd = now.Add(draftOver)
	}
}

// redraw spends one Dice of the Fae on new cards.
func (r *Room) redraw(p *Player) {
	if r.Mode != "endless" || r.Phase != "draft" || p.hero.picked != "" || p.hero.cards["dice"] == 0 {
		return
	}
	if p.hero.cards["dice"]--; p.hero.cards["dice"] == 0 {
		delete(p.hero.cards, "dice")
	}
	p.hero.offer = r.offer(p)
}

// aim marks which of the next two bosses the holder of a compass wants.
func (r *Room) aim(p *Player, i int) {
	if r.Mode == "endless" && r.Phase == "draft" && i >= 0 && i < int(p.sum("choose")) {
		p.hero.choice = i
	}
}
func (r *Room) endDraft(now time.Time) {
	var holders []*Player
	for _, p := range r.active() {
		if p.sum("choose") > 0 && p.hero.picked != "compass" { // a new compass works from the next room on
			holders = append(holders, p)
		}
		if p.hero.picked == "" && len(p.hero.offer) > 0 {
			p.take(p.hero.offer[rand.IntN(len(p.hero.offer))])
			r.event("took", p, map[string]any{"card": p.hero.picked, "why": "time"})
		}
		p.hero.offer = nil
	}
	if len(holders) > 0 { // two compasses: fate picks who decides
		if i := holders[rand.IntN(len(holders))].hero.choice; i > 0 && i < len(r.raid.ahead) {
			b := r.raid.ahead[i]
			r.raid.ahead = slices.Insert(slices.Delete(r.raid.ahead, i, i+1), 0, b)
		}
	}
	r.Phase = "battle"
	r.enterFloor(r.raid.room, now)
}

// blow works out what a solved quest does in endless mode: the damage, and which cards had a part in it.
func (r *Room) blow(p *Player, now time.Time) (int, []string) {
	h, fx := &p.hero, []string{}
	d := 100.0
	if h.quest.Level == "medium" {
		d = 150
	}
	power, allies := p.attack(), 0
	for _, x := range r.active() {
		if x != p && !x.down() {
			allies++
		}
	}
	power += p.sum("ally") * float64(allies)
	if n := p.sum("fury"); n > 0 && p.half() {
		power, fx = power+n, append(fx, "bloodmoon")
	}
	d *= power / 100
	if r.raid.bossHP*2 > r.raid.bossMax {
		d *= 1 + p.sum("small")/100
	}
	hits := 1.0
	if n := p.gift("twice"); n > 0 && roll(min(deck.Cap["twice"], n+p.sum("twice"))) {
		hits, fx = hits+1, append(fx, "twice")
	}
	if n := p.sum("twin"); n > 0 && roll(n) {
		hits, fx = hits+cardBy("twin").E["part"]/100, append(fx, "twin")
	}
	first := !h.struck
	if n := p.sum("echo"); n > 0 && first {
		hits, fx = hits+n/100, append(fx, "echo")
	}
	if n := p.sum("crit"); n > 0 && roll(min(deck.Cap["crit"], n)) {
		d, fx = d*2, append(fx, "gambler")
	}
	d *= hits
	if n := p.sum("first"); n > 0 && first {
		d, fx = d+n, append(fx, "banner")
	}
	if n := p.spell("comet"); n > 0 && (h.clears+1)%3 == 0 {
		d, fx = d+n, append(fx, "comet")
	}
	h.struck = true
	switch p.Class {
	case "wizard":
		delay := min(deck.Cap["delay"], max(leastDelay*100, p.gift("delay")-tiring*100*float64(r.raid.room))+p.sum("delay"))
		r.raid.nextHit = r.raid.nextHit.Add(time.Duration(float64(r.pace()) / (1 + r.slowed()) * delay / 100))
	case "shieldbearer":
		for _, x := range r.active() {
			if !x.down() {
				x.hero.shield = max(x.hero.shield, min(int(deck.Cap["shield"]), x.hero.shield+round(p.gift("wall")+p.spell("wall"))))
			}
		}
	case "bishop":
		healed := 0
		var fallen *Player
		for _, x := range r.active() {
			if x.down() {
				fallen = x
				continue
			}
			n := min(round(p.gift("heal")+p.spell("heal")), x.hero.maxHP-x.hero.hp)
			x.hero.hp += n
			healed += n
		}
		if fallen != nil {
			fallen.hero.hp = min(riseHeal, fallen.hero.maxHP)
			if p.sum("dawn") > 0 {
				fallen.hero.hp = fallen.hero.maxHP
			}
			h.healed += fallen.hero.hp
			r.event("raise", p, map[string]any{"who": fallen.Name})
		}
		h.healed += healed
		if n := float64(healed) * p.sum("bell") / 100; n >= 1 {
			d, fx = d+n, append(fx, "bell")
		}
	}
	if n := round(p.spell("patch") + math.Min(d, float64(r.raid.bossHP))*p.sum("drain")/100); n > 0 {
		h.hp = min(h.maxHP, h.hp+n)
	}
	if over := round(d) - r.raid.bossHP; over > 0 && p.sum("carry") > 0 {
		r.raid.carry = min(over, int(p.sum("carry")))
	}
	return round(d), fx
}
func round(n float64) int { return int(math.Round(n)) }

// chip hurts the boss without a solved quest. It never finishes it, so nobody wins by waiting.
func (r *Room) chip(p *Player, card string, n float64) {
	d := min(round(n), r.raid.bossHP-1)
	if d <= 0 {
		return
	}
	r.raid.bossHP -= d
	p.hero.damage += d
	r.event("spark", p, map[string]any{"card": card, "delta": d})
}
func (r *Room) slowed() float64 { return min(deck.Cap["slow"], r.best("slow")) / 100 }

// bossAttacks is one attack of the boss in endless mode.
func (r *Room) bossAttacks() {
	d, hit, seats := r.boss().Hit, []*Player{}, []int{}
	for i, p := range r.players {
		if p.down() {
			continue
		}
		h := &p.hero
		if n := p.spell("storm"); n > 0 {
			r.chip(p, "storm", n)
		}
		if p.sum("pardon") > 0 && !h.pardoned {
			h.pardoned = true
			r.event("spared", p, map[string]any{"card": "pardon"})
			continue
		}
		if roll(p.dodge()) {
			r.event("dodge", p, nil)
			continue
		}
		if h.shield > 0 {
			r.chip(p, "thornmail", p.spell("thorn"))
		}
		hit, seats = append(hit, p), append(seats, i)
	}
	if len(hit) == 0 {
		return
	}
	r.event("bosshit", hit[0], map[string]any{"why": "time", "delta": d, "targets": seats})
	for _, p := range hit {
		r.hurt(p, d)
	}
	r.checkWipe()
}

// rises brings back a hero who holds a card for that. Each card does it once per run.
func (r *Room) rises(p *Player) bool {
	for id, k := range map[string]string{"phoenix": "phoenix", "seconddawn": "dawn"} {
		if n := p.sum(k); n > 0 && !slices.Contains(p.hero.spent, id) {
			p.hero.spent = append(p.hero.spent, id)
			p.hero.hp = round(float64(p.hero.maxHP) * n / 100)
			r.event("rise", p, map[string]any{"card": id})
			return true
		}
	}
	return false
}

// regen heals whoever holds a Moonwell Mending, every ten seconds of a fight.
func (r *Room) regen(now time.Time) {
	for !now.Before(r.raid.regenAt) {
		r.raid.regenAt = r.raid.regenAt.Add(regenStep)
		for _, p := range r.active() {
			if n := round(p.spell("regen")); n > 0 && !p.down() {
				n = min(n, p.hero.maxHP-p.hero.hp)
				p.hero.hp += n
				p.hero.healed += n
			}
		}
	}
}

// ahead is what this hero may know about the next rooms.
func (r *Room) aheadView(p *Player) []map[string]any {
	out := []map[string]any{}
	sight := int(p.sum("sight"))
	for i, b := range r.raid.ahead {
		if i >= max(sight, int(p.sum("choose"))) {
			break
		}
		x := map[string]any{"id": b.ID, "name": b.Name}
		if sight > 0 {
			about := []string{}
			for _, q := range bossQuests {
				if q.Boss == b.ID && !slices.Contains(about, q.Skill) {
					about = append(about, q.Skill)
				}
			}
			x["about"] = about
		}
		out = append(out, x)
	}
	return out
}
