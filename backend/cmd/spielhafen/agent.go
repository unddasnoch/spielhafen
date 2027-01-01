package main

import (
	"context"
	"crypto/tls"
	"crypto/x509"
	"github.com/unddasnoch/spielhafen/backend/internal/engine"
	"github.com/unddasnoch/spielhafen/backend/internal/fleet"
	"os"
)

type localTarget struct {
	e *engine.Engine
	t engine.Target
}

func (l localTarget) State(ctx context.Context) string { return l.e.VerifiedState(ctx, l.t) }
func (l localTarget) Change(ctx context.Context, action string) error {
	if l.State(ctx) == "unknown" {
		return fleet.ErrDenied
	}
	return l.e.Change(ctx, l.t, action, 0)
}
func trust(file string) *x509.CertPool {
	raw, e := os.ReadFile(file)
	pool := x509.NewCertPool()
	if e != nil || !pool.AppendCertsFromPEM(raw) {
		return nil
	}
	return pool
}
func agent(ctx context.Context) error {
	env := os.Getenv
	cert, e := tls.LoadX509KeyPair(env("AGENT_CERT"), env("AGENT_KEY"))
	if e != nil {
		return e
	}
	sdk, e := engine.New()
	if e != nil {
		return e
	}
	defer sdk.Close()
	target := engine.Target{Owner: env("AGENT_OWNER"), ID: env("AGENT_CONTAINER"), Image: env("AGENT_IMAGE")}
	a, e := fleet.New(env("AGENT_HOST"), env("AGENT_SERVER"), env("AGENT_DIR"), env("PANEL_ORIGIN"), cert, trust(env("AGENT_PANEL_CA")), localTarget{sdk, target})
	if e != nil {
		return e
	}
	a.Run(ctx)
	return nil
}
