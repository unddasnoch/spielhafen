package registry

import (
	"bytes"
	"encoding/json"
	"net/http/httptest"
	"os"
	"testing"
)

func TestRegistry(t *testing.T) {
	i, err := Load()
	if err != nil || len(i.Games) != 40 {
		t.Fatal(err)
	}
	count := 0
	for _, g := range i.Games {
		for _, f := range g.Options {
			count++
			if f.Secret {
				d, e := g.Restore(0, map[string]string{f.ID: "private-marker"}, nil)
				raw, _ := json.Marshal(d)
				if e != nil || bytes.Contains(raw, []byte("private-marker")) || len(d.Missing) == 0 || f.Required == f.Valid(g.ID, "") {
					t.Fatal(g.ID, f.ID)
				}
			}
		}
		if g.ID == "ark-se" {
			d, e := g.Restore(0, map[string]string{"ServerSettings.ServerName": "Welt"}, nil)
			if e != nil || d.Values["SessionSettings.SessionName"] != "Welt" {
				t.Fatal(e)
			}
		}
	}
	if count != 911 {
		t.Fatal(count)
	}
	for _, raw := range []string{`{"white-list":"unknown"}`, `{"white-list":"false","white-list":"true"}`, `{"motd":null}`, `{"unknown":"test"}`, `{"max-players":"0"}`} {
		w := httptest.NewRecorder()
		i.Validator(w, httptest.NewRequest("POST", "/v2/config/minecraft/validate", bytes.NewBufferString(raw)))
		if w.Code < 400 || w.Body.Len() != 0 {
			t.Fatal("invalid input")
		}
	}
}
func TestFormVectors(t *testing.T) {
	path := os.Getenv("SH_REGISTRY_VECTORS")
	if path == "" {
		t.Skip("requires form vectors")
	}
	raw, e := os.ReadFile(path)
	if e != nil {
		t.Fatal(e)
	}
	var cases []struct {
		Game    string
		Changes json.RawMessage
	}
	if json.Unmarshal(raw, &cases) != nil || len(cases) < 1822 {
		t.Fatal("vectors")
	}
	idx, e := Load()
	if e != nil {
		t.Fatal(e)
	}
	for n, c := range cases {
		w := httptest.NewRecorder()
		idx.Validator(w, httptest.NewRequest("POST", "/v2/config/"+c.Game+"/validate", bytes.NewReader(c.Changes)))
		if w.Code != 204 || w.Body.Len() != 0 {
			t.Fatal(n, c.Game, w.Code)
		}
	}
	t.Log(len(cases), "accepted")
}
