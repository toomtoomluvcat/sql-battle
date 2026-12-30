package main

import (
	"fmt"
	"maps"
	"math/rand/v2"
	"slices"
	"strconv"
	"strings"
	"time"
)

/*
Story mode. The words live in data/story.json; this file only knows the rules.

The main quest is always to reach the Demon King. A run is: a random start, then storyLegs days, then
the finale. On each day the party picks a road, and with it someone to help. That is a sub quest in two
chapters: a meeting (events) and the trouble of that person (subs), solved with their own SQL quest.
Solving it earns a buff for the last battle, which uses the raid rules. Some days end with a twist.
*/

type (
	Outcome struct {
		Say []string `json:"say"`
		Fx  []string `json:"fx"`
		End string   `json:"end"`
	}
	Choice struct {
		Text  string   `json:"t"`
		If    []string `json:"if"`
		Roll  []any    `json:"roll"`  // ["might", 12]
		Quest string   `json:"quest"` // a topic in story_quests.json, or "npc:goblin" and "also:goblin" for their own two
		Talk  []string `json:"talk"`  // only tells something, then the same question is asked again
		Win   Outcome  `json:"win"`
		Lose  *Outcome `json:"lose"`
	}
	Scene struct {
		ID      string   `json:"id"`
		Title   string   `json:"title"`
		In      []string `json:"in"`
		NPC     string   `json:"npc"`
		Place   string   `json:"place"`
		If      []string `json:"if"`
		Say     []string `json:"say"`
		Ask     string   `json:"ask"`
		How     string   `json:"how"` // vote or one
		Choices []Choice `json:"choices"`
	}
	Plot struct {
		ID    string   `json:"id"`
		Title string   `json:"title"`
		Say   []string `json:"say"`
		Signs []string `json:"signs"`
	}
	// Sub is the second chapter of a sub quest: what someone needs, and what they give for it.
	Sub struct {
		Title string   `json:"title"`
		Place string   `json:"place"`
		Say   []string `json:"say"`
		Ask   string   `json:"ask"`
		Tale  Choice   `json:"tale"`
		Help  Choice   `json:"help"`
		Also  Choice   `json:"also"` // another way to help, with another quest
		Pick  bool     `json:"pick"` // the party may choose between the two ways
	}
	Boon struct {
		Name string   `json:"name"`
		Fx   []string `json:"fx"`
	}
	Region struct {
		ID   string      `json:"id"`
		Name string      `json:"name"`
		Ways [][3]string `json:"ways"` // choice text, how to travel, line on arrival
	}
	Ending struct {
		ID    string `json:"id"`
		Kind  string `json:"kind"` // good, bitter, bad
		Title string `json:"title"`
		Text  string `json:"text"`
	}
	CastMember struct {
		Name  string `json:"name"`
		Title string `json:"title"`
		After string `json:"after"` // what became of them, if they were your friend
	}
	StoryBook struct {
		Cast    map[string]CastMember `json:"cast"`
		Stats   map[string][]string   `json:"stats"` // which characters are good at what
		Starts  []Scene               `json:"starts"`
		Plots   []Plot                `json:"plots"`
		Regions []Region              `json:"regions"`
		Travel  []string              `json:"travel"`
		Events  []Scene               `json:"events"`
		Subs    map[string]Sub        `json:"subs"`
		Boons   map[string]Boon       `json:"boons"`
		Boss    Boss                  `json:"boss"`
		Twists  []Scene               `json:"twists"`
		Trials  []Scene               `json:"trials"`  // obstacles built around an SQL quest
		Finale  Scene                 `json:"finale"`  // before the last battle
		Verdict Scene                 `json:"verdict"` // after it
		Endings []Ending              `json:"endings"`
	}
)

const (
	storyLegs   = 4
	restHP      = 15 // every morning
	gateHP      = .6 // nobody meets the Demon King with less than this share of their HP
	friendly    = 3  // this many friends carry a beaten party home
	friendWays  = 3  // choices that friends open in one scene, at most
	startCoins  = 25
	skillBonus  = 4
	twistChance = .35
	curseFor    = 30 * time.Second
	voteFor     = 30 * time.Second // after the first vote, the others have this long
)

var curses = []string{"slime", "mirror", "topsy", "ink", "shrink"}

// Someone you wronged does not ask you for help afterwards.
var wrongs = strings.Fields("betrayed-princess betrayed-rebel betrayed-goblin betrayed-darkelf dragon-robbed robbed-king choir-broken oak-felled silenced")

type Line struct {
	Who  string `json:"who"`  // cast id, or empty for the narrator's plain text
	Mood string `json:"mood"` // an emoji
	Text string `json:"text"`
}
type Rolled struct {
	Stat  string `json:"stat"`
	Die   int    `json:"die"`
	Bonus int    `json:"bonus"`
	Need  int    `json:"need"`
	OK    bool   `json:"ok"`
}
type PathStep struct {
	Title  string `json:"title"`
	NPC    string `json:"npc"`
	Choice string `json:"choice"`
	Quest  string `json:"quest,omitempty"`
	SQL    string `json:"sql,omitempty"` // shown when the run is over
}

// StoryRun is the state of one run. Room.mu guards it.
type StoryRun struct {
	step, leg          int
	kind               string // scene, result, quest, end
	next               string // what follows the current result
	plot               *Plot
	region, travel     string
	scene              *Scene
	ways               []way // on a road scene, where each choice leads
	again              bool  // the same scene as before, after a tale
	lines              []Line
	coins, luck        int
	allies, helped     []string
	buff               map[string]int // life, power, skill, guard, slow, weaken, dawn
	flags, used, asked map[string]bool
	met                map[string]bool
	curse              string
	curseUntil         time.Time
	hint               bool
	votes              map[*Player]int
	until              time.Time
	lead               *Player
	leads              int
	picked             int
	tie                bool
	roll               *Rolled
	fx                 []string
	by                 string
	quest              Quest
	path               []PathStep
	ending             *Ending
	rng                *rand.Rand
}

type way struct {
	region string
	event  Scene
}

func (r *Room) solo() bool { return r.Mode != "duel" } // one shared or private quest at a time, not five

func (r *Room) beginStory(now time.Time) {
	r.round++
	r.raid, r.quests = Raid{}, nil
	r.winner, r.reason = -1, ""
	for _, p := range r.players {
		p.reset()
		p.Class = classBy(baseOf(p.Avatar)).ID
		hp := classBy(p.Class).HP
		p.hero = Hero{hp: hp, maxHP: hp, seen: map[string]bool{}}
	}
	s := &r.story
	seed := s.rng
	*s = StoryRun{coins: startCoins, buff: map[string]int{}, met: map[string]bool{}, flags: map[string]bool{}, used: map[string]bool{}, asked: map[string]bool{}, rng: seed}
	if s.rng == nil {
		s.rng = rand.New(rand.NewPCG(rand.Uint64(), rand.Uint64()))
	}
	r.Phase, r.startAt, r.lastTick = "story", now, now
	s.plot = &book.Plots[s.rng.IntN(len(book.Plots))]
	sc := book.Starts[s.rng.IntN(len(book.Starts))]
	s.next = "plot"
	r.play(&sc, nil)
}

// present lists the players who can decide something right now.
func (r *Room) present() (out []*Player) {
	for _, p := range r.players {
		if p.Token != "" && p.conn != nil {
			out = append(out, p)
		}
	}
	return
}

// pickLead gives the next player a turn to decide alone.
func (r *Room) pickLead() {
	if l := r.present(); len(l) > 0 {
		r.story.leads++
		r.story.lead = l[r.story.leads%len(l)]
	}
}
func (r *Room) turn(kind string) {
	s := &r.story
	s.step++
	s.kind, s.votes, s.until, s.tie = kind, map[*Player]int{}, time.Time{}, false
}

// play shows a scene. before holds lines that come first, such as the journey.
func (r *Room) play(sc *Scene, before []string) {
	s := &r.story
	s.ways, s.again = nil, false
	s.scene, s.roll, s.fx, s.by, s.picked = sc, nil, nil, "", -1
	s.used[sc.ID] = true
	r.pickLead()
	s.lines = r.lines(sc.NPC, append(slices.Clone(before), sc.Say...))
	r.turn("scene")
}

func (r *Room) leadName() string {
	if r.story.lead == nil {
		return "the hero"
	}
	return r.story.lead.Name
}

// lines turns "😀 text" into speech, "@id 😀 text" into speech by someone else, and the rest into narration.
func (r *Room) lines(npc string, say []string) []Line {
	name := r.leadName()
	out := []Line{}
	for _, t := range say {
		l, who := Line{}, npc
		if strings.HasPrefix(t, "@") {
			who, t, _ = strings.Cut(t[1:], " ")
		}
		if head, rest, _ := strings.Cut(t, " "); []rune(head)[0] >= 0x2190 {
			l.Who, l.Mood, t = who, head, rest
		}
		l.Text = strings.ReplaceAll(t, "{hero}", name)
		out = append(out, l)
	}
	return out
}

// holds checks one condition such as "coins>=20", "ally=goblin" or "!flag=truth".
func (r *Room) holds(c string) bool {
	s := &r.story
	if strings.HasPrefix(c, "!") {
		return !r.holds(c[1:])
	}
	if k, v, ok := strings.Cut(c, ">="); ok {
		n, _ := strconv.Atoi(v)
		return map[string]int{"gold": s.coins}[k] >= n
	}
	k, v, _ := strings.Cut(c, "=")
	switch k {
	case "ally":
		return slices.Contains(s.allies, v)
	case "flag":
		return s.flags[v]
	case "plot":
		return s.plot.ID == v
	}
	return false
}
func (r *Room) allowed(c Choice) bool {
	return !slices.ContainsFunc(c.If, func(x string) bool { return !r.holds(x) })
}

// hidden choices are ones the players can't know about, because they need a friend. Prices stay visible.
func (r *Room) hidden(c Choice) bool {
	return slices.ContainsFunc(c.If, func(x string) bool { return !strings.Contains(x, ">=") && !r.holds(x) })
}
func (r *Room) bonus(stat string) int {
	if slices.ContainsFunc(r.players, func(p *Player) bool { return p.Token != "" && slices.Contains(book.Stats[stat], baseOf(p.Avatar)) }) {
		return skillBonus
	}
	return 0
}
func rollOf(c Choice) (string, int) {
	stat, _ := c.Roll[0].(string)
	need, _ := c.Roll[1].(float64)
	return stat, int(need)
}

// apply runs the effects of an outcome and records what really changed.
func (r *Room) apply(fx []string) {
	s := &r.story
	add := func(v *int, d, lo, hi int, name string) {
		was := *v
		*v = min(hi, max(lo, *v+d))
		if *v != was {
			s.fx = append(s.fx, fmt.Sprintf("%s%+d", name, *v-was))
		}
	}
	for _, f := range fx {
		i := strings.IndexAny(f, "+-=")
		if i < 0 {
			if f == "hint" {
				s.hint = true
				s.fx = append(s.fx, f)
			}
			continue
		}
		k, v := f[:i], f[i+1:]
		n, _ := strconv.Atoi(f[i:])
		switch k {
		case "hp":
			for _, p := range r.party() {
				p.hero.hp = min(p.hero.maxHP, max(0, p.hero.hp+n))
			}
			s.fx = append(s.fx, f)
		case "life":
			for _, p := range r.players {
				p.hero.maxHP += n
				p.hero.hp += n
			}
			s.buff[k] += n
		case "power", "skill", "guard", "slow", "weaken", "dawn":
			s.buff[k] += n
			if !slices.Contains(s.fx, "boon="+s.scene.NPC) {
				s.fx = append(s.fx, f)
			}
		case "gold":
			add(&s.coins, n, 0, 999, k)
		case "luck":
			add(&s.luck, n, -5, 8, k)
		case "ally":
			if !slices.Contains(s.allies, v) {
				s.allies = append(s.allies, v)
				s.fx = append(s.fx, f)
			}
		case "flag":
			s.flags[v] = true
		case "curse":
			s.curse = v
			s.fx = append(s.fx, f)
		}
	}
}

// party is everyone who is still part of the run, also while they are offline.
func (r *Room) party() (out []*Player) {
	for _, p := range r.players {
		if p.Token != "" {
			out = append(out, p)
		}
	}
	return
}
func (r *Room) allDown() bool {
	return !slices.ContainsFunc(r.party(), func(p *Player) bool { return !p.down() })
}

// thank gives the buff of someone the party has helped.
func (r *Room) thank(npc string) {
	s := &r.story
	if b, ok := book.Boons[npc]; ok && !slices.Contains(s.helped, npc) {
		s.helped = append(s.helped, npc)
		s.fx = append(s.fx, "boon="+npc)
		r.apply(b.Fx)
		r.apply([]string{"ally+" + npc})
	}
}

// vote records a wish. In a scene that one player decides, everyone else only gives advice.
func (r *Room) vote(p *Player, step, i int, now time.Time) string {
	s := &r.story
	if step != s.step || r.Phase == "done" || s.kind == "boss" { // the scene moved on while the message travelled
		return ""
	}
	switch s.kind {
	case "scene":
		if i < 0 || i >= len(s.scene.Choices) || r.hidden(s.scene.Choices[i]) {
			return ""
		}
		if !r.allowed(s.scene.Choices[i]) {
			return "You can't afford that."
		}
	case "quest":
		i = 0
	case "result", "end":
		i = 0
	}
	s.votes[p] = i
	if s.until.IsZero() && (s.kind != "scene" || s.scene.How == "vote") {
		s.until = now.Add(voteFor)
	}
	r.settleVotes(now)
	return ""
}
func (r *Room) unvote(p *Player) { delete(r.story.votes, p) }

// settleVotes moves on once the vote is decided. It also runs on every tick.
func (r *Room) settleVotes(now time.Time) {
	s := &r.story
	here := r.present()
	if len(here) == 0 || s.kind == "boss" {
		return
	}
	count, cast := map[int]int{}, 0
	for _, p := range here {
		if i, ok := s.votes[p]; ok {
			count[i]++
			cast++
		}
	}
	late := !s.until.IsZero() && now.After(s.until)
	if s.kind != "scene" {
		// Reading takes as long as it takes: go on when everyone is ready, or some time after the first one.
		// Giving up on a quest needs more than half of the party.
		if s.kind == "quest" {
			if cast*2 > len(here) {
				r.endQuest(nil)
			}
		} else if cast == len(here) || late && cast > 0 {
			r.advance()
		}
		return
	}
	if s.scene.How == "one" {
		if !slices.Contains(here, s.lead) {
			r.pickLead()
		}
		if i, ok := s.votes[s.lead]; ok {
			r.choose(i, s.lead.Name)
		}
		return
	}
	best, top := 0, []int{}
	for i := range s.scene.Choices {
		if n := count[i]; n > best {
			best, top = n, []int{i}
		} else if n == best && n > 0 {
			top = append(top, i)
		}
	}
	if best*2 > len(here) || cast == len(here) || late && cast > 0 {
		i := top[s.rng.IntN(len(top))]
		tie := len(top) > 1
		by := ""
		if len(here) == 1 {
			by = here[0].Name
		}
		r.choose(i, by)
		s.tie = tie
	}
}
func (r *Room) choose(i int, by string) {
	s := &r.story
	c := s.scene.Choices[i]
	if c.Talk != nil { // hear them out, then decide
		sc := *s.scene
		sc.Choices = slices.Delete(slices.Clone(sc.Choices), i, i+1)
		s.scene, s.lines, s.fx, s.again = &sc, r.lines(sc.NPC, c.Talk), nil, true
		r.turn("scene")
		return
	}
	s.picked, s.by, s.fx, s.roll = i, by, nil, nil
	s.path = append(s.path, PathStep{Title: s.scene.Title, NPC: s.scene.NPC, Choice: c.Text})
	if s.ways != nil {
		r.arrive(i)
		return
	}
	switch {
	case c.Roll != nil:
		stat, need := rollOf(c)
		d := s.rng.IntN(20) + 1
		b := r.bonus(stat) + s.luck
		s.luck = 0
		s.roll = &Rolled{stat, d, b, need, d != 1 && (d == 20 || d+b >= need)}
		if s.roll.OK {
			r.outcome(&c.Win)
		} else {
			r.outcome(c.Lose)
		}
	case c.Quest != "":
		r.startQuest(c.Quest)
	default:
		r.outcome(&c.Win)
	}
}
func (r *Room) outcome(o *Outcome) {
	s := &r.story
	if s.kind == "quest" && o == &s.scene.Choices[s.picked].Win && strings.Contains(s.scene.Choices[s.picked].Quest, ":") && strings.HasPrefix(s.scene.ID, "sub-") {
		r.thank(s.scene.NPC)
	}
	r.apply(o.Fx)
	s.lines = r.lines(s.scene.NPC, o.Say)
	if o.End != "" {
		s.ending = endingBy(o.End)
	} else if r.allDown() {
		s.ending = endingBy("fallen")
		s.lines = append(s.lines, Line{Text: "That was the last of your strength. The road goes on without you."})
	}
	r.turn("result")
}
func endingBy(id string) *Ending {
	for i := range book.Endings {
		if book.Endings[i].ID == id {
			return &book.Endings[i]
		}
	}
	panic("no ending " + id)
}

// startQuest puts the same SQL quest in front of the whole party.
func (r *Room) startQuest(topic string) {
	s := &r.story
	hard := r.Level == "medium" || r.Level == "mixed" && s.leg >= 2
	find := func(ok func(Quest) bool) []Quest {
		out := []Quest{}
		for _, q := range storyQuests {
			if !s.asked[q.Slug] && ok(q) {
				out = append(out, q)
			}
		}
		return out
	}
	lv := map[bool]string{true: "medium", false: "easy"}[hard]
	kind, npc, own := strings.Cut(topic, ":")
	also := kind == "also"
	pool := find(func(q Quest) bool {
		return (also || q.Level == lv) && (own && q.NPC == npc && q.Also == also || !own && q.Topic == topic && !q.Also)
	})
	if len(pool) == 0 && own {
		pool = find(func(q Quest) bool { return q.NPC == npc })
	}
	if len(pool) == 0 {
		pool = find(func(q Quest) bool { return q.Level == lv })
	}
	if len(pool) == 0 { // can't happen in a normal run, which has fewer quests than this
		s.asked = map[string]bool{}
		pool = find(func(q Quest) bool { return q.Level == lv })
	}
	s.quest = pool[s.rng.IntN(len(pool))]
	s.asked[s.quest.Slug] = true
	r.quests = append(r.quests, s.quest)
	s.path[len(s.path)-1].Quest, s.path[len(s.path)-1].SQL = s.quest.Title, s.quest.SQL
	if s.curse != "" {
		s.curseUntil = time.Now().Add(curseFor)
	}
	r.turn("quest")
	r.Phase = "battle"
	r.raid.questNo++
	for _, p := range r.players {
		p.hero.quest, p.hero.questNo = s.quest, r.round*10000+r.raid.questNo
		p.runs[0], p.last[0], p.lines = nil, nil, 0
	}
	r.sendQuests()
}

// endQuest goes back to the story. by is nil when the party gave up.
func (r *Room) endQuest(by *Player) {
	s := &r.story
	c := &s.scene.Choices[s.picked]
	r.Phase, s.curse, s.hint = "story", "", false
	r.raid.questNo++ // a run that is still being judged now belongs to the past
	for _, p := range r.players {
		p.hero.questNo = r.round*10000 + r.raid.questNo
	}
	if by != nil {
		s.by = by.Name
		by.hero.clears++
		r.event("storysolve", by, map[string]any{"quest": s.quest.Title})
		r.outcome(&c.Win)
		return
	}
	r.outcome(c.Lose)
}
func (r *Room) settleStory(p *Player, v Verdict, at time.Time) {
	p.last[0] = &Result{v, 0}
	if v.Kind != "fault" {
		p.runs[0] = append([]Run{{int(at.Sub(r.startAt).Seconds()), v.Kind, 0}}, p.runs[0]...)
	}
	p.sendRuns()
	switch v.Kind {
	case "correct":
		r.endQuest(p)
	case "wrong", "error":
		p.misses++ // a miss costs nothing but time
		r.event("failed", p, map[string]any{"why": v.Kind})
	}
}

// advance leaves a result and finds what comes next.
func (r *Room) advance() {
	s := &r.story
	if s.kind == "end" {
		return
	}
	if s.ending != nil {
		s.kind = "end"
		r.raid.won = s.ending.Kind == "good"
		r.finish("ending:" + s.ending.ID)
		return
	}
	switch s.next {
	case "plot":
		s.leg = 1
		r.road(s.plot.Say)
	case "sub":
		s.next, s.travel = "twist", ""
		if !slices.ContainsFunc(wrongs, func(f string) bool { return s.flags[f] && !s.used[f] }) {
			r.play(r.trouble(s.scene), nil)
			return
		}
		for _, f := range wrongs { // remembered once
			s.used[f] = s.used[f] || s.flags[f]
		}
		fallthrough
	case "twist":
		// A day without a quest ends at an obstacle that needs one. Other days may have a surprise.
		pool, chance := book.Twists, twistChance
		if len(r.quests) < s.leg {
			pool, chance = book.Trials, 1
		}
		if left := r.unused(pool, ""); len(left) > 0 && s.rng.Float64() < chance {
			s.next, s.travel = "leg", ""
			sc := left[s.rng.IntN(len(left))]
			r.play(&sc, nil)
			return
		}
		fallthrough
	case "leg":
		s.leg++
		if s.leg <= storyLegs {
			r.road(nil)
			return
		}
		s.travel, s.next = "", "boss"
		r.apply([]string{fmt.Sprintf("hp+%d", restHP+s.buff["dawn"])})
		r.play(r.friendsOnly(book.Finale), []string{s.plot.Signs[storyLegs-1]})
	case "boss":
		r.beginBoss()
	}
}

// trouble is the second chapter with someone the party has just met.
func (r *Room) trouble(first *Scene) *Scene {
	sub := book.Subs[first.NPC]
	sc := &Scene{ID: "sub-" + first.NPC, Title: sub.Title, NPC: first.NPC, Place: sub.Place, Say: sub.Say, Ask: sub.Ask, How: "vote"}
	sub.Help.Quest, sub.Also.Quest = "npc:"+first.NPC, "also:"+first.NPC
	if sub.Pick {
		sc.Choices = []Choice{sub.Help, sub.Also, sub.Tale}
		return sc
	}
	// No choice here: they tell their whole story, and then they need you.
	sc.Say = append(slices.Clone(sub.Say), sub.Tale.Talk...)
	sc.Choices = []Choice{sub.Help}
	if r.story.rng.IntN(2) == 0 {
		sc.Choices = []Choice{sub.Also}
	}
	return sc
}

// friendsOnly keeps a few of the choices that the party's friends open, so that the list stays short.
func (r *Room) friendsOnly(sc Scene) *Scene {
	var list, extra []Choice
	for _, c := range sc.Choices {
		if len(c.If) == 0 {
			list = append(list, c)
		} else if r.allowed(c) {
			extra = append(extra, c)
		}
	}
	r.story.rng.Shuffle(len(extra), func(a, b int) { extra[a], extra[b] = extra[b], extra[a] })
	sc.Choices = append(list, extra[:min(friendWays, len(extra))]...)
	return &sc
}

// beginBoss starts the last battle. From here on the raid rules apply, with the buffs on top.
func (r *Room) beginBoss() {
	s, now := &r.story, time.Now()
	if now.Before(r.lastTick) {
		now = r.lastTick
	}
	n := 0
	for _, p := range r.players {
		h := &p.hero
		if p.Token == "" {
			h.hp, h.maxHP = 0, 0
			continue
		}
		n++
		h.hp, h.shield, h.seen = max(h.hp, int(float64(h.maxHP)*gateHP)), s.buff["guard"], map[string]bool{}
	}
	r.turn("boss")
	r.Phase = "battle"
	full := float64(book.Boss.HP) * partyHP[n]
	r.raid.bossMax = int(full/10) * 10
	r.raid.bossHP = r.raid.bossMax * (100 - min(50, s.buff["weaken"])) / 100
	r.raid.nextHit = now.Add(r.pace())
	for _, p := range r.party() {
		r.nextQuest(p)
	}
}

// endBoss is called when the Demon King or the whole party is down.
func (r *Room) endBoss(won bool) {
	s := &r.story
	r.Phase = "story"
	r.raid.questNo++
	for _, p := range r.players {
		p.hero.questNo = r.round*10000 + r.raid.questNo
		p.hero.shield = 0
	}
	if won {
		for _, p := range r.party() {
			p.hero.hp = max(p.hero.hp, 1)
		}
		s.next = ""
		r.play(r.friendsOnly(book.Verdict), nil)
		return
	}
	s.path = append(s.path, PathStep{Title: "The last battle", NPC: s.scene.NPC, Choice: "The party fell"})
	s.fx, s.roll, s.by, s.picked = nil, nil, "", -1
	if len(s.allies) >= friendly {
		s.ending = endingBy("carried")
		s.lines = r.lines(s.scene.NPC, []string{"The last thing you see is his boot. Then you hear a voice you know, and another one, and another one.", "@" + s.allies[len(s.allies)-1] + " 😤 Take their feet. I've got the heads. RUN!"})
	} else {
		s.ending = endingBy("ashes")
		s.lines = r.lines(s.scene.NPC, []string{"😌 That was lovely. Same time in a hundred years?", "The lights go out, one town at a time."})
	}
	r.turn("result")
}

// road lets the party choose where to go, and how.
func (r *Room) road(before []string) {
	s := &r.story
	regions := slices.Clone(book.Regions)
	s.rng.Shuffle(len(regions), func(a, b int) { regions[a], regions[b] = regions[b], regions[a] })
	if before == nil {
		before = []string{s.plot.Signs[s.leg-2]}
	}
	sc := &Scene{ID: fmt.Sprintf("road-%d", s.leg), Title: fmt.Sprintf("Day %d", s.leg), NPC: "narrator", Place: "road", Say: []string{"🤔 " + book.Travel[s.rng.IntN(len(book.Travel))]}, Ask: "Which way do you go?", How: "vote"}
	if s.leg == 1 {
		sc.Title = s.plot.Title
	}
	ways := []way{}
	for _, g := range regions {
		// Every road has someone else on it.
		pool := slices.DeleteFunc(r.unused(book.Events, g.ID), func(e Scene) bool {
			return s.met[e.NPC] || !r.hasQuest(e.NPC) || slices.ContainsFunc(ways, func(w way) bool { return w.event.NPC == e.NPC })
		})
		if g.ID == s.region || len(pool) == 0 || len(ways) == 3 {
			continue
		}
		sc.Choices = append(sc.Choices, Choice{Text: g.Ways[s.rng.IntN(len(g.Ways))][0]})
		ways = append(ways, way{g.ID, pool[s.rng.IntN(len(pool))]})
	}
	s.travel = ""
	r.play(sc, before)
	if s.leg > 1 {
		r.apply([]string{fmt.Sprintf("hp+%d", restHP+s.buff["dawn"])})
	}
	s.ways = ways
}

// hasQuest says whether the own quest of a character is still new to this party.
func (r *Room) hasQuest(npc string) bool {
	return !slices.ContainsFunc(storyQuests, func(q Quest) bool { return q.NPC == npc && r.story.asked[q.Slug] })
}

// arrive travels to the chosen region and meets someone there.
func (r *Room) arrive(i int) {
	s := &r.story
	to := s.ways[i]
	s.region, s.next = to.region, "sub"
	s.met[to.event.NPC] = true
	text := s.scene.Choices[i].Text
	s.ways = nil
	line := ""
	for _, g := range book.Regions {
		for _, w := range g.Ways {
			if g.ID == s.region && w[0] == text {
				s.travel, line = w[1], w[2]
			}
		}
	}
	r.play(&to.event, []string{line})
}

// unused lists scenes the party has not seen that fit the state of the run.
func (r *Room) unused(l []Scene, region string) (out []Scene) {
	for _, e := range l {
		if !r.story.used[e.ID] && (region == "" || slices.Contains(e.In, region)) && !slices.ContainsFunc(e.If, func(c string) bool { return !r.holds(c) }) {
			out = append(out, e)
		}
	}
	return
}

func (r *Room) tickStory(now time.Time) {
	r.lastTick = now
	if r.Phase == "battle" && r.story.kind == "boss" {
		r.tickRaid(now)
	} else if r.Phase == "story" || r.Phase == "battle" {
		r.settleVotes(now)
	}
}

// quitStory closes the book only when nobody is left to read it.
func (r *Room) quitStory(p *Player) {
	r.unvote(p)
	if !slices.ContainsFunc(r.players, func(x *Player) bool { return x != p && x.Token != "" && x.conn != nil }) {
		r.finish("left")
		return
	}
	if r.story.kind == "boss" && r.Phase == "battle" { // the others fight on
		p.hero.hp, p.hero.maxHP = 0, 0
		r.checkWipe()
	}
}

// storyView is what the browsers may see. Odds are shown, results are not.
func (r *Room) storyView(now time.Time) any {
	s := &r.story
	if r.Mode != "story" || s.scene == nil || r.Phase == "lobby" {
		return nil
	}
	list := []map[string]any{}
	if s.kind == "scene" {
		for i, c := range s.scene.Choices {
			if r.hidden(c) {
				continue
			}
			m := map[string]any{"i": i, "text": c.Text, "ok": r.allowed(c), "quest": c.Quest != "" || s.ways != nil, "talk": c.Talk != nil}
			if s.ways != nil {
				m["npc"] = s.ways[i].event.NPC
			}
			for _, x := range c.If {
				if v, ok := strings.CutPrefix(x, "gold>="); ok {
					m["cost"], _ = strconv.Atoi(v)
				}
				if v, ok := strings.CutPrefix(x, "ally="); ok {
					m["ally"] = v
				}
			}
			if c.Roll != nil {
				stat, need := rollOf(c)
				m["roll"] = map[string]any{"stat": stat, "need": min(20, max(2, need-r.bonus(stat)-s.luck)), "skill": r.bonus(stat) > 0}
			}
			list = append(list, m)
		}
	}
	votes := make([]int, len(r.players))
	for i, p := range r.players {
		votes[i] = -1
		if v, ok := s.votes[p]; ok {
			votes[i] = v
		}
	}
	m := map[string]any{"step": s.step, "kind": s.kind, "leg": s.leg, "legs": storyLegs, "id": s.scene.ID, "title": s.scene.Title, "plot": s.plot.Title, "place": s.scene.Place, "npc": s.scene.NPC, "travel": s.travel,
		"lines": s.lines, "ask": strings.ReplaceAll(s.scene.Ask, "{hero}", r.leadName()), "how": s.scene.How, "lead": r.seat(s.lead), "choices": list, "votes": votes, "until": ms(s.until), "tie": s.tie, "roll": s.roll, "fx": append([]string{}, s.fx...), "by": s.by,
		"again": s.again, "last": s.ending != nil, "sub": slices.Contains(slices.Collect(maps.Keys(book.Subs)), s.scene.NPC) && (s.next == "sub" || strings.HasPrefix(s.scene.ID, "sub-")), "helped": append([]string{}, s.helped...), "buff": s.buff, "coins": s.coins, "luck": s.luck, "allies": append([]string{}, s.allies...), "curse": s.curse, "curseUntil": ms(s.curseUntil), "hint": ""}
	if s.picked >= 0 && s.picked < len(s.scene.Choices) {
		m["picked"] = s.scene.Choices[s.picked].Text
	}
	if s.kind == "quest" && s.hint {
		m["hint"] = s.quest.Hint
	}
	if r.Phase == "done" {
		m["ending"], m["path"] = s.ending, s.path
	}
	return m
}
func storyIntro() map[string]any {
	return map[string]any{"cast": book.Cast, "stats": book.Stats, "endings": len(book.Endings), "boons": book.Boons, "boss": book.Boss}
}
