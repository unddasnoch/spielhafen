package database

import (
	"bytes"
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"encoding/json"
	"github.com/google/uuid"
	"github.com/unddasnoch/spielhafen/backend/internal/fleet"
	"github.com/unddasnoch/spielhafen/backend/internal/storage"
	"math/big"
	"net"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"
)

type labCA struct {
	cert *x509.Certificate
	key  *ecdsa.PrivateKey
	pool *x509.CertPool
}

func newCA(t *testing.T) labCA {
	key, e := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	must(t, e)
	ca := &x509.Certificate{SerialNumber: big.NewInt(1), NotBefore: time.Now().Add(-time.Hour), NotAfter: time.Now().Add(time.Hour), IsCA: true, BasicConstraintsValid: true, KeyUsage: x509.KeyUsageCertSign}
	raw, e := x509.CreateCertificate(rand.Reader, ca, ca, &key.PublicKey, key)
	must(t, e)
	cert, e := x509.ParseCertificate(raw)
	must(t, e)
	pool := x509.NewCertPool()
	pool.AddCert(cert)
	return labCA{cert, key, pool}
}
func (c labCA) issue(t *testing.T, server bool) tls.Certificate {
	key, e := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	must(t, e)
	usage := x509.ExtKeyUsageClientAuth
	if server {
		usage = x509.ExtKeyUsageServerAuth
	}
	tpl := &x509.Certificate{SerialNumber: big.NewInt(time.Now().UnixNano()), NotBefore: time.Now().Add(-time.Minute), NotAfter: time.Now().Add(20 * time.Minute), IPAddresses: []net.IP{net.ParseIP("127.0.0.1")}, DNSNames: []string{"controller"}, ExtKeyUsage: []x509.ExtKeyUsage{usage}, KeyUsage: x509.KeyUsageDigitalSignature}
	raw, e := x509.CreateCertificate(rand.Reader, tpl, c.cert, &key.PublicKey, c.key)
	must(t, e)
	return tls.Certificate{Certificate: [][]byte{raw}, PrivateKey: key}
}

type enrollment struct {
	Host, Server, Code string
	Items              []fleetItem
}

func (b *browser) fleetCall(in fleetInputBody, want int) enrollment {
	b.t.Helper()
	data, _ := json.Marshal(in)
	r := httptest.NewRequest("POST", b.s.origin+"/api/v2/fleet", bytes.NewReader(data))
	r.Header.Set("Origin", b.s.origin)
	r.Header.Set("Content-Type", "application/json")
	r.Header.Set("X-CSRF-Token", b.csrf)
	r.AddCookie(b.c)
	w := httptest.NewRecorder()
	b.s.Fleet(w, r)
	if w.Code != want {
		b.t.Fatal(in.Operation, w.Code, want)
	}
	var out enrollment
	must(b.t, json.Unmarshal(w.Body.Bytes(), &out))
	return out
}
func (b *browser) pair(cert tls.Certificate) enrollment {
	return b.fleetCall(fleetInputBody{Operation: "pair", Name: "Hafen", Fingerprint: sum(string(cert.Certificate[0]))}, 200)
}
func (b *browser) command(v enrollment, op string, want int) {
	b.t.Helper()
	b.fleetCall(fleetInputBody{Operation: op, Host: v.Host, Server: v.Server, Request: uuid.NewString()}, want)
}

type localLab struct {
	state     string
	calls     int
	interrupt context.CancelFunc
}

func (l *localLab) State(context.Context) string { return l.state }
func (l *localLab) Change(_ context.Context, action string) error {
	l.calls++
	if action == "start" {
		l.state = "running"
	} else {
		l.state = "stopped"
	}
	if l.interrupt != nil {
		l.interrupt()
		l.interrupt = nil
	}
	return nil
}
func TestFleet(t *testing.T) {
	s, _ := securityFixture(t, 3)
	ca := newCA(t)
	srv := httptest.NewUnstartedServer(s.Poll(ca.pool))
	srv.TLS = &tls.Config{Certificates: []tls.Certificate{ca.issue(t, true)}, ClientAuth: tls.RequestClientCert, MinVersion: tls.VersionTLS13}
	srv.StartTLS()
	defer srv.Close()
	s.origin = srv.URL
	owner := member(t, s, "owner")
	ctx := t.Context()
	var agents []*fleet.Agent
	var targets []enrollment
	var labs []*localLab
	for range 2 {
		cert := ca.issue(t, false)
		v := owner.pair(cert)
		dir := t.TempDir()
		must(t, os.Chmod(dir, 0700))
		must(t, os.WriteFile(dir+"/pair.txt", []byte(v.Code), 0600))
		l := &localLab{state: "stopped"}
		a, e := fleet.New(v.Host, v.Server, dir, s.origin, cert, ca.pool, l)
		must(t, e)
		must(t, a.Poll(ctx))
		raw, _ := json.Marshal(fleet.Report{Host: v.Host, Server: v.Server, Code: v.Code, State: "stopped"})
		r := httptest.NewRequest("POST", s.origin+"/api/v2/fleet/poll", bytes.NewReader(raw))
		r.Header.Set("Content-Type", "application/json")
		leaf, e := x509.ParseCertificate(cert.Certificate[0])
		must(t, e)
		r.TLS = &tls.ConnectionState{Version: tls.VersionTLS13, PeerCertificates: []*x509.Certificate{leaf}}
		w := httptest.NewRecorder()
		s.Poll(ca.pool)(w, r)
		if w.Code != 403 {
			t.Fatal("pair replay")
		}
		agents = append(agents, a)
		targets = append(targets, v)
		labs = append(labs, l)
	}
	a, b := targets[0], targets[1]
	agents[0].Host = b.Host
	agents[0].Server = b.Server
	if agents[0].Poll(ctx) == nil {
		t.Fatal("wrong pin")
	}
	agents[0].Host = a.Host
	agents[0].Server = a.Server
	owner.access(accessInput{Operation: "assign", Target: "guest-id", Role: "operator", Host: a.Host, Server: a.Server}, 200)
	guest := member(t, s, "guest-id")
	if len(guest.fleetCall(fleetInputBody{Operation: "list"}, 200).Items) != 1 {
		t.Fatal("scope")
	}
	guest.command(b, "start", 403)
	guest.command(a, "start", 200)
	owner.access(accessInput{Operation: "assign", Target: "guest-id", Role: "viewer", Host: a.Host, Server: a.Server}, 200)
	must(t, agents[0].Poll(ctx))
	if labs[0].calls != 0 {
		t.Fatal("revoked task")
	}
	owner.access(accessInput{Operation: "assign", Target: "guest-id", Role: "operator", Host: a.Host, Server: a.Server}, 200)
	guest = member(t, s, "guest-id")
	guest.command(a, "start", 200)
	lost, cancel := context.WithCancel(ctx)
	defer cancel()
	labs[0].interrupt = cancel
	if agents[0].Poll(lost) == nil {
		t.Fatal("missing disconnect")
	}
	must(t, agents[1].Poll(ctx))
	must(t, agents[0].Poll(ctx))
	if labs[0].calls != 1 || labs[1].calls != 0 {
		t.Fatal("duplicate or misrouted")
	}
	owner.command(a, "stop", 200)
	must(t, agents[0].Poll(ctx))
	owner.command(a, "start", 200)
	must(t, agents[0].Poll(ctx))
	owner.command(a, "revoke", 200)
	if agents[0].Poll(ctx) == nil || labs[0].state != "running" {
		t.Fatal("revocation")
	}
	owner.command(b, "start", 200)
	must(t, agents[1].Poll(ctx))
	s.now = func() time.Time { return time.Now().Add(21 * time.Minute) }
	if agents[1].Poll(ctx) == nil || labs[1].state != "running" {
		t.Fatal("expired")
	}
}
func TestFleetMove(t *testing.T) {
	s, _ := securityFixture(t, 3)
	owner := member(t, s, "owner")
	ca := newCA(t)
	a, b := owner.pair(ca.issue(t, false)), owner.pair(ca.issue(t, false))
	now := time.Now()
	s.now = func() time.Time { return now }
	online := func() {
		_, e := s.db.Exec("UPDATE fleet SET seen=?,pairing=NULL,state='stopped'", now.UnixMilli())
		must(t, e)
	}
	online()
	world := uuid.NewString()
	store := func(dir string) *storage.Store {
		binding := storage.Binding{Owner: world, Volume: "panel-" + uuid.NewString(), PanelRoot: dir}
		st, e := storage.Open(binding, func() (storage.Evidence, error) {
			return storage.Evidence{Owner: world, Volume: binding.Volume, Whole: true, Writable: true, Stopped: true}, nil
		})
		must(t, e)
		return st
	}
	src, dst := t.TempDir(), t.TempDir()
	x, y := store(src), store(dst)
	must(t, os.WriteFile(src+"/world.dat", []byte(strings.Repeat("data", 1024)), 0600))
	must(t, os.WriteFile(src+"/z.dat", []byte("last"), 0600))
	ctx := t.Context()
	id, e := s.PlanFleetMove(ctx, a.Host, b.Host, x, y)
	must(t, e)
	lost, cancel := context.WithCancel(ctx)
	cancel()
	if s.SwitchFleetMove(lost, id, x, y, false) == nil {
		t.Fatal("cancel")
	}
	s.now = func() time.Time {
		if _, err := os.Stat(dst + "/world.dat"); err == nil {
			return now.Add(time.Minute)
		}
		return now
	}
	if s.SwitchFleetMove(ctx, id, x, y, false) == nil {
		t.Fatal("offline")
	}
	if _, err := os.Stat(dst + "/world.dat"); err != nil {
		t.Fatal("missing partial copy")
	}
	if _, err := os.Stat(dst + "/z.dat"); !os.IsNotExist(err) {
		t.Fatal("copied after lost heartbeat")
	}
	s.now = func() time.Time { return now }
	online()
	owner.command(a, "start", 403)
	owner.command(b, "start", 403)
	must(t, s.SwitchFleetMove(ctx, id, x, y, false))
	owner.command(a, "start", 403)
	must(t, s.SwitchFleetMove(ctx, id, x, y, true))
	owner.command(b, "start", 403)
	must(t, os.WriteFile(dst+"/world.dat", []byte("changed"), 0600))
	if s.SwitchFleetMove(ctx, id, x, y, false) == nil {
		t.Fatal("diverged world")
	}
	owner.command(a, "start", 200)
}
