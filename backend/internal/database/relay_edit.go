package database

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"slices"
	"strconv"

	"github.com/google/uuid"
)

// EditRelay records display addresses only. It never contacts a provider,
// changes bindings or accepts a credential.
func (s *Security) EditRelay(w http.ResponseWriter, r *http.Request) {
	var input struct {
		Server, Protocol, Address, Operation string
		Port                                 int
	}
	request := uuid.NewString()
	w.Header().Set("X-Request-ID", request)
	fail := func() {
		w.WriteHeader(403)
		json.NewEncoder(w).Encode(map[string]string{"code": "forbidden", "requestId": request})
	}
	cookie, err := r.Cookie("__Host-session")
	if !fleetInput(w, r, &input) || err != nil || cookie.Value == "" || r.URL.Path != "/api/v2/relay-address" || "https://"+r.Host != s.origin || r.Header.Get("Origin") != s.origin ||
		(input.Protocol != "tcp" && input.Protocol != "udp") || input.Port < 1 || input.Port > 65535 || uuid.Validate(input.Server) != nil || len(input.Server) != 36 ||
		(input.Operation != "add" && input.Operation != "remove") {
		fail()
		return
	}
	address := publicEndpoint(input.Address)
	if address == "" {
		fail()
		return
	}
	s.output.Lock()
	defer s.output.Unlock()
	tx, err := s.db.BeginTx(r.Context(), nil)
	if err != nil {
		fail()
		return
	}
	defer tx.Rollback()
	now := s.now().UnixMilli()
	var actor, csrf string
	if tx.QueryRow(`SELECT a.id,s.csrf FROM accounts a JOIN sessions s ON a.id=s.account_id WHERE a.role='owner' AND s.id=? AND revoked=0 AND expires>?`, sum(cookie.Value), now).Scan(&actor, &csrf) != nil || !same(csrf, sum(r.Header.Get("X-CSRF-Token"))) {
		fail()
		return
	}
	card := serverCard{ID: input.Server}
	var base sql.NullInt64
	var raw string
	var ports []cardBinding
	if tx.QueryRow(`SELECT s.kind,json_extract(s.record,'$.port'),(SELECT json_group_array(json_object('Address',address,'Protocol',protocol,'Role',role,'Port',port)) FROM ports WHERE host_id='local' AND server_id=s.id)
 FROM servers s WHERE id=? AND host_id='local' AND kind NOT IN ('database','software') AND json_extract(record,'$.exposure')='playit'`, input.Server).Scan(&card.Game, &base, &raw) != nil || json.Unmarshal([]byte(raw), &ports) != nil {
		fail()
		return
	}
	card.endpoints(base, "playit", ports, nil)
	if !slices.ContainsFunc(card.Connections, func(item cardEndpoint) bool { return item.Protocol == input.Protocol && item.LocalPort == input.Port }) {
		fail()
		return
	}
	data := map[string]json.RawMessage{}
	err = tx.QueryRow(`SELECT v FROM settings WHERE k='relayAddresses'`).Scan(&raw)
	if err != sql.ErrNoRows && (err != nil || len(raw) > 1048576 || json.Unmarshal([]byte(raw), &data) != nil || data == nil) {
		fail()
		return
	}
	key := input.Server + ":" + strconv.Itoa(input.Port) + "/" + input.Protocol
	var list []string
	if value, ok := data[key]; ok {
		var single string
		if json.Unmarshal(value, &single) == nil {
			list = []string{single}
		} else if json.Unmarshal(value, &list) != nil {
			fail()
			return
		}
	}
	match := func(a string) bool { return publicEndpoint(a) == address }
	if input.Operation == "add" {
		if !slices.ContainsFunc(list, match) {
			if len(list) >= 8 {
				fail()
				return
			}
			list = append(list, address)
		}
	} else {
		list = slices.DeleteFunc(list, match)
	}
	switch len(list) {
	case 0:
		delete(data, key)
	case 1:
		data[key], _ = json.Marshal(list[0])
	default:
		data[key], _ = json.Marshal(list)
	}
	encoded, err := json.Marshal(data)
	if err != nil || len(encoded) > 1048576 {
		fail()
		return
	}
	_, err = tx.Exec(`INSERT INTO settings(k,v) VALUES('relayAddresses',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v`, string(encoded))
	if err != nil || audit(tx, now, actor, "relay-address-"+input.Operation, input.Server) != nil || tx.Commit() != nil {
		fail()
		return
	}
	json.NewEncoder(w).Encode(map[string]any{"ok": true, "requestId": request})
}
