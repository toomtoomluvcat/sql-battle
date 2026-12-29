package main

import (
	"embed"
	"encoding/json"
)

//go:embed data
var dataFS embed.FS

type Quest struct {
	Slug    string   `json:"slug"`
	Level   string   `json:"level"`
	Title   string   `json:"title"`
	NPC     string   `json:"npc"`
	Skill   string   `json:"skill"`
	Story   string   `json:"story"`
	About   string   `json:"about"` // what the data means
	Task    string   `json:"task"`
	Example string   `json:"example"` // why the example output looks as it does
	Tables  []string `json:"tables"`
	Ordered bool     `json:"ordered"`
	SQL     string   `json:"sql"`
	Hint    string   `json:"hint"`
}
type rowsByTable map[string][][]any

var (
	quests []Quest
	schema map[string][][2]string
	world  rowsByTable // the rows players see
	trial  rowsByTable // a hidden second copy with other rows
	ddl    string
	tables = []string{"guilds", "heroes", "items", "bags", "monsters", "battles"}
)

func init() {
	load := func(f string, v any) {
		b, err := dataFS.ReadFile("data/" + f)
		if err == nil {
			err = json.Unmarshal(b, v)
		}
		if err != nil {
			panic(f + ": " + err.Error())
		}
	}
	load("quests.json", &quests)
	load("schema.json", &schema)
	load("world.json", &world)
	load("trial.json", &trial)
	b, _ := dataFS.ReadFile("data/schema.sql")
	ddl = string(b)
}
