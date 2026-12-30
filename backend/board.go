package main

import (
	"context"
	"log"
	"slices"
	"time"
)

const boardSize = 10

// Run is one finished endless run, as it is saved.
type endlessRun struct {
	level, last  string
	names, looks []string
	beaten, secs int
	clients      []*Client // who is still looking at the result
}

// BoardRow is one line of the top ten. A party that played more than once shows only its best run.
type BoardRow struct {
	ID     int64    `json:"id"`
	Names  []string `json:"names"`
	Looks  []string `json:"looks"`
	Beaten int      `json:"beaten"`
	Last   string   `json:"last"`
	Secs   int      `json:"secs"`
}

// endlessRun returns the finished run, or nil when there is nothing to remember.
func (r *Room) endlessRun() *endlessRun {
	if r.Mode != "endless" || len(r.raid.past) == 0 {
		return nil
	}
	x := &endlessRun{level: r.Level, last: r.raid.foe.Name, beaten: len(r.raid.past), secs: max(0, int(time.Since(r.startAt).Seconds()))}
	for _, p := range r.players {
		x.names, x.looks = append(x.names, p.Name), append(x.looks, p.Avatar)
		if p.conn != nil {
			x.clients = append(x.clients, p.conn)
		}
	}
	return x
}
func (h *Hub) saveRun(x *endlessRun) {
	ctx, stop := context.WithTimeout(context.Background(), 5*time.Second)
	defer stop()
	var id int64
	if err := h.db.QueryRow(ctx, "INSERT INTO endless_runs (level, names, looks, beaten, last_boss, secs) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id", x.level, x.names, x.looks, x.beaten, x.last, x.secs).Scan(&id); err != nil {
		log.Println("save run:", err)
		return
	}
	h.sendBoard(x.level, id, x.clients...)
}

// sendBoard sends the top ten of one difficulty. mine is the run that just ended, or 0.
func (h *Hub) sendBoard(level string, mine int64, to ...*Client) {
	if h.db == nil || !slices.Contains([]string{"easy", "mixed", "medium"}, level) {
		return
	}
	ctx, stop := context.WithTimeout(context.Background(), 5*time.Second)
	defer stop()
	list := []BoardRow{}
	q, err := h.db.Query(ctx, `SELECT id, names, looks, beaten, last_boss, secs FROM (
		SELECT DISTINCT ON (who) * FROM (SELECT *, (SELECT array_agg(lower(n) ORDER BY lower(n)) FROM unnest(names) n) AS who FROM endless_runs WHERE level = $1) a
		ORDER BY who, beaten DESC, secs, id) b
		ORDER BY beaten DESC, secs, id LIMIT $2`, level, boardSize)
	if err == nil {
		for q.Next() {
			var b BoardRow
			if err = q.Scan(&b.ID, &b.Names, &b.Looks, &b.Beaten, &b.Last, &b.Secs); err != nil {
				break
			}
			list = append(list, b)
		}
		q.Close()
		if err == nil {
			err = q.Err()
		}
	}
	if err != nil {
		log.Println("board:", err)
		return
	}
	for _, c := range to {
		c.send(map[string]any{"t": "board", "level": level, "rows": list, "mine": mine})
	}
}
