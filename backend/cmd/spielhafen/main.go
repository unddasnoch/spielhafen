package main

import (
	"context"
	"errors"
	"github.com/unddasnoch/spielhafen/backend/internal/api"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"
)

// Read-only local probe until the full Engine adapter in stage 05.
func engine(ctx context.Context) bool {
	tr := &http.Transport{DialContext: func(ctx context.Context, _, _ string) (net.Conn, error) {
		return (&net.Dialer{}).DialContext(ctx, "unix", "/var/run/docker.sock")
	}, DisableKeepAlives: true, MaxResponseHeaderBytes: 8192}
	req, _ := http.NewRequestWithContext(ctx, "GET", "http://docker/_ping", nil)
	res, err := tr.RoundTrip(req)
	if err != nil {
		return false
	}
	defer res.Body.Close()
	return res.StatusCode == 200 && res.Header.Get("API-Version") != ""
}

func main() {
	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancel()
	cfg := api.Settings(os.Getenv)
	if cfg.Mode == "invalid_config" {
		log.Print("invalid_config: diagnostic endpoint on loopback only")
	}
	panel := api.New(cfg, engine)
	srv := &http.Server{Addr: cfg.Address, Handler: panel.Handler(os.DirFS("dist")), ReadHeaderTimeout: 3 * time.Second, ReadTimeout: 5 * time.Second, WriteTimeout: 5 * time.Second, IdleTimeout: 30 * time.Second, MaxHeaderBytes: 16384}
	ln, err := net.Listen("tcp", srv.Addr)
	if err != nil {
		log.Print("listener_unavailable")
		return
	}
	done := make(chan error, 1)
	go func() { done <- srv.Serve(ln) }()
	go func() {
		ticker := time.NewTicker(5 * time.Second)
		defer ticker.Stop()
		for {
			panel.Refresh(ctx)
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
			}
		}
	}()
	select {
	case err := <-done:
		if !errors.Is(err, http.ErrServerClosed) {
			log.Print("listener_stopped")
		}
	case <-ctx.Done():
		panel.Stop()
		deadline, end := context.WithTimeout(context.Background(), 8*time.Second)
		defer end()
		if srv.Shutdown(deadline) != nil {
			srv.Close()
		}
		<-done
	}
}
