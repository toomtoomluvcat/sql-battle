package main

import (
	"fmt"
	"math/rand/v2"
	"slices"
	"strings"
	"testing"
	"time"
)

func tale(seed uint64, level string, who ...string) *Room {
	r := newRoom("TALE", "story", level, nil, nil)
	for _, c := range who {
		r.players = append(r.players, &Player{Token: c, Name: c, Avatar: c, ready: true, conn: fakeConn()})
	}
	r.story.rng = rand.New(rand.NewPCG(seed, 7))
	r.begin(t0)
	return r
}

// Every word in story.json must be usable: names, places, conditions, effects, and a way out of every scene.
func TestStoryBook(t *testing.T) {
	bad := func(id, f string, a ...any) { t.Errorf("%s: "+f, append([]any{id}, a...)...) }
	topics, ids, ends, places := map[string][2]int{}, map[string]bool{}, map[string]bool{}, strings.Fields("castle market cathedral cave hall tavern tower swamp crypt volcano keep road forest harbor camp abyss library lantern gallows peaks barrow")
	for _, q := range storyQuests {
		n := topics[q.Topic]
		n[map[string]int{"easy": 0, "medium": 1}[q.Level]]++
		topics[q.Topic] = n
		if _, ok := book.Cast[q.NPC]; !ok {
			bad(q.Slug, "no such npc %s", q.NPC)
		}
	}
	for k, n := range topics {
		if n[0] < 2 || n[1] < 2 {
			bad(k, "needs two quests of each level: %v", n)
		}
	}
	regions := map[string]int{}
	for _, g := range book.Regions {
		regions[g.ID] = 0
	}
	flags := map[string]bool{}
	outcome := func(id string, o *Outcome, final bool) {
		if len(o.Say) == 0 {
			bad(id, "an outcome says nothing")
		}
		if final != (o.End != "") {
			bad(id, "end %q", o.End)
		}
		if o.End != "" {
			endingBy(o.End)
			ends[o.End] = true
		}
		for _, f := range o.Fx {
			i := strings.IndexAny(f, "+-=")
			if f == "hint" {
				continue
			}
			if i < 0 {
				bad(id, "effect %q", f)
				continue
			}
			k, v := f[:i], f[i+1:]
			switch k {
			case "hp", "gold", "luck":
			case "ally":
				if _, ok := book.Cast[v]; !ok {
					bad(id, "no such ally %s", v)
				}
				if book.Cast[v].After == "" {
					bad(id, "%s needs an epilogue", v)
				}
			case "curse":
				if !slices.Contains(curses, v) {
					bad(id, "no such curse %s", v)
				}
			case "flag":
				flags[v] = true
			default:
				bad(id, "effect %q", f)
			}
		}
	}
	text := func(id string, l []string) {
		for _, x := range l {
			if len([]rune(x)) > 170 {
				bad(id, "too long for the box: %q", x)
			}
			if w, _, _ := strings.Cut(x, " "); strings.HasPrefix(w, "@") {
				if _, ok := book.Cast[w[1:]]; !ok {
					bad(id, "no such speaker %s", w)
				}
			}
			if strings.ContainsAny(x, "—–") {
				bad(id, "dash in %q", x)
			}
		}
	}
	met := map[string]int{}
	all := func(kind string, l []Scene) {
		for _, s := range l {
			if ids[s.ID] || s.ID == "" || s.Title == "" || s.Ask == "" {
				bad(s.ID, "id, title or question")
			}
			ids[s.ID] = true
			if _, ok := book.Cast[s.NPC]; !ok || !slices.Contains(places, s.Place) || s.How != "vote" && s.How != "one" {
				bad(s.ID, "npc %s, place %s, how %s", s.NPC, s.Place, s.How)
			}
			met[s.NPC]++
			for _, g := range s.In {
				if _, ok := regions[g]; !ok {
					bad(s.ID, "no region %s", g)
				}
				if len(s.If) == 0 || s.If[0][0] == '!' {
					regions[g]++
				}
			}
			if kind == "event" && len(s.In) == 0 {
				bad(s.ID, "nobody can ever meet this")
			}
			text(s.ID, s.Say)
			free := 0
			for _, c := range s.Choices {
				if len(c.If) == 0 {
					free++
				}
				text(s.ID, c.Win.Say)
				outcome(s.ID, &c.Win, kind == "finale")
				if (c.Roll != nil || c.Quest != "") != (c.Lose != nil) {
					bad(s.ID, "%q needs a way to fail", c.Text)
				}
				if c.Lose != nil {
					text(s.ID, c.Lose.Say)
					outcome(s.ID, c.Lose, kind == "finale")
				}
				if c.Roll != nil {
					if st, n := rollOf(c); book.Stats[st] == nil || n < 5 || n > 18 {
						bad(s.ID, "roll %v", c.Roll)
					}
				}
				if c.Quest != "" && topics[c.Quest][0] == 0 {
					bad(s.ID, "no quests about %s", c.Quest)
				}
			}
			if free == 0 || len(s.Choices) < 2 {
				bad(s.ID, "a poor and friendless party would be stuck")
			}
		}
	}
	all("start", book.Starts)
	all("event", book.Events)
	all("twist", book.Twists)
	all("trial", book.Trials)
	all("finale", book.Finales)
	for g, n := range regions {
		if n < 4 {
			bad(g, "only %d scenes for strangers", n)
		}
	}
	for id := range book.Cast {
		if id != "narrator" && met[id] == 0 {
			bad(id, "never appears")
		}
	}
	for _, l := range [][]Scene{book.Starts, book.Events, book.Finales} {
		for _, s := range l {
			for _, c := range append(slices.Clone(s.If), func() (o []string) {
				for _, c := range s.Choices {
					o = append(o, c.If...)
				}
				return
			}()...) {
				if v, ok := strings.CutPrefix(strings.TrimPrefix(c, "!"), "flag="); ok && !flags[v] {
					bad(s.ID, "nothing sets the flag %s", v)
				}
			}
		}
	}
	ends["fallen"] = true
	for _, e := range book.Endings {
		if !ends[e.ID] {
			bad(e.ID, "this ending can't be reached")
		}
	}
	for _, a := range avatars {
		n := 0
		for _, l := range book.Stats {
			if slices.Contains(l, a) {
				n++
			}
		}
		if n != 1 {
			bad(a, "is good at %d things", n)
		}
	}
}

// drive plays a whole run with random decisions and returns what happened.
func drive(t *testing.T, r *Room, rng *rand.Rand, clever float64) (scenes, quests int) {
	now := t0
	for i := 0; r.Phase != "done"; i++ {
		if i > 400 {
			t.Fatal("the story never ends", r.story.scene.ID, r.story.kind)
		}
		now = now.Add(time.Second)
		s := &r.story
		switch s.kind {
		case "scene":
			if s.votes = map[*Player]int{}; r.Phase != "story" {
				t.Fatal(r.Phase)
			}
			scenes++
			ok := []int{}
			for j, c := range s.scene.Choices {
				if !r.hidden(c) && r.allowed(c) {
					ok = append(ok, j)
				}
			}
			step := s.step
			want := -1
			for _, j := range ok {
				if s.scene.Choices[j].Quest != "" && rng.Float64() < .6 {
					want = j
				}
			}
			for _, p := range r.players {
				i := ok[rng.IntN(len(ok))]
				if want >= 0 {
					i = want
				}
				r.vote(p, step, i, now)
			}
			if s.step == step {
				t.Fatal("stuck in", s.scene.ID)
			}
		case "quest":
			quests++
			if r.Phase != "battle" || r.players[0].hero.quest.Slug != r.players[len(r.players)-1].hero.quest.Slug {
				t.Fatal("the party must share the quest")
			}
			if rng.Float64() < clever {
				r.settle(r.players[rng.IntN(len(r.players))], 0, good, now)
			} else {
				step := s.step
				for _, p := range r.players {
					r.vote(p, step, 0, now)
				}
			}
		case "result":
			step := s.step
			for _, p := range r.players {
				r.vote(p, step, 0, now)
			}
		}
		if s.hearts < 0 || s.coins < 0 {
			t.Fatal("below zero")
		}
	}
	return
}
func TestStoryRuns(t *testing.T) {
	rng := rand.New(rand.NewPCG(1, 2))
	starts, events, ends, kinds, plots := map[string]int{}, map[string]int{}, map[string]int{}, map[string]int{}, map[string]int{}
	paths := map[string]bool{}
	scenes, quests, most := 0, 0, 0
	const runs = 6000
	for i := range runs {
		r := tale(uint64(i), []string{"easy", "mixed", "medium"}[i%3], [][]string{{"warrior"}, {"thief", "bishop"}, {"wizard", "shieldbearer", "thief"}}[i%3]...)
		first := r.story.scene.ID
		a, b := drive(t, r, rng, .75)
		scenes, quests, most = scenes+a, quests+b, max(most, b)
		starts[first]++
		plots[r.story.plot.ID]++
		if r.story.ending == nil || !strings.HasPrefix(r.reason, "ending:") {
			t.Fatal("no ending", r.reason)
		}
		ends[r.story.ending.ID]++
		kinds[r.story.ending.Kind]++
		key := ""
		for k := range r.story.used {
			events[k]++
		}
		for _, p := range r.story.path {
			key += p.Title + ">" + p.Choice + "|"
		}
		paths[key] = true
	}
	for _, l := range [][]Scene{book.Starts, book.Events, book.Twists, book.Trials, book.Finales} {
		for _, s := range l {
			if events[s.ID] == 0 {
				t.Error("never happened:", s.ID)
			}
		}
	}
	for _, e := range book.Endings {
		if ends[e.ID] == 0 {
			t.Error("never ended with:", e.ID)
		}
	}
	t.Logf("%d different paths in %d runs, %.1f scenes and %.1f quests each (most %d), endings %v, %v", len(paths), runs, float64(scenes)/runs, float64(quests)/runs, most, kinds, ends)
	if len(paths) < runs*98/100 {
		t.Error("runs repeat themselves", len(paths))
	}
	if q := float64(quests) / runs; q < 2 || q > 4 {
		t.Error("quests in a run", q)
	}
	if g := float64(kinds["good"]) / runs; g < .4 || g > .85 {
		t.Error("share of good endings", g)
	}
}

// stage puts the party in one scene, so that a rule can be tested on its own.
func stage(r *Room, id string) {
	for _, l := range [][]Scene{book.Starts, book.Events, book.Twists, book.Trials, book.Finales} {
		for _, s := range l {
			if s.ID == id {
				r.story.next, r.story.leg = "leg", 1
				r.play(&s, nil)
				return
			}
		}
	}
	panic(id)
}
func TestStoryVotes(t *testing.T) {
	r := tale(3, "easy", "warrior", "bishop", "thief")
	a, b, c := r.players[0], r.players[1], r.players[2]
	s := &r.story
	stage(r, "inn")
	n := s.step
	r.vote(a, n, 0, at(1))
	r.vote(b, n, 1, at(2))
	r.vote(b, n, 0, at(3)) // a changed mind, and now a majority
	if s.kind != "result" || s.picked != 0 || s.hearts != 6 || s.tie {
		t.Fatal(s.kind, s.picked, s.hearts)
	}
	if r.vote(c, n, 2, at(4)); s.kind != "result" || len(s.votes) != 0 {
		t.Fatal("a late vote for an old scene must do nothing")
	}
	n = s.step // everyone reads at their own speed
	r.vote(a, n, 0, at(5))
	r.vote(b, n, 0, at(5))
	if r.tick(at(20)); s.step != n {
		t.Fatal("left somebody behind")
	}
	if r.tick(at(40)); s.step == n {
		t.Fatal("waited forever")
	}
	stage(r, "inn") // three different wishes: the dice decide
	for i, p := range r.players {
		r.vote(p, s.step, i, at(41))
	}
	if s.kind != "result" || !s.tie {
		t.Fatal("tie", s.kind, s.tie)
	}
	stage(r, "inn") // one vote and silence
	n = s.step
	r.vote(c, n, 1, at(50))
	if r.tick(at(70)); s.step != n {
		t.Fatal("too early")
	}
	if r.tick(at(81)); s.picked != 1 || s.kind != "result" {
		t.Fatal("silence", s.kind, s.picked)
	}
	stage(r, "inn") // someone drops out, and two votes are enough
	c.conn = nil
	r.vote(a, s.step, 0, at(90))
	if s.kind != "scene" {
		t.Fatal("one of two is no majority")
	}
	r.vote(b, s.step, 0, at(91))
	if s.kind != "result" {
		t.Fatal("two of two")
	}
}
func TestStoryLead(t *testing.T) {
	r := tale(4, "easy", "warrior", "bishop")
	s := &r.story
	stage(r, "star")
	lead := s.lead
	other := r.foe(lead)
	r.vote(other, s.step, 1, at(1))
	r.tick(at(99))
	if s.kind != "scene" {
		t.Fatal("advice must not decide")
	}
	lead.conn = nil // the one who decides leaves: the turn passes on, with the wish already made
	r.tick(at(100))
	if s.lead != other || s.kind == "scene" {
		t.Fatal("lead", s.lead.Name, s.kind)
	}
	r = tale(4, "easy", "warrior", "bishop")
	seen := map[*Player]bool{}
	for range 4 {
		stage(r, "star")
		seen[r.story.lead] = true
	}
	if len(seen) != 2 {
		t.Fatal("turns must rotate")
	}
}
func TestStoryChoices(t *testing.T) {
	r := tale(5, "easy", "wizard")
	s, p := &r.story, r.players[0]
	stage(r, "guardian-toll")
	view := func() map[string]any { return r.storyView(t0).(map[string]any) }
	if len(view()["choices"].([]map[string]any)) != 3 {
		t.Fatal(view()["choices"])
	}
	stage(r, "end-dragon") // friends and money open more ways
	if n := len(view()["choices"].([]map[string]any)); n != 4 {
		t.Fatal("hidden choices", n)
	}
	if r.vote(p, s.step, 2, at(1)); s.kind != "scene" {
		t.Fatal("picked a choice that nobody can see")
	}
	if m := r.vote(p, s.step, 3, at(1)); m == "" || s.kind != "scene" {
		t.Fatal("paid with money they don't have")
	}
	r.apply([]string{"ally+dragon", "ally+dragon", "gold+500", "hp-1", "curse=ink", "luck+2"})
	if n := len(view()["choices"].([]map[string]any)); n != 5 || len(s.allies) != 1 || s.coins != 525 || s.hearts != 3 {
		t.Fatal(n, s.allies, s.coins)
	}
	stage(r, "guardian-toll") // a quest, with the curse, and a wrong answer that costs nothing
	r.vote(p, s.step, 2, at(2))
	if r.Phase != "battle" || s.kind != "quest" || s.curseUntil.IsZero() || p.hero.quest.Topic != "wild" || p.hero.quest.Level != "easy" {
		t.Fatal(r.Phase, s.kind, p.hero.quest)
	}
	r.settle(p, 0, wrong, at(3))
	if s.hearts != 3 || r.Phase != "battle" || p.last[0].Kind != "wrong" {
		t.Fatal("a miss must be free")
	}
	no := p.hero.questNo
	r.settle(p, 0, good, at(4))
	if r.Phase != "story" || s.kind != "result" || s.curse != "" || !slices.Contains(s.allies, "guardian") || p.hero.questNo == no {
		t.Fatal("solved", r.Phase, s.kind)
	}
	hp := s.hearts
	r.settle(p, 0, good, at(5)) // a second answer that was still being judged
	if s.hearts != hp || s.kind != "result" {
		t.Fatal("solved twice")
	}
	s.hearts = 1
	stage(r, "storm")
	for s.scene.ID == "storm" && s.kind == "scene" {
		s.rng = rand.New(rand.NewPCG(uint64(s.step), 1))
		r.vote(p, s.step, 0, at(6))
		if s.roll != nil && s.roll.OK {
			s.hearts = 1
			stage(r, "storm")
		}
	}
	if s.ending == nil || s.ending.ID != "fallen" {
		t.Fatal("no hearts left, but no ending", s.hearts)
	}
	r.vote(p, s.step, 0, at(7))
	if r.Phase != "done" || r.reason != "ending:fallen" || r.raid.won {
		t.Fatal(r.Phase, r.reason)
	}
	if v := view(); v["ending"].(*Ending) == nil || len(v["path"].([]PathStep)) == 0 {
		t.Fatal("recap")
	}
}
func TestStoryGiveUpAndLeave(t *testing.T) {
	r := tale(6, "medium", "warrior", "bishop", "thief")
	s := &r.story
	stage(r, "demon-gate")
	for _, p := range r.players[:2] {
		r.vote(p, s.step, 0, at(1))
	}
	if s.kind != "quest" || r.players[2].hero.quest.Level != "medium" {
		t.Fatal(s.kind)
	}
	if r.vote(r.players[0], s.step, 0, at(2)); s.kind != "quest" {
		t.Fatal("one player can't give up for three")
	}
	if r.vote(r.players[1], s.step, 0, at(3)); s.kind != "result" || s.hearts != 3 || r.Phase != "story" {
		t.Fatal(s.kind, s.hearts)
	}
	r.remove(r.players[0]) // the others go on without them
	if r.Phase != "story" {
		t.Fatal(r.Phase)
	}
	r.players[1].conn, r.players[1].awayAt = nil, at(4)
	r.tick(at(4 + 61))
	if r.Phase != "story" {
		t.Fatal("one player is still here")
	}
	r.remove(r.players[2])
	if r.Phase != "done" || r.reason != "left" {
		t.Fatal(r.Phase, r.reason)
	}
}
func TestStorySecrets(t *testing.T) {
	r := tale(8, "easy", "warrior")
	stage(r, "storm")
	stage(r, "guardian-toll")
	stage(r, "demonking-dream")
	if s := fmt.Sprint(r.storyView(t0)); strings.Contains(s, "{hero}") || !strings.Contains(s, "only warrior can move") {
		t.Fatal("the name is missing", s)
	}
	stage(r, "storm")
	if s := fmt.Sprint(r.storyView(t0)); strings.Contains(s, "owl") {
		t.Fatal("the outcome leaks before the choice")
	}
}
