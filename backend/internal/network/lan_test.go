package network

import (
	"io"
	"net"
	"net/netip"
	"os"
	"testing"
	"time"
)

// Two separate Linux kernels joined only by an isolated Ethernet link.
func TestVirtualLAN(t *testing.T) {
	role := os.Getenv("SH_LAN_ROLE")
	if role == "" {
		t.Skip("requires scripts/check-lan.sh")
	}
	p, e := Inspect("eth0", "host")
	if e != nil {
		t.Fatal(e)
	}
	p.Trust = "confirmed"
	if role == "server" {
		local := Standard()
		lan := Endpoint{"lan", netip.MustParseAddr("192.168.97.1")}
		for i, ep := range []Endpoint{local, lan} {
			if ep.Validate(p) != nil {
				t.Fatal("unverified binding")
			}
			l, e := net.ListenTCP("tcp4", &net.TCPAddr{IP: ep.Address.AsSlice(), Port: 31000 + i})
			if e != nil {
				t.Fatal(e)
			}
			defer l.Close()
			if !Assess(ep, p, l.Addr().(*net.TCPAddr).AddrPort().Addr(), false).Bound {
				t.Fatal("bind")
			}
			if i == 0 {
				c, e := net.DialTimeout("tcp4", "127.0.0.1:31000", time.Second)
				if e != nil {
					t.Fatal(e)
				}
				c.Close()
				continue
			}
			l.SetDeadline(time.Now().Add(60 * time.Second))
			c, e := l.AcceptTCP()
			if e != nil {
				t.Fatal(e)
			}
			defer c.Close()
			if c.RemoteAddr().(*net.TCPAddr).IP.String() != "192.168.97.2" {
				t.Fatal("unexpected peer")
			}
			c.SetDeadline(time.Now().Add(10 * time.Second))
			if _, e = c.Write([]byte("LAN")); e != nil {
				t.Fatal(e)
			}
			var done [2]byte
			if _, e = io.ReadFull(c, done[:]); e != nil || string(done[:]) != "OK" {
				t.Fatal("peer confirmation")
			}
		}
		return
	}
	if role != "peer" {
		t.Fatal(role)
	}
	var c net.Conn
	for range 20 {
		c, e = net.DialTimeout("tcp4", "192.168.97.1:31001", time.Second)
		if e == nil {
			break
		}
		time.Sleep(500 * time.Millisecond)
	}
	if e != nil {
		t.Fatal(e)
	}
	defer c.Close()
	c.SetDeadline(time.Now().Add(10 * time.Second))
	var msg [3]byte
	if _, e = io.ReadFull(c, msg[:]); e != nil || string(msg[:]) != "LAN" {
		t.Fatal("LAN unreachable")
	}
	if leak, e := net.DialTimeout("tcp4", "192.168.97.1:31000", 2*time.Second); e == nil {
		leak.Close()
		t.Fatal("local listener exposed")
	}
	if _, e = c.Write([]byte("OK")); e != nil {
		t.Fatal(e)
	}
	t.Log("LAN peer connected; loopback-only service inaccessible")
	time.Sleep(time.Second)
}
