package database

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"github.com/unddasnoch/spielhafen/backend/internal/network"
	"io"
	"net/http"
	"time"
)

func diagnose(r reading) (string, bool) {
	if r.State == "unknown" || r.ObservedAt == 0 {
		return "unknown", r.Locked
	}
	switch r.Fault {
	case "oom", "heap", "world", "config", "network", "disk", "port", "exit":
		return r.Fault, r.Locked
	}
	if r.Locked {
		return "loop", true
	}
	if r.State == "failed" {
		return "exit", false
	}
	return "", false
}

// A preview never reserves ports. A host socket test is separate from the
// Docker inventory because the panel uses its own network namespace.
func (s *Security) PortPreview(probe Availability) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Content-Type", "application/json")
		fail := func() { w.WriteHeader(403); io.WriteString(w, `{"code":"forbidden"}`) }
		var b struct{ Server string }
		c, e := r.Cookie("__Host-session")
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
		dec.DisallowUnknownFields()
		if e != nil || c.Value == "" || r.Method != "POST" || r.TLS == nil || "https://"+r.Host != s.origin || r.Header.Get("Origin") != s.origin || r.URL.RawQuery != "" || r.Header.Get("Content-Type") != "application/json" || dec.Decode(&b) != nil || dec.Decode(new(any)) != io.EOF {
			fail()
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 4*time.Second)
		defer cancel()
		authorize := func() (Bindings, bool) {
			tx, e := s.db.BeginTx(ctx, &sql.TxOptions{ReadOnly: true})
			if e != nil {
				return Bindings{}, false
			}
			defer tx.Rollback()
			var id, role, record, csrf, kind string
			var base int
			if tx.QueryRow(`SELECT a.id,a.role,a.record,s.csrf FROM accounts a JOIN sessions s ON a.id=s.account_id WHERE s.id=? AND revoked=0 AND expires>?`, sum(c.Value), s.now().UnixMilli()).Scan(&id, &role, &record, &csrf) != nil || !same(csrf, sum(r.Header.Get("X-CSRF-Token"))) {
				return Bindings{}, false
			}
			p, e := resolvePolicy(tx, id, role, record)
			if e != nil || !p.permits("local", b.Server, "network") || !p.permits("local", b.Server, "logs") || tx.QueryRow(`SELECT kind,json_extract(record,'$.port') FROM servers WHERE host_id='local' AND id=?`, b.Server).Scan(&kind, &base) != nil || base < 1024 || base > 65535 {
				return Bindings{}, false
			}
			rules, e := network.Rules(kind, true)
			return Bindings{Host: "local", Server: b.Server, Endpoint: network.Standard(), Base: base, Rules: rules}, e == nil
		}
		if _, ok := authorize(); !ok {
			fail()
			return
		}
		used, err := probe.Published(ctx, "local")
		if err != nil {
			w.WriteHeader(503)
			io.WriteString(w, `{"code":"unavailable"}`)
			return
		}
		s.output.RLock()
		defer s.output.RUnlock()
		binding, ok := authorize()
		if !ok {
			fail()
			return
		}
		used = append(used, network.Port{Address: binding.Endpoint.Address, Host: binding.Base, Rule: network.Rule{Protocol: "tcp"}}, network.Port{Address: binding.Endpoint.Address, Host: binding.Base, Rule: network.Rule{Protocol: "udp"}})
		suggestion, err := reserve(ctx, s.db, binding, previewInventory{used}, true)
		if err != ErrConflict || !suggestion.Suggested {
			w.WriteHeader(409)
			io.WriteString(w, `{"code":"unavailable"}`)
			return
		}
		ports := []string{}
		for _, v := range suggestion.Ports {
			ports = append(ports, fmt.Sprintf("%d/%s", v.Host, v.Protocol))
		}
		json.NewEncoder(w).Encode(map[string]any{"ports": ports})
	}
}

type previewInventory struct{ used []network.Port }

func (p previewInventory) Published(context.Context, string) ([]network.Port, error) {
	return p.used, nil
}
func (previewInventory) HostFree(context.Context, string, network.Port) bool { return false }
