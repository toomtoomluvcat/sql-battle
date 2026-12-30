package main

import (
	"math"
	"math/rand/v2"
	"slices"
	"strings"
	"sync"
	"time"
)

const (
	questsPerMatch = 5
	duelLength     = 10 * time.Minute
	countdown      = 7500 * time.Millisecond // long enough to read the tips
	awayLimit      = 60 * time.Second
	firstBonus     = 50
	missCost       = 50
	errorCost      = 10
)

var questWorth = [questsPerMatch]int{200, 300, 400, 500, 600}

type Run struct {
	At    int    `json:"at"`
	Kind  string `json:"kind"`
	Delta int    `json:"delta"`
}
type Result struct {
	Verdict
	Delta int `json:"delta"`
}
type Player struct {
	Token, Name, Avatar, Class string
	ready                      bool
	conn                       *Client
	awayAt                     time.Time

	score, misses, lost, q, lines int
	got                           [questsPerMatch]int
	hints                         [questsPerMatch]bool
	runs                          [questsPerMatch][]Run
	last                          [questsPerMatch]*Result
	busy                          bool
	lastRun                       time.Time

	gold                                                   float64
	cool                                                   map[string]time.Time
	nextUse, curseUntil, fogUntil, graceUntil, shieldUntil time.Time
	curse                                                  string
	blessed, courage                                       bool
	hero                                                   Hero
}

func (p *Player) reset() {
	*p = Player{Token: p.Token, Name: p.Name, Avatar: p.Avatar, Class: p.Class, conn: p.conn, awayAt: p.awayAt, gold: startGold, cool: map[string]time.Time{}}
}
func (p *Player) cleared() (n int) {
	for _, g := range p.got {
		if g > 0 {
			n++
		}
	}
	return
}

// Room holds one match. The server owns every number; browsers only draw what they are told.
type Room struct {
	mu                sync.Mutex
	Code, Mode, Level string
	Phase             string // lobby, count, battle, done
	players           []*Player
	startAt, endAt    time.Time
	quests            []Quest
	first             [questsPerMatch]int
	used              map[string]bool
	winner            int // seat, or -1 for a tie
	reason            string
	round             int
	raid              Raid
	story             StoryRun
	log               []map[string]any // battle events, resent when a player reconnects
	touched, lastTick time.Time
	judge             *Judge
	save              func(*Room)
}

func newRoom(code, mode, level string, j *Judge, save func(*Room)) *Room {
	return &Room{Code: code, Mode: mode, Level: level, Phase: "lobby", used: map[string]bool{}, judge: j, save: save, touched: time.Now()}
}
func (r *Room) size() int {
	if r.solo() {
		return raidSize
	}
	return 2
}
func (r *Room) seat(p *Player) int { return slices.Index(r.players, p) }
func (r *Room) foe(p *Player) *Player {
	for _, x := range r.players {
		if x != p {
			return x
		}
	}
	return nil
}

// draw picks quests that this room has not just seen, easiest first.
func (r *Room) draw() {
	mix := map[string][2]int{"easy": {5, 0}, "mixed": {3, 2}, "medium": {0, 5}}[r.Level]
	r.quests = nil
	for i, lv := range []string{"easy", "medium"} {
		for try := 0; mix[i] > 0 && try < 2; try++ {
			var pool []Quest
			for _, q := range quests {
				if q.Level == lv && !r.used[q.Slug] {
					pool = append(pool, q)
				}
			}
			if len(pool) < mix[i] {
				for _, q := range quests {
					if q.Level == lv {
						delete(r.used, q.Slug)
					}
				}
				continue
			}
			rand.Shuffle(len(pool), func(a, b int) { pool[a], pool[b] = pool[b], pool[a] })
			pool = pool[:mix[i]]
			order := func(q Quest) int { return slices.IndexFunc(quests, func(x Quest) bool { return x.Slug == q.Slug }) }
			slices.SortFunc(pool, func(a, b Quest) int { return order(a) - order(b) })
			r.quests = append(r.quests, pool...)
			break
		}
	}
	for _, q := range r.quests {
		r.used[q.Slug] = true
	}
}
func (r *Room) begin(now time.Time) {
	r.clearLog()
	if r.Mode == "story" {
		r.beginStory(now)
		return
	}
	if r.Mode == "endless" {
		r.beginEndless(now)
		return
	}
	r.draw()
	r.round++
	r.first = [questsPerMatch]int{-1, -1, -1, -1, -1}
	r.winner, r.reason = -1, ""
	for _, p := range r.players {
		p.reset()
	}
	r.Phase, r.startAt = "count", now.Add(countdown)
	r.endAt, r.lastTick = r.startAt.Add(duelLength), r.startAt
	r.sendQuests()
}
func worth(q int, elapsed time.Duration) int {
	return int(math.Round(float64(questWorth[q]) * (1 - .6*math.Min(1, max(0, elapsed.Seconds())/duelLength.Seconds()))))
}

// settle applies a judged run. at is when the run arrived, so slow judging never costs points.
func (r *Room) settle(p *Player, q int, v Verdict, at time.Time) {
	if r.Mode == "story" {
		if r.Phase == "battle" {
			if r.story.kind != "boss" {
				r.settleStory(p, v, at)
			} else if !p.down() {
				r.settleRaid(p, v, at)
			}
		}
		return
	}
	if r.Mode == "endless" {
		if r.Phase == "battle" && !p.down() {
			r.settleRaid(p, v, at)
		}
		return
	}
	if r.Phase != "battle" || p.got[q] > 0 {
		return
	}
	d, seat := 0, r.seat(p)
	switch v.Kind {
	case "correct":
		d = worth(q, at.Sub(r.startAt))
		if p.courage {
			d, p.courage = int(math.Round(float64(d)*1.1)), false
		}
		if r.first[q] < 0 {
			r.first[q] = seat
			d += firstBonus
		}
		p.got[q] = d
		p.gold += clearGold
	case "wrong", "error":
		d = -missCost
		if v.Kind == "error" {
			d = -errorCost
		}
		if p.blessed {
			d, p.blessed = 0, false
		}
		p.misses++
		p.lost -= d
	}
	p.score += d
	p.last[q] = &Result{v, d}
	if v.Kind != "fault" {
		p.runs[q] = append([]Run{{int(at.Sub(r.startAt).Seconds()), v.Kind, d}}, p.runs[q]...)
		if len(p.runs[q]) > 40 {
			p.runs[q] = p.runs[q][:40]
		}
	}
	p.sendRuns()
	if v.Kind == "correct" {
		r.event("cleared", p, map[string]any{"q": q, "delta": d, "first": r.first[q] == seat})
	} else if v.Kind != "fault" {
		r.event("missed", p, map[string]any{"q": q, "delta": d})
	}
	if !slices.ContainsFunc(r.players, func(x *Player) bool { return x.cleared() < questsPerMatch }) {
		r.finish("cleared")
	}
}
func (r *Room) finish(reason string) {
	if r.Phase == "done" {
		return
	}
	r.Phase, r.reason = "done", reason
	if r.Mode == "duel" && reason != "forfeit" && len(r.players) == 2 {
		a, b := r.players[0], r.players[1]
		switch {
		case a.score != b.score:
			r.winner = map[bool]int{true: 0, false: 1}[a.score > b.score]
		case a.misses != b.misses:
			r.winner = map[bool]int{true: 0, false: 1}[a.misses < b.misses]
		}
	}
	if r.Mode == "duel" && len(r.players) == 1 && reason == "cleared" {
		r.winner = 0
	}
	for _, p := range r.players {
		p.ready = false
	}
	if r.save != nil {
		r.save(r)
	}
	r.sendAnswers()
}
func (r *Room) forfeit(p *Player) {
	if f := r.foe(p); f != nil {
		r.winner = r.seat(f)
	}
	r.finish("forfeit")
}

// host is the first player still in the room. Only the host can start.
func (r *Room) host() *Player {
	for _, p := range r.players {
		if p.Token != "" {
			return p
		}
	}
	return nil
}
func (r *Room) start(p *Player, now time.Time) string {
	switch {
	case r.Phase != "lobby":
		return "The battle has already started."
	case p != r.host():
		return "Only the host can start."
	case slices.ContainsFunc(r.players, func(x *Player) bool { return x != p && (!x.ready || x.conn == nil) }):
		return "Wait until everyone is ready."
	}
	p.ready = true
	r.begin(now)
	return ""
}

// again takes everyone back to the waiting room, where they can pick a new character.
func (r *Room) again(p *Player) string {
	if r.Phase != "done" || p != r.host() {
		return "Only the host can do that."
	}
	r.players = slices.DeleteFunc(r.players, func(x *Player) bool { return x.Token == "" })
	r.Phase = "lobby"
	for _, x := range r.players {
		x.ready, x.awayAt = false, time.Now()
	}
	r.event("again", p, nil)
	return ""
}

// tick moves the clock. It runs twice a second.
func (r *Room) tick(now time.Time) {
	r.mu.Lock()
	defer r.mu.Unlock()
	duel := r.Phase
	if r.Mode == "endless" {
		r.tickRaid(now)
		duel = ""
	}
	if r.Mode == "story" {
		r.tickStory(now)
		duel = ""
	}
	switch duel {
	case "count":
		if !now.Before(r.startAt) {
			r.Phase = "battle"
			r.lastTick = now
		}
	case "battle":
		dt := now.Sub(r.lastTick).Seconds()
		r.lastTick = now
		for _, p := range r.players {
			rate := goldPerSec
			if f := r.foe(p); f != nil && f.cleared() > p.cleared() {
				rate += behindExtra
			}
			p.gold += rate * dt
			if !now.Before(p.curseUntil) {
				p.curse = ""
			}
		}
		if !now.Before(r.endAt) {
			r.finish("time")
		}
	}
	for _, p := range slices.Clone(r.players) {
		if p.conn != nil {
			continue
		}
		away := now.Sub(p.awayAt)
		if r.playing() && p.Token != "" && away > awayLimit {
			r.quit(p)
		} else if r.Phase == "lobby" && away > 15*time.Second {
			r.remove(p)
		}
	}
	r.broadcast(now)
}
func (r *Room) playing() bool {
	return r.Phase == "battle" || r.Phase == "count" || r.Phase == "rest" || r.Phase == "draft" || r.Phase == "story"
}

// quit ends a duel. In a raid the others fight on, and the boss keeps its HP.
func (r *Room) quit(p *Player) {
	if r.Mode == "duel" {
		r.forfeit(p)
		return
	}
	if r.Mode == "story" {
		r.quitStory(p)
		return
	}
	p.hero.hp, p.hero.maxHP = 0, 0
	if !r.checkWipe() && r.Phase == "draft" && !slices.ContainsFunc(r.active(), func(x *Player) bool { return x.hero.picked == "" && x.conn != nil }) {
		r.raid.draftEnd = time.Now().Add(draftOver)
	}
}
func (r *Room) remove(p *Player) {
	i := r.seat(p)
	if i < 0 {
		return
	}
	if r.playing() {
		r.quit(p)
	}
	r.event("left", p, nil)
	if r.Phase == "done" || r.playing() {
		// Keep the seat so the result screen still makes sense, but free the player.
		p.conn, p.ready, p.Token = nil, false, ""
		return
	}
	r.players = slices.Delete(r.players, i, i+1)
}

func ms(t time.Time) int64 {
	if t.IsZero() {
		return 0
	}
	return t.UnixMilli()
}
func (r *Room) broadcast(now time.Time) {
	pub := make([]map[string]any, len(r.players))
	for i, p := range r.players {
		curse := p.curse
		pub[i] = map[string]any{"name": p.Name, "avatar": p.Avatar, "class": p.Class, "ready": p.ready, "online": p.conn != nil, "gone": p.Token == "",
			"score": p.score, "misses": p.misses, "lost": p.lost, "got": p.got, "q": p.q, "lines": p.lines, "curse": curse, "curseUntil": ms(p.curseUntil),
			"hp": p.hero.hp, "maxHp": p.hero.maxHP, "armor": p.hero.shield, "damage": p.hero.damage, "healed": p.hero.healed, "clears": p.hero.clears, "fogUntil": ms(p.fogUntil), "shield": now.Before(p.shieldUntil), "graceUntil": ms(p.graceUntil)}
	}
	if r.Mode == "endless" {
		for i, p := range r.players {
			pub[i]["cards"], pub[i]["spent"], pub[i]["picked"] = p.hero.cards, p.hero.spent, p.hero.picked
			pub[i]["attack"], pub[i]["dodge"], pub[i]["luck"], pub[i]["magic"] = p.attack(), p.dodge(), p.luck(), p.magic()
		}
	}
	tale := r.storyView(now)
	foe := r.bossView()
	for i, p := range r.players {
		if p.conn == nil {
			continue
		}
		cool := map[string]int64{}
		for k, t := range p.cool {
			if now.Before(t) {
				cool[k] = ms(t)
			}
		}
		hints := [questsPerMatch]string{}
		for k, h := range p.hints {
			if h {
				hints[k] = r.quests[k].Hint
			}
		}
		p.conn.send(map[string]any{"t": "state", "code": r.Code, "mode": r.Mode, "level": r.Level, "phase": r.Phase, "round": r.round, "now": ms(now), "startAt": ms(r.startAt), "peaceUntil": ms(r.startAt.Add(peace)), "endAt": ms(r.endAt),
			"seat": i, "host": r.seat(r.host()), "players": pub, "first": r.first, "raid": map[string]any{"room": r.raid.room, "bossHp": r.raid.bossHP, "bossMax": r.raid.bossMax, "nextHit": ms(r.raid.nextHit), "pace": r.pace().Seconds(), "draftUntil": ms(r.raid.draftEnd), "won": r.raid.won, "boss": foe, "past": r.raid.past},
			"story": tale, "winner": r.winner, "reason": r.reason, "size": r.size(),
			"me": map[string]any{"gold": int(p.gold), "cool": cool, "nextUse": ms(p.nextUse), "blessed": p.blessed, "courage": p.courage, "shieldUntil": ms(p.shieldUntil), "hints": hints, "busy": p.busy, "offer": p.hero.offer, "choice": p.hero.choice, "ahead": r.aheadView(p)}})
	}
}
func (r *Room) event(kind string, by *Player, extra map[string]any) {
	m := map[string]any{"t": "event", "kind": kind, "seat": r.seat(by), "name": by.Name, "avatar": by.Avatar, "at": ms(time.Now())}
	for k, v := range extra {
		m[k] = v
	}
	if r.playing() {
		if r.log = append(r.log, m); len(r.log) > 200 {
			r.log = r.log[1:]
		}
	}
	for _, p := range r.players {
		if p.conn != nil {
			p.conn.send(m)
		}
	}
}
func (r *Room) logMsg() map[string]any {
	return map[string]any{"t": "log", "events": append([]map[string]any{}, r.log...)}
}

// clearLog starts a fresh battle log for a new match.
func (r *Room) clearLog() {
	r.log = nil
	for _, p := range r.players {
		if p.conn != nil {
			p.conn.send(r.logMsg())
		}
	}
}
func (r *Room) questMsg(p *Player) map[string]any {
	list, set, round := []map[string]any{}, r.quests, r.round
	if r.solo() {
		set, round = []Quest{p.hero.quest}, p.hero.questNo
	}
	for i, q := range set {
		list = append(list, questView(q, questWorth[i], r.judge))
	}
	return map[string]any{"t": "quests", "round": round, "quests": list}
}
func (r *Room) sendQuests() {
	for _, p := range r.players {
		if p.conn != nil {
			p.conn.send(r.questMsg(p))
			p.sendRuns()
		}
	}
}

// sendAnswers reveals sample answers, only after the match is over.
func (r *Room) sendAnswers() {
	a := []string{}
	for _, q := range r.quests {
		a = append(a, q.SQL)
	}
	for _, p := range r.players {
		if p.conn != nil {
			p.conn.send(map[string]any{"t": "answers", "answers": a})
		}
	}
}
func (p *Player) sendRuns() {
	if p.conn != nil {
		p.conn.send(map[string]any{"t": "runs", "runs": p.runs, "last": p.last})
	}
}

// run judges a query outside the lock, so one slow query never stalls the match.
func (r *Room) run(p *Player, q int, sql string) string {
	at := time.Now()
	r.mu.Lock()
	switch {
	case r.Phase != "battle" || q < 0 || (r.Mode == "duel" && q >= len(r.quests)) || (r.solo() && q != 0):
		r.mu.Unlock()
		return "The battle isn't running."
	case (r.Mode == "endless" || r.story.kind == "boss") && p.down():
		r.mu.Unlock()
		return "You have fallen. An ally can raise you, or you wake in the next room."
	case p.got[q] > 0:
		r.mu.Unlock()
		return "You already cleared this quest."
	case strings.TrimSpace(sql) == "":
		r.mu.Unlock()
		return "Write a query first. Empty runs cost nothing."
	case p.busy || at.Sub(p.lastRun) < 700*time.Millisecond:
		r.mu.Unlock()
		return "Your last run is still going."
	case p.curse == "frost" && at.Before(p.curseUntil):
		r.mu.Unlock()
		return "Your Run button is frozen."
	}
	p.busy, p.lastRun = true, at
	round, no, quest := r.round, p.hero.questNo, p.hero.quest
	if r.Mode == "duel" {
		quest = r.quests[q]
	}
	r.mu.Unlock()
	v := r.judge.Check(quest, sql)
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.round == round {
		p.busy = false
		if p.hero.questNo == no { // the room may have changed while judging
			r.settle(p, q, v, at)
		}
		r.broadcast(time.Now())
	}
	return ""
}
