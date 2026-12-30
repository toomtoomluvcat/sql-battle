package main

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"log"
	"net"
	"net/http"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"time"
	"unicode"

	"github.com/coder/websocket"
	"github.com/jackc/pgx/v5/pgxpool"
)

var avatars = strings.Fields("warrior bishop shieldbearer wizard thief")

const maxRooms, maxPerIP = 200, 30

type Client struct {
	ws     *websocket.Conn
	out    chan []byte
	stop   context.CancelFunc
	room   *Room
	p      *Player
	tried  time.Time // practice runs
	trying atomic.Bool
}

func (c *Client) send(v any) {
	b, err := json.Marshal(v)
	if err != nil {
		log.Println("encode:", err)
		return
	}
	select {
	case c.out <- b:
	default:
		c.stop() // too slow to keep up; the browser will reconnect
	}
}

type Hub struct {
	mu    sync.Mutex
	rooms map[string]*Room
	ips   map[string]int
	judge *Judge
	db    *pgxpool.Pool
}

func newHub(j *Judge, db *pgxpool.Pool) *Hub {
	return &Hub{rooms: map[string]*Room{}, ips: map[string]int{}, judge: j, db: db}
}
func (h *Hub) loop() {
	for now := range time.Tick(500 * time.Millisecond) {
		h.mu.Lock()
		list := make([]*Room, 0, len(h.rooms))
		for _, r := range h.rooms {
			list = append(list, r)
		}
		h.mu.Unlock()
		for _, r := range list {
			r.tick(now)
			r.mu.Lock()
			if slices.ContainsFunc(r.players, func(p *Player) bool { return p.conn != nil }) {
				r.touched = now
			}
			old := now.Sub(r.touched) > 5*time.Minute
			r.mu.Unlock()
			if old {
				h.mu.Lock()
				delete(h.rooms, r.Code)
				h.mu.Unlock()
			}
		}
	}
}

// save stores the result. Every value is a parameter, never part of the SQL text.
func (h *Hub) save(r *Room) {
	if h.db == nil {
		return
	}
	slugs := []string{} // never nil: the column refuses NULL
	for _, q := range r.quests {
		slugs = append(slugs, q.Slug)
	}
	if r.solo() { // each hero draws their own quests
		for _, p := range r.players {
			for q := range p.hero.seen {
				if !slices.Contains(slugs, q) {
					slugs = append(slugs, q)
				}
			}
		}
		slices.Sort(slugs)
	}
	type row struct {
		n, a, c        string
		s, cl, m, seat int
		won            bool
	}
	var rows []row
	for i, p := range r.players {
		rows = append(rows, row{p.Name, p.Avatar, p.Class, p.score + p.hero.damage, p.cleared() + p.hero.clears, p.misses, i, r.won(i)})
	}
	code, mode, level, reason, started := r.Code, r.Mode, r.Level, r.reason, r.startAt
	run := r.endlessRun()
	go func() {
		if run != nil {
			h.saveRun(run)
		}
		ctx, stop := context.WithTimeout(context.Background(), 5*time.Second)
		defer stop()
		tx, err := h.db.Begin(ctx)
		if err == nil {
			defer tx.Rollback(ctx)
			var id int64
			err = tx.QueryRow(ctx, "INSERT INTO matches (room, mode, level, quests, started_at, reason) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id", code, mode, level, slugs, started, reason).Scan(&id)
			for _, x := range rows {
				if err == nil {
					_, err = tx.Exec(ctx, "INSERT INTO match_players VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)", id, x.seat, x.n, x.a, x.c, x.s, x.cl, x.m, x.won)
				}
			}
			if err == nil {
				err = tx.Commit(ctx)
			}
		}
		if err != nil {
			log.Println("save match:", err)
		}
	}()
}
func (r *Room) won(seat int) bool { return r.winner == seat || r.raid.won }

func randCode() string {
	const abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
	b := make([]byte, 4)
	rand.Read(b)
	for i := range b {
		b[i] = abc[int(b[i])%len(abc)]
	}
	return string(b)
}
func randToken() string { b := make([]byte, 24); rand.Read(b); return hex.EncodeToString(b) }
func cleanName(s string) string {
	s = strings.Join(strings.Fields(strings.Map(func(c rune) rune {
		if unicode.IsControl(c) || unicode.Is(unicode.Cf, c) {
			return -1
		}
		return c
	}, s)), " ")
	if r := []rune(s); len(r) > 14 {
		s = strings.TrimSpace(string(r[:14]))
	}
	if s == "" {
		return "Adventurer"
	}
	return s
}

type inbound struct {
	T, Name, Avatar, Class, Mode, Level, Code, Token, SQL, Item, Slug string
	Q, Lines, Step                                                    int
}

func (h *Hub) enter(c *Client, r *Room, m inbound) {
	av := m.Avatar
	if !okLook(av) {
		av = avatars[0]
	}
	p := &Player{Token: randToken(), Name: cleanName(m.Name), Avatar: av}
	if r.Mode == "endless" {
		p.Class = classBy(baseOf(m.Class)).ID
		p.Avatar = lookOf(p.Class, m.Avatar)
	}
	p.reset()
	p.conn, c.room, c.p = c, r, p
	r.players = append(r.players, p)
	c.send(map[string]any{"t": "joined", "token": p.Token, "code": r.Code})
	r.event("joined", p, nil)
	r.broadcast(time.Now())
}

func (h *Hub) handle(c *Client, m inbound) {
	fail := func(s string) { c.send(map[string]any{"t": "error", "message": s}) }
	if m.T == "board" {
		go h.sendBoard(m.Level, 0, c)
		return
	}
	if c.room == nil {
		if h.practice(c, m) {
			return
		}
		switch m.T {
		case "create":
			if !slices.Contains([]string{"easy", "mixed", "medium"}, m.Level) {
				m.Level = "mixed"
			}
			h.mu.Lock()
			if len(h.rooms) >= maxRooms {
				h.mu.Unlock()
				fail("Every room is taken. Try again in a few minutes.")
				return
			}
			code := randCode()
			for h.rooms[code] != nil {
				code = randCode()
			}
			mode := "duel"
			if m.Mode == "endless" || m.Mode == "story" {
				mode = m.Mode
			}
			r := newRoom(code, mode, m.Level, h.judge, h.save)
			h.rooms[code] = r
			h.mu.Unlock()
			r.mu.Lock()
			h.enter(c, r, m)
			r.mu.Unlock()
		case "join":
			h.mu.Lock()
			r := h.rooms[strings.ToUpper(strings.TrimSpace(m.Code))]
			h.mu.Unlock()
			if r == nil {
				fail("No room has that code. Check it with your friend.")
				return
			}
			r.mu.Lock()
			defer r.mu.Unlock()
			if r.Phase != "lobby" || len(r.players) >= r.size() {
				fail("That room is full or already fighting.")
				return
			}
			h.enter(c, r, m)
		case "resume":
			h.mu.Lock()
			r := h.rooms[m.Code]
			h.mu.Unlock()
			if r != nil {
				r.mu.Lock()
				defer r.mu.Unlock()
				for _, p := range r.players {
					if p.Token != "" && p.Token == m.Token {
						if p.conn != nil {
							p.conn.stop()
						}
						p.conn, c.room, c.p = c, r, p
						if r.Phase != "lobby" && r.Phase != "story" && (r.Mode != "endless" || p.hero.quest.Slug != "") {
							c.send(r.questMsg(p))
							p.sendRuns()
						}
						if r.Phase == "done" {
							r.sendAnswers()
						}
						r.event("back", p, nil)
						c.send(r.logMsg())
						r.broadcast(time.Now())
						return
					}
				}
			}
			c.send(map[string]any{"t": "gone"})
		}
		return
	}
	r, p := c.room, c.p
	if m.T == "run" {
		go func() {
			if s := r.run(p, m.Q, m.SQL); s != "" {
				fail(s)
			}
		}()
		return
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	if p.conn != c {
		return
	}
	now := time.Now()
	switch m.T {
	case "ready": // locks the character; there is no way back
		if r.Phase == "lobby" {
			p.ready = true
		}
	case "start", "again":
		act := r.again
		if m.T == "start" {
			act = func(p *Player) string { return r.start(p, now) }
		}
		f := act(p)
		if f != "" {
			fail(f)
		}
	case "pick":
		if r.Phase != "lobby" || p.ready {
			fail("Your character is locked in.")
		} else if r.Mode == "endless" {
			p.Class = classBy(baseOf(m.Class)).ID
			p.Avatar = lookOf(p.Class, m.Avatar)
		} else if okLook(m.Avatar) {
			p.Avatar = m.Avatar
		}
	case "card":
		r.pickCard(p, m.Q, now)
	case "redraw":
		r.redraw(p)
	case "choose":
		r.aim(p, m.Q)
	case "vote":
		if r.Mode == "story" && r.playing() {
			if s := r.vote(p, m.Step, m.Q, now); s != "" {
				fail(s)
			}
		}
	case "typing":
		if m.Q >= 0 && m.Q < questsPerMatch {
			p.q, p.lines = m.Q, min(max(m.Lines, 0), 99)
		}
		return // the next tick carries it
	case "use":
		if s := r.use(p, m.Item, now); s != "" {
			fail(s)
		}
	case "forfeit":
		if r.playing() {
			r.quit(p)
		}
	case "leave":
		r.remove(p)
		p.conn, c.room, c.p = nil, nil, nil
		c.send(map[string]any{"t": "gone"})
	}
	r.broadcast(now)
}

// clientIP trusts X-Forwarded-For only from a proxy on this machine, and only the last entry, which that proxy wrote.
func clientIP(req *http.Request) string {
	ip, _, _ := net.SplitHostPort(req.RemoteAddr)
	if a := net.ParseIP(ip); a != nil && a.IsLoopback() {
		l := strings.Split(strings.Join(req.Header.Values("X-Forwarded-For"), ","), ",")
		if f := net.ParseIP(strings.TrimSpace(l[len(l)-1])); f != nil {
			return f.String()
		}
	}
	return ip
}

// playing counts live matches. The updater waits until there are none.
func (h *Hub) playing() int {
	h.mu.Lock()
	rooms := make([]*Room, 0, len(h.rooms))
	for _, r := range h.rooms {
		rooms = append(rooms, r)
	}
	h.mu.Unlock()
	n := 0
	for _, r := range rooms {
		r.mu.Lock()
		if r.playing() {
			n++
		}
		r.mu.Unlock()
	}
	return n
}

func (h *Hub) ServeHTTP(w http.ResponseWriter, req *http.Request) {
	ip := clientIP(req)
	h.mu.Lock()
	full := h.ips[ip] >= maxPerIP
	if !full {
		h.ips[ip]++
	}
	h.mu.Unlock()
	if full {
		http.Error(w, "Too many connections", http.StatusTooManyRequests)
		return
	}
	defer func() {
		h.mu.Lock()
		if h.ips[ip]--; h.ips[ip] <= 0 {
			delete(h.ips, ip)
		}
		h.mu.Unlock()
	}()
	ws, err := websocket.Accept(w, req, allowed) // refuses pages from other origins
	if err != nil {
		return
	}
	ws.SetReadLimit(10_000)
	ctx, stop := context.WithCancel(context.Background())
	c := &Client{ws: ws, out: make(chan []byte, 64), stop: stop}
	defer stop()
	go func() {
		defer ws.CloseNow()
		ping := time.NewTicker(15 * time.Second)
		defer ping.Stop()
		for {
			var err error
			wctx, done := context.WithTimeout(ctx, 10*time.Second)
			select {
			case <-ctx.Done():
				done()
				return
			case b := <-c.out:
				err = ws.Write(wctx, websocket.MessageText, b)
			case <-ping.C:
				err = ws.Ping(wctx)
			}
			done()
			if err != nil {
				stop()
				return
			}
		}
	}()
	c.send(map[string]any{"t": "hello", "items": items, "bosses": bosses, "classes": classes, "skins": skins, "endless": true, "deck": deck, "now": ms(time.Now()), "ping": true, "story": storyIntro()})
	tokens, last := 40.0, time.Now()
	for {
		_, b, err := ws.Read(ctx)
		if err != nil {
			break
		}
		now := time.Now()
		tokens = min(40, tokens+now.Sub(last).Seconds()*20)
		last = now
		if tokens--; tokens < 0 {
			break
		}
		var m inbound
		if json.Unmarshal(b, &m) != nil {
			break
		}
		if m.T == "ping" { // lets the browser notice a dead link quickly
			c.send(map[string]any{"t": "pong"})
			continue
		}
		h.handle(c, m)
	}
	if r := c.room; r != nil {
		r.mu.Lock()
		if c.p != nil && c.p.conn == c {
			c.p.conn, c.p.awayAt = nil, time.Now()
			r.event("away", c.p, nil)
			r.broadcast(time.Now())
		}
		r.mu.Unlock()
	}
}
