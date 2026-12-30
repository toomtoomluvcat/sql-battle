package main

import (
	"math"
	"math/rand/v2"
	"slices"
	"strings"
	"time"
)

// Boss is one monster of endless mode, or the Demon King of story mode. A normal easy clear deals 100 and a medium one 150.
type Boss struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Place string `json:"place"`
	Intro string `json:"intro"`
	HP    int    `json:"hp"`
	Hit   int    `json:"hit"`   // damage to each hero, who start with about 200 HP
	Every int    `json:"every"` // seconds between attacks
	Level string `json:"level"`
}

type Class struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	HP    int    `json:"hp"`
	Skill string `json:"skill"`
	Desc  string `json:"desc"` // the skill in story mode
	// The rest comes from data/cards.json and counts in endless mode.
	Text   string  `json:"text"`
	Attack float64 `json:"attack"`
	Dodge  float64 `json:"dodge"`
	Luck   float64 `json:"luck"`
	Magic  float64 `json:"magic"`
}

var classes = []Class{
	{ID: "warrior", Name: "Warrior", Skill: "Heavy blade", Desc: "Every clear hits the boss 40% harder."},
	{ID: "bishop", Name: "Bishop", Skill: "Healing hymn", Desc: "Every clear heals the party for 45 HP and raises one fallen ally."},
	{ID: "shieldbearer", Name: "Shieldbearer", Skill: "Shield wall", Desc: "Every clear gives the party a 22 HP shield."},
	{ID: "wizard", Name: "Wizard", Skill: "Frost hex", Desc: "Every clear delays the boss's next attack by up to 60% of its timer."},
	{ID: "thief", Name: "Thief", Skill: "Quick hands", Desc: "Dodges every third boss attack. One clear in four strikes twice."},
}

const (
	raidSize    = 3
	restFor     = 2200 * time.Millisecond // a moment to see the boss fall
	wizardDelay = .6                      // share of the boss's attack timer
)

var (
	partyHP    = []float64{1, 1, 1.9, 2.7} // boss HP by party size
	raidPace   = map[string]float64{"easy": 1.7, "mixed": 1.05, "medium": 0.9}
	thiefTwice = func(chance float64) bool { return rand.Float64() < chance }
)

// boss is who the party fights right now.
func (r *Room) boss() Boss {
	if r.Mode == "story" {
		return book.Boss
	}
	return r.raid.foe
}

// boon is a buff earned in story mode, as a share. It is 0 in endless mode.
func (r *Room) boon(k string) float64 { return float64(r.story.buff[k]) / 100 }

func classBy(id string) Class {
	for _, c := range classes {
		if c.ID == id {
			return c
		}
	}
	return classes[0]
}

// skins are second looks. Each one is the character's id plus a number, and changes nothing but the drawing. frontend/lib/skins.ts says how to add one.
var skins = []string{"warrior2", "bishop2", "shieldbearer2", "wizard2"}

func okLook(a string) bool        { return slices.Contains(avatars, a) || slices.Contains(skins, a) }
func baseOf(avatar string) string { return strings.TrimRight(avatar, "0123456789") }

// lookOf returns the look a player asked for, if it belongs to their class.
func lookOf(class, want string) string {
	if baseOf(want) == class && slices.Contains(skins, want) {
		return want
	}
	return class
}

// Hero is the boss fight side of a player.
type Hero struct {
	hp, maxHP, shield, damage, healed, clears int
	quest                                     Quest
	questNo                                   int
	hint                                      bool
	attacks                                   int // boss attacks aimed at this hero, for the dodge
	seen                                      map[string]bool
	// Cards, in endless mode only.
	cards            map[string]int
	offer, spent     []string
	picked           string // the card taken in this draft
	choice           int    // the boss that a compass points at
	struck, pardoned bool   // in this room
}
type Raid struct {
	room, bossHP, bossMax int
	nextHit, restUntil    time.Time
	won                   bool
	questNo               int
	foe                   Boss
	ahead                 []Boss // the next rooms, nearest first
	draftEnd, regenAt     time.Time
	carry                 int      // damage left over for the next boss
	bare                  bool     // without cards, for the tests
	bag                   []Boss   // endless bosses still to come
	past                  []string // endless bosses beaten, oldest first
}

func (r *Room) beginEndless(now time.Time) {
	r.round++
	r.raid = Raid{bare: r.raid.bare}
	r.winner, r.reason = -1, ""
	for _, p := range r.players {
		p.reset()
		c := classBy(p.Class)
		p.hero = Hero{hp: c.HP, maxHP: c.HP, seen: map[string]bool{}}
	}
	r.Phase, r.startAt, r.lastTick = "count", now.Add(countdown), now
	r.lookAhead()
	if r.raid.bare {
		r.enterFloor(0, r.startAt)
	}
}
func (r *Room) pace() time.Duration {
	return time.Duration(float64(r.boss().Every) * raidPace[r.Level] * (1 + r.boon("slow") + r.slowed()) * float64(time.Second))
}

// nextQuest gives a hero a quest that they have not seen and no ally is holding.
func (r *Room) nextQuest(p *Player) {
	if r.Mode == "endless" {
		r.nextWild(p)
		return
	}
	lv := r.boss().Level
	if r.Level == "easy" {
		lv = "easy"
	} else if r.Level == "medium" {
		lv = "medium"
	}
	pick := func(ok func(Quest) bool) []Quest {
		var out []Quest
		for _, q := range quests {
			if ok(q) {
				out = append(out, q)
			}
		}
		return out
	}
	held := func(q Quest) bool {
		return slices.ContainsFunc(r.players, func(x *Player) bool { return x != p && x.hero.quest.Slug == q.Slug })
	}
	pool := pick(func(q Quest) bool { return q.Level == lv && !p.hero.seen[q.Slug] && !held(q) })
	if len(pool) == 0 {
		for _, q := range quests {
			if q.Level == lv && q.Slug != p.hero.quest.Slug {
				delete(p.hero.seen, q.Slug)
			}
		}
		pool = pick(func(q Quest) bool { return q.Level == lv && !p.hero.seen[q.Slug] && !held(q) })
	}
	r.give(p, pool[rand.IntN(len(pool))])
}
func (r *Room) give(p *Player, q Quest) {
	r.raid.questNo++
	p.hero.quest, p.hero.questNo = q, r.round*10000+r.raid.questNo
	p.hero.seen[q.Slug] = true
	p.runs[0], p.last[0], p.lines = nil, nil, 0
	if p.conn != nil {
		p.conn.send(r.questMsg(p))
		p.sendRuns()
	}
}
func (p *Player) down() bool { return p.hero.hp <= 0 }

// hurt applies boss damage, shield first.
func (r *Room) hurt(p *Player, d int) {
	h := &p.hero
	s := min(h.shield, d)
	h.shield -= s
	h.hp = max(0, h.hp-(d-s))
	if h.hp == 0 && !r.rises(p) {
		h.shield = 0
		r.event("down", p, nil)
	}
}
func (r *Room) checkWipe() bool {
	if r.Mode == "story" {
		if r.allDown() {
			r.endBoss(false)
			return true
		}
		return false
	}
	if slices.ContainsFunc(r.players, func(p *Player) bool { return !p.down() }) {
		return false
	}
	r.finish("wiped")
	return true
}
func (r *Room) settleRaid(p *Player, v Verdict, at time.Time) {
	now := time.Now()
	if at.After(now) {
		now = at // the tests use their own clock
	}
	h, boss, skill := &p.hero, r.boss(), 1+r.boon("skill")
	if v.Kind == "fault" {
		p.last[0] = &Result{v, 0}
		p.sendRuns()
		return
	}
	if v.Kind != "correct" {
		p.misses++ // a miss costs time, never HP
		p.last[0] = &Result{v, 0}
		p.runs[0] = append([]Run{{int(at.Sub(r.startAt).Seconds()), v.Kind, 0}}, p.runs[0]...)
		p.sendRuns()
		r.event("failed", p, map[string]any{"why": v.Kind})
		return
	}
	d := 100
	if h.quest.Level == "medium" {
		d = 150
	}
	twice, fx := false, []string{}
	class := p.Class
	if r.Mode == "endless" {
		d, fx = r.blow(p, now)
		class, twice = "", slices.Contains(fx, "twice") || slices.Contains(fx, "gambler")
	}
	switch class { // the skills of story mode
	case "warrior":
		d = int(math.Round(float64(d) * (1 + .4*skill)))
	case "thief":
		if twice = thiefTwice(.25 * skill); twice {
			d *= 2
		}
	case "wizard":
		r.raid.nextHit = r.raid.nextHit.Add(time.Duration(float64(r.pace()) * wizardDelay * skill))
	case "shieldbearer":
		for _, x := range r.players {
			if !x.down() {
				x.hero.shield = max(x.hero.shield, min(60, x.hero.shield+int(22*skill)))
			}
		}
	case "bishop":
		var fallen *Player
		for _, x := range r.players {
			if x.down() {
				fallen = x
				continue
			}
			n := min(int(45*skill), x.hero.maxHP-x.hero.hp)
			x.hero.hp += n
			h.healed += n
		}
		if fallen != nil {
			fallen.hero.hp = 60
			h.healed += 60
			r.event("raise", p, map[string]any{"who": fallen.Name})
		}
	}
	d = int(math.Round(float64(d) * (1 + r.boon("power"))))
	dealt := min(d, r.raid.bossHP)
	r.raid.bossHP -= dealt
	h.damage += dealt
	h.clears++
	r.event("strike", p, map[string]any{"delta": d, "first": twice, "fx": fx, "quest": h.quest.Title})
	if r.raid.bossHP > 0 {
		r.nextQuest(p)
		return
	}
	r.event("bossdown", p, map[string]any{"who": boss.Name})
	if r.Mode == "story" {
		r.endBoss(true)
		return
	}
	r.raid.past = append(r.raid.past, boss.ID)
	r.Phase, r.raid.restUntil = "rest", now.Add(restFor)
}
func (r *Room) tickRaid(now time.Time) {
	switch r.Phase {
	case "count":
		if now.Before(r.startAt) {
			return
		}
		if r.Mode == "endless" && !r.raid.bare {
			r.beginDraft(now)
		} else {
			r.Phase = "battle"
		}
	case "draft":
		if !now.Before(r.raid.draftEnd) {
			r.endDraft(now)
		}
	case "rest":
		if !now.Before(r.raid.restUntil) {
			r.raid.room++
			if r.raid.bare {
				r.Phase = "battle"
				r.enterFloor(r.raid.room, now)
			} else {
				r.wake()
				r.beginDraft(now)
			}
		}
	case "battle":
		if r.Mode == "endless" {
			r.regen(now)
		}
		if now.Before(r.raid.nextHit) {
			return
		}
		r.raid.nextHit = now.Add(r.pace())
		if r.Mode == "endless" {
			r.bossAttacks()
			return
		}
		d := r.boss().Hit
		var hit []*Player
		seats := []int{}
		for i, p := range r.players {
			if p.down() {
				continue
			}
			p.hero.attacks++
			if p.Class == "thief" && p.hero.attacks%3 == 0 {
				r.event("dodge", p, nil)
			} else {
				hit, seats = append(hit, p), append(seats, i)
			}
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
}
