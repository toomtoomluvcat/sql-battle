package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/coder/websocket"
)

// Pages on other hosts may connect only if ALLOW_ORIGIN lists them, separated by commas.
// Example: ALLOW_ORIGIN=someone.github.io,localhost:3000
var allowed *websocket.AcceptOptions

func main() {
	if len(os.Args) > 1 && os.Args[1] == "setup" {
		if err := setup(context.Background()); err != nil {
			log.Fatal(err)
		}
		log.Println("Database ready")
		return
	}
	if o := os.Getenv("ALLOW_ORIGIN"); o != "" {
		allowed = &websocket.AcceptOptions{OriginPatterns: strings.Split(o, ",")}
	}
	if os.Getenv("TEST_FAST") == "1" {
		log.Println("TEST_FAST is on: item balance is disabled")
		testFast()
	}
	arena, err := openArena()
	if err != nil {
		log.Fatal(err)
	}
	judge, err := newJudge(arena)
	if err != nil {
		log.Fatal(err)
	}
	db, err := openPool("battle_app", "PG_APP_PASSWORD", "battle_app", 4, nil)
	if err != nil {
		log.Fatal(err)
	}
	hub := newHub(judge, db)
	go hub.loop()
	mux := http.NewServeMux()
	mux.Handle("GET /ws", hub)
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) { w.Write([]byte("ok")) })
	mux.HandleFunc("GET /status", func(w http.ResponseWriter, _ *http.Request) { w.Write([]byte(strconv.Itoa(hub.playing()))) })
	web := os.Getenv("WEB_DIR")
	if web == "" {
		web = "../frontend/out"
	}
	mux.Handle("GET /", http.FileServer(http.Dir(web)))
	secure := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hd := w.Header()
		hd.Set("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ws://"+r.Host+" wss://"+r.Host+"; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
		hd.Set("X-Content-Type-Options", "nosniff")
		hd.Set("Referrer-Policy", "no-referrer")
		mux.ServeHTTP(w, r)
	})
	addr := os.Getenv("HOST") + ":" + env("PORT")
	log.Println("SQL Battle on", addr)
	log.Fatal((&http.Server{Addr: addr, Handler: secure, ReadHeaderTimeout: 5 * time.Second, IdleTimeout: time.Minute}).ListenAndServe())
}
