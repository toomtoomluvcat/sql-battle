package main

import (
	"net/http"
	"testing"
)

func TestClientIP(t *testing.T) {
	for _, c := range [][3]string{
		{"127.0.0.1:9", "203.0.113.7", "203.0.113.7"},
		{"127.0.0.1:9", "6.6.6.6, 203.0.113.7", "203.0.113.7"}, // a forged first entry is ignored
		{"[::1]:9", "", "::1"},
		{"198.51.100.4:9", "203.0.113.7", "198.51.100.4"}, // not from our proxy
	} {
		r := &http.Request{RemoteAddr: c[0], Header: http.Header{}}
		if c[1] != "" {
			r.Header.Set("X-Forwarded-For", c[1])
		}
		if ip := clientIP(r); ip != c[2] {
			t.Fatal(c, ip)
		}
	}
}
