package registry

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"unicode/utf8"
)

// Validator is a side-effect-free handler for the authenticated API mount.
// It returns no submitted values and never writes to the filesystem.
func (i Index) Validator(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if r.Method != "POST" {
		w.WriteHeader(405)
		return
	}
	raw, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 65536))
	if err != nil || !utf8.Valid(raw) {
		w.WriteHeader(400)
		return
	}
	values := map[string]string{}
	for _, g := range i.Games {
		if r.URL.Path != "/v2/config/"+g.ID+"/validate" {
			continue
		}
		dec := json.NewDecoder(bytes.NewReader(raw))
		if tok, e := dec.Token(); e != nil || tok != json.Delim('{') {
			w.WriteHeader(400)
			return
		}
		for dec.More() {
			key, e := dec.Token()
			k, ok := key.(string)
			if e != nil || !ok {
				w.WriteHeader(400)
				return
			}
			if _, dup := values[k]; dup {
				w.WriteHeader(400)
				return
			}
			value, e := dec.Token()
			v, ok := value.(string)
			if e != nil || !ok {
				w.WriteHeader(400)
				return
			}
			values[k] = v
		}
		if tok, e := dec.Token(); e != nil || tok != json.Delim('}') || len(values) == 0 {
			w.WriteHeader(400)
			return
		}
		if _, e := dec.Token(); e != io.EOF {
			w.WriteHeader(400)
			return
		}
		valid := 0
		for _, f := range g.Options {
			if v, ok := values[f.ID]; ok {
				if !f.Valid(g.ID, v) {
					w.WriteHeader(422)
					return
				}
				valid++
			}
		}
		if valid != len(values) {
			w.WriteHeader(422)
			return
		}
		w.WriteHeader(204)
		return
	}
	w.WriteHeader(404)
}
