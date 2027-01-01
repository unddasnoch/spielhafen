package engine

import (
	"context"
	"io"
	"net"
	"time"
)

// LocalStatusTest exercises the actual Java status client against a single
// loopback-only protocol fixture. No game executable or external connection.
func LocalStatusTest(ctx context.Context) bool {
	l, e := net.Listen("tcp4", "127.0.0.1:0")
	if e != nil {
		return false
	}
	defer l.Close()
	until := time.Now().Add(2 * time.Second)
	l.(*net.TCPListener).SetDeadline(until)
	go func() {
		c, e := l.Accept()
		if e != nil {
			return
		}
		defer c.Close()
		c.SetDeadline(until)
		var request [18]byte
		if _, e = io.ReadFull(c, request[:]); e != nil || request[0] != 15 || request[15] != 1 || request[16] != 1 || request[17] != 0 {
			return
		}
		const status = `{"version":{"name":"Spielhafen test"},"players":{"online":0}}`
		c.Write(append([]byte{byte(len(status) + 2), 0, byte(len(status))}, status...))
	}()
	c, e := (&net.Dialer{Deadline: until}).DialContext(ctx, "tcp4", l.Addr().String())
	if e != nil {
		return false
	}
	players, ok := javaStatus(c)
	return ok && players != nil && *players == 0
}
