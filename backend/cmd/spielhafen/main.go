package main

import (
	"context"
	"encoding/json"
	"errors"
	"github.com/unddasnoch/spielhafen/backend/internal/api"
	"github.com/unddasnoch/spielhafen/backend/internal/engine"
	"github.com/unddasnoch/spielhafen/backend/internal/system"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"
)

func main() {
	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancel()
	cfg := api.Settings(os.Getenv)
	if len(os.Args) == 2 && os.Args[1] == "inspect-system" {
		var provider system.Provider
		if cfg.Mode == "ready" {
			if sdk, err := engine.New(); err == nil {
				defer sdk.Close()
				provider = sdk
			}
		}
		path := os.Getenv("PANEL_DATA")
		if path == "" {
			path = "/data"
		}
		report := system.Probe(ctx, provider, path)
		report.Confirm(os.Getenv("PANEL_HOST_PLATFORM"))
		_ = json.NewEncoder(os.Stdout).Encode(report)
		return
	}
	if cfg.Mode == "invalid_config" {
		log.Print("invalid_config: diagnostic endpoint on loopback only")
	}
	probe := func(context.Context) bool { return false }
	if sdk, err := engine.New(); err == nil {
		defer sdk.Close()
		probe = sdk.Ping
		if cfg.Mode == "ready" {
			go sdk.Watch(ctx)
		}
	}
	panel := api.New(cfg, probe)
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
