package main

import "time"

// Item prices assume about 350 gold in a ten-minute match: 6 to 8 uses each.
// One curse at a time, then a grace period, so nobody can be locked down.
type Item struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	Kind string `json:"kind"` // curse or boon
	Cost int    `json:"cost"`
	Secs int    `json:"secs"` // how long it lasts
	Cool int    `json:"cool"` // seconds before the same player can use it again
	Desc string `json:"desc"`
}

var items = []Item{
	{"slime", "Slime Flask", "curse", 45, 10, 45, "Rival's typing appears late for 10 seconds."},
	{"pickpocket", "Goblin Pickpocket", "curse", 55, 0, 60, "Steals one random line of the rival's code."},
	{"mirror", "Mirror Curse", "curse", 35, 5, 40, "Rival's typing comes out back to front for 5 seconds."},
	{"fog", "Fog of War", "curse", 40, 60, 90, "Hides the rival's expected rows and results for 1 minute."},
	{"topsy", "Bard's Topsy Song", "curse", 40, 7, 45, "Turns the rival's editor upside down for 7 seconds."},
	{"ink", "Kraken Ink", "curse", 30, 12, 40, "Splashes ink on the rival's editor. They can click it off."},
	{"frost", "Frost Rune", "curse", 50, 8, 60, "Freezes the rival's Run button for 8 seconds."},
	{"shrink", "Pixie Dust", "curse", 25, 10, 40, "Shrinks the rival's code for 10 seconds."},
	{"aegis", "Shieldbearer's Aegis", "boon", 40, 90, 60, "Blocks the next curse aimed at you. Lasts 90 seconds."},
	{"blessing", "Bishop's Blessing", "boon", 35, 0, 60, "Your next failed run costs no points."},
	{"cleanse", "Holy Water", "boon", 25, 0, 20, "Washes away every curse on you."},
	{"oracle", "Oracle's Whisper", "boon", 50, 0, 30, "Reveals a hint for the quest you are on."},
	{"courage", "Hero's Courage", "boon", 55, 0, 90, "Your next cleared quest is worth 10% more."},
}

const (
	goldPerSec  = 1.0 / 3
	behindExtra = 1.0 / 6 // extra income for a player with fewer clears
	clearGold   = 25.0
	shieldFor   = 90 * time.Second
)

// These are variables only so the browser tests can remove the waiting (TEST_FAST=1).
var (
	startGold = 40.0
	peace     = 30 * time.Second // no curses at the start
	grace     = 12 * time.Second // no new curse after one ends
	useGap    = 4 * time.Second
)

func testFast() {
	startGold, peace, grace, useGap = 5000, 0, 0, 0
	raidPace = map[string]float64{"easy": .05, "mixed": .05, "medium": .05} // to test losing
	for i := range items {
		items[i].Cool = 0
	}
}

func itemBy(id string) *Item {
	for i := range items {
		if items[i].ID == id {
			return &items[i]
		}
	}
	return nil
}

// use buys an item and applies it at once. It returns a reason when it can't be used, and then costs nothing.
func (r *Room) use(p *Player, id string, now time.Time) string {
	it := itemBy(id)
	if it == nil || r.Mode != "duel" || r.Phase != "battle" || now.Before(r.startAt) {
		return "You can't use that now."
	}
	foe := r.foe(p)
	switch {
	case now.Before(p.cool[id]) || now.Before(p.nextUse):
		return it.Name + " is still recharging."
	case p.gold < float64(it.Cost):
		return "Not enough gold for " + it.Name + "."
	}
	if it.Kind == "curse" {
		switch {
		case foe == nil:
			return "You have no rival to curse."
		case foe.conn == nil:
			return "Your rival is offline."
		case now.Before(r.startAt.Add(peace)):
			return "Curses are sealed for the first 30 seconds."
		case now.Before(foe.graceUntil) || now.Before(foe.curseUntil):
			return foe.Name + " can't be cursed again yet."
		case id == "fog" && now.Before(foe.fogUntil):
			return foe.Name + " is already in the fog."
		case id == "pickpocket" && foe.lines < 2:
			return foe.Name + " has fewer than two lines to steal."
		}
	}
	switch id {
	case "aegis":
		if now.Before(p.shieldUntil) {
			return "Your shield is already up."
		}
		p.shieldUntil = now.Add(shieldFor)
	case "blessing":
		if p.blessed {
			return "You are already blessed."
		}
		p.blessed = true
	case "courage":
		if p.courage {
			return "You already feel brave."
		}
		p.courage = true
	case "cleanse":
		if !now.Before(p.curseUntil) && !now.Before(p.fogUntil) {
			return "You have no curse to wash away."
		}
		p.curse, p.curseUntil, p.fogUntil = "", time.Time{}, time.Time{}
		p.graceUntil = now.Add(grace)
	case "oracle":
		if p.hints[p.q] || p.got[p.q] > 0 {
			return "The oracle has nothing more to say here."
		}
		p.hints[p.q] = true
	}
	p.gold -= float64(it.Cost)
	p.cool[id] = now.Add(time.Duration(it.Cool) * time.Second)
	p.nextUse = now.Add(useGap)
	if it.Kind == "curse" {
		if now.Before(foe.shieldUntil) {
			foe.shieldUntil = time.Time{}
			r.event("blocked", p, map[string]any{"item": id})
			return ""
		}
		end := now.Add(time.Duration(it.Secs) * time.Second)
		if id == "fog" {
			foe.fogUntil = end // fog is mild, so it may overlap with another curse
			foe.graceUntil = now.Add(grace)
		} else {
			foe.curse, foe.curseUntil = id, end
			foe.graceUntil = end.Add(grace)
		}
	}
	r.event("item", p, map[string]any{"item": id})
	return ""
}
