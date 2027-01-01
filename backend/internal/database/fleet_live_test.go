package database

import (
	"context"
	"crypto/ecdsa"
	"crypto/tls"
	"crypto/x509"
	"encoding/json"
	"encoding/pem"
	"github.com/unddasnoch/spielhafen/backend/internal/fleet"
	"net"
	"net/http"
	"os"
	"testing"
	"time"
)

// Two isolated network namespaces run identical local TCP services. The
// controller has no Docker socket. Keys exist only in disposable volumes.
type testService struct{ ln net.Listener }

func (l *testService) State(context.Context) string {
	if l.ln == nil {
		return "stopped"
	}
	return "running"
}
func (l *testService) Change(_ context.Context, action string) error {
	if action == "stop" && l.ln != nil {
		err := l.ln.Close()
		l.ln = nil
		return err
	}
	if action == "start" && l.ln == nil {
		ln, e := net.Listen("tcp4", "127.0.0.1:25565")
		l.ln = ln
		return e
	}
	return fleet.ErrDenied
}

type labConfig struct {
	Host, Server  string
	CA, Cert, Key []byte
}

func TestFleetLive(t *testing.T) {
	mode := os.Getenv("SH_FLEET_LAB")
	if mode == "" {
		t.Skip("requires disposable private network")
	}
	ctx := t.Context()
	if mode == "agent" {
		var conf labConfig
		raw, e := os.ReadFile("/lab/enrollment")
		must(t, e)
		must(t, json.Unmarshal(raw, &conf))
		key, e := x509.ParseECPrivateKey(conf.Key)
		must(t, e)
		ca, e := x509.ParseCertificate(conf.CA)
		must(t, e)
		roots := x509.NewCertPool()
		roots.AddCert(ca)
		service := &testService{}
		agent, e := fleet.New(conf.Host, conf.Server, "/lab", "https://controller:9443", tls.Certificate{Certificate: [][]byte{conf.Cert}, PrivateKey: key}, roots, service)
		must(t, e)
		for range 500 {
			err := agent.Poll(ctx)
			if err != nil && service.ln != nil {
				conn, e := net.DialTimeout("tcp4", "127.0.0.1:25565", time.Second)
				must(t, e)
				conn.Close()
				t.Log("denied; local listener operational")
				return
			}
			time.Sleep(150 * time.Millisecond)
		}
		t.Fatal("no revocation")
	}
	if mode != "controller" {
		t.Fatal("mode")
	}
	s, _ := securityFixture(t, 3)
	s.origin = "https://controller:9443"
	ca := newCA(t)
	owner := member(t, s, "owner")
	srv := http.Server{Handler: s.Poll(ca.pool), TLSConfig: &tls.Config{MinVersion: tls.VersionTLS13, ClientAuth: tls.RequestClientCert, Certificates: []tls.Certificate{ca.issue(t, true)}}}
	ln, e := net.Listen("tcp", ":9443")
	must(t, e)
	go srv.ServeTLS(ln, "", "")
	defer srv.Close()
	var hosts []enrollment
	for _, dir := range []string{"/a", "/b"} {
		must(t, os.Chmod(dir, 0700))
		cert := ca.issue(t, false)
		v := owner.pair(cert)
		hosts = append(hosts, v)
		key, e := x509.MarshalECPrivateKey(cert.PrivateKey.(*ecdsa.PrivateKey))
		must(t, e)
		raw, e := json.Marshal(labConfig{v.Host, v.Server, ca.cert.Raw, cert.Certificate[0], key})
		must(t, e)
		must(t, os.WriteFile(dir+"/pair.txt", []byte(v.Code), 0600))
		must(t, os.WriteFile(dir+"/enrollment", raw, 0600))
		if os.Getenv("SH_REAL_TARGETS") == "1" {
			for name, block := range map[string]*pem.Block{"ca.pem": {Type: "CERTIFICATE", Bytes: ca.cert.Raw}, "cert.pem": {Type: "CERTIFICATE", Bytes: cert.Certificate[0]}, "key.pem": {Type: "EC PRIVATE KEY", Bytes: key}} {
				must(t, os.WriteFile(dir+"/"+name, pem.EncodeToMemory(block), 0600))
			}
			must(t, os.WriteFile(dir+"/ids", []byte(v.Host+" "+v.Server), 0600))
			for _, name := range []string{"", "/pair.txt", "/ca.pem", "/cert.pem", "/key.pem", "/ids"} {
				must(t, os.Chown(dir+name, 1000, 1000))
			}
		}
	}
	t.Log("ready for agents")
	wait := func(first, second string) {
		t.Helper()
		for range 300 {
			var a, b string
			must(t, s.db.QueryRow("SELECT state FROM fleet WHERE host=?", hosts[0].Host).Scan(&a))
			must(t, s.db.QueryRow("SELECT state FROM fleet WHERE host=?", hosts[1].Host).Scan(&b))
			if a == first && b == second {
				return
			}
			time.Sleep(150 * time.Millisecond)
		}
		t.Fatal("host state mismatch")
	}
	wait("stopped", "stopped")
	owner.command(hosts[0], "start", 200)
	wait("running", "stopped")
	owner.command(hosts[1], "start", 200)
	wait("running", "running")
	owner.command(hosts[0], "stop", 200)
	wait("stopped", "running")
	owner.command(hosts[0], "start", 200)
	wait("running", "running")
	for _, h := range hosts {
		owner.command(h, "revoke", 200)
	}
	time.Sleep(time.Second)
	t.Log("two hosts, same port and name, isolated actions and revocation")
}
