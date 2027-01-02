package main

import (
	"context"
	"crypto/tls"
	"encoding/json"
	"errors"
	"github.com/unddasnoch/spielhafen/backend/internal/api"
	"github.com/unddasnoch/spielhafen/backend/internal/database"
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
	if os.Getenv("PANEL_IN_CONTAINER") == "1" && os.Getenv("PANEL_PREVIEW") != "1" && os.Getenv("PANEL_V2_ROOT") == "" {
		log.Fatal("legacy configuration: use ghcr.io/unddasnoch/spielhafen:1.25.0 with the original volumes; no automatic migration")
	}
	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancel()
	if len(os.Args) == 2 && os.Args[1] == "agent" {
		if agent(ctx) != nil {
			log.Print("agent_configuration_unavailable")
		}
		return
	}
	var fleetTLS *tls.Config
	cfg := api.Settings(os.Getenv)
	if os.Getenv("PANEL_PREVIEW") == "1" {
		if problem := provision(); problem != "" {
			log.Print(problem)
			os.Exit(1)
		}
		os.Setenv("PANEL_V2_ROOT", "/data")
		os.Setenv("PANEL_V2_FRESH", "1")
		os.Setenv("PANEL_TLS_CERT", "/keys/panel.crt")
		os.Setenv("PANEL_TLS_KEY", "/keys/panel.key.pem")
	}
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
	var docker *engine.Engine
	if sdk, err := engine.New(); err == nil {
		docker = sdk
		defer sdk.Close()
		probe = sdk.Ping
		if cfg.Mode == "ready" {
			go sdk.Watch(ctx)
		}
	}
	panel := api.New(cfg, probe)
	assets := os.DirFS("dist")
	handler := panel.Handler(assets)
	root := os.Getenv("PANEL_V2_ROOT")
	cert, key := os.Getenv("PANEL_TLS_CERT"), os.Getenv("PANEL_TLS_KEY")
	if root != "" {
		if cert == "" || key == "" || cfg.Mode != "ready" {
			log.Print("secure_inventory_configuration_required")
			return
		}
		if os.Getenv("PANEL_V2_FRESH") == "1" && database.Fresh(ctx, root) != nil {
			log.Print("private_empty_directory_required")
			return
		}
		security, closeDB, err := database.OpenInventory(ctx, root, os.Getenv("PANEL_KEY_FILE"), os.Getenv("PANEL_V2_KEYS"), os.Getenv("PANEL_ORIGIN"), docker)
		if err != nil {
			log.Print("inventory_unavailable")
			return
		}
		defer closeDB()
		mux := http.NewServeMux()
		if os.Getenv("PANEL_PREVIEW") == "1" && os.Getenv("PANEL_TRIAL_OWNER") != "" {
			mux.HandleFunc("/api/v2/local-trial", security.LocalTrial(docker, os.Getenv("PANEL_TRIAL_OWNER"), os.Getenv("PANEL_TRIAL_IMAGE")))
		}
		if file := os.Getenv("PANEL_AGENT_CA"); file != "" {
			roots := trust(file)
			if roots == nil {
				log.Print("agent_ca_unavailable")
				return
			}
			fleetTLS = &tls.Config{MinVersion: tls.VersionTLS13, ClientAuth: tls.RequestClientCert, ClientCAs: roots}
			mux.HandleFunc("/api/v2/fleet", security.Fleet)
			mux.HandleFunc("/api/v2/fleet/poll", security.Poll(roots))
		}
		mux.HandleFunc("/api/v2/setup", security.Setup(root, docker.Ping))
		mux.HandleFunc("/api/v2/diagnosis/ports", security.PortPreview(engine.PortInventory{Engine: docker}))
		mux.Handle("/api/v2/security/login", security)
		mux.Handle("/api/v2/security/logout", security)
		mux.HandleFunc("/api/v2/events", security.Events)
		mux.HandleFunc("/api/v2/access", security.Access)
		mux.HandleFunc("/api/v2/draft", security.Draft)
		mux.HandleFunc("/api/v2/games", security.GameActions(gameWorker(ctx)))
		mux.HandleFunc("/api/v2/relay-address", security.EditRelay)
		mux.Handle("/api/v2/security/mask", security)
		mux.Handle("/api/v2/security/reveal", security)
		mux.HandleFunc("/api/v2/cleanup", security.CleanupPreview(docker))
		mux.Handle("/", panel.WithCards(assets, http.HandlerFunc(security.Cards)))
		handler = mux
	}
	srv := &http.Server{Addr: cfg.Address, Handler: api.Protect(handler), ReadHeaderTimeout: 3 * time.Second, ReadTimeout: 5 * time.Second, WriteTimeout: 5 * time.Second, IdleTimeout: 30 * time.Second, MaxHeaderBytes: 16384}
	srv.TLSConfig = fleetTLS
	ln, err := net.Listen("tcp", srv.Addr)
	if err != nil {
		log.Print("listener_unavailable")
		return
	}
	done := make(chan error, 1)
	go func() {
		if root != "" {
			done <- srv.ServeTLS(ln, cert, key)
			return
		}
		done <- srv.Serve(ln)
	}()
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
