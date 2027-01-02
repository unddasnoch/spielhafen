package main

import (
	"context"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
)

// The game worker inherits only a Unix listener in a private random directory.
// The only public listener is the Go HTTPS server.
func gameWorker(ctx context.Context) *http.Client {
	if os.Getenv("PANEL_PREVIEW") != "1" {
		return nil
	}
	dir, err := os.MkdirTemp("/data", ".worker-")
	if err != nil {
		return nil
	}
	socket := filepath.Join(dir, "game.sock")
	listener, err := net.ListenUnix("unix", &net.UnixAddr{Name: socket, Net: "unix"})
	if err != nil {
		os.Remove(dir)
		return nil
	}
	listener.SetUnlinkOnClose(false)
	defer listener.Close()
	fd, err := listener.File()
	if err != nil {
		os.RemoveAll(dir)
		return nil
	}
	defer fd.Close()
	cmd := exec.CommandContext(ctx, "/usr/local/bin/node", "apps/panel/api/server.ts", "--game-worker")
	cmd.ExtraFiles = []*os.File{fd}
	cmd.Env = []string{"PATH=/usr/local/bin:/usr/bin:/bin", "NODE_ENV=production", "HOME=/data/games", "TMPDIR=/data/games", "PANEL_DATA=/data/games", "PANEL_KEY_FILE=/keys/games.key", "PANEL_IN_CONTAINER=1", "GAME_LAN_IP=" + os.Getenv("GAME_LAN_IP")}
	if err = cmd.Start(); err != nil {
		os.RemoveAll(dir)
		return nil
	}
	go func() {
		err := cmd.Wait()
		os.RemoveAll(dir)
		if ctx.Err() == nil && err != nil {
			log.Print("game_worker_unavailable")
		}
	}()
	return &http.Client{Transport: &http.Transport{DialContext: func(ctx context.Context, _, _ string) (net.Conn, error) {
		return (&net.Dialer{}).DialContext(ctx, "unix", socket)
	}}, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
}
