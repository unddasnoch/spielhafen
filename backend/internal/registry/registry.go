// Package registry validates explicit edits without applying game defaults.
package registry

import (
	_ "embed"
	"encoding/json"
	"errors"
	"math"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"unicode/utf16"
	"unicode/utf8"
)

//go:embed catalog.json
var catalog []byte

type Field struct {
	ID, Type, Path, Format, Role string
	Key, Values                  []string
	Min, Max                     *float64
	MaxLength                    int
	Secret, Required, Generate   bool
}
type Game struct {
	ID, Name     string
	Options      []Field
	Requirements []struct {
		Type, ID string
		Required bool
	}
	Install  struct{ Source string }
	Variants []json.RawMessage
	Ports    []struct {
		Protocol string
		Offset   int
		Required bool
	}
}
type Index struct {
	Version int
	Games   []Game
}

var Invalid = errors.New("invalid configuration field")

func Load() (Index, error) {
	var idx Index
	if json.Unmarshal(catalog, &idx) != nil || idx.Version != 1 {
		return Index{}, Invalid
	}
	return idx, nil
}

var numeric = regexp.MustCompile(`^-?[0-9]+(?:\.[0-9]+)?$`)
var folder = regexp.MustCompile(`(?i)^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\.|$)`)
var invite = regexp.MustCompile(`^[a-zA-Z0-9]{6,32}$`)
var join = regexp.MustCompile(`^[a-zA-Z0-9_.@!-]{1,32}$`)

func (f Field) Valid(kind, value string) bool {
	if !utf8.ValidString(value) || len(value) > 4096 {
		return false
	}
	switch f.Type {
	case "boolean":
		return value == "true" || value == "false"
	case "integer", "number":
		if !numeric.MatchString(value) || f.Type == "integer" && strings.Contains(value, ".") {
			return false
		}
		n, err := strconv.ParseFloat(value, 64)
		return err == nil && !math.IsInf(n, 0) && (f.Min == nil || n >= *f.Min) && (f.Max == nil || n <= *f.Max)
	case "choice":
		return slices.Contains(f.Values, value)
	case "text", "password":
		if len(utf16.Encode([]rune(value))) > f.MaxLength || strings.IndexFunc(value, func(r rune) bool { return r < 32 || r == 127 }) >= 0 {
			return false
		}
		if f.ID == "level-name" && (strings.TrimSpace(value) == "" || strings.ContainsAny(value, `\/:*?"<>|`) || strings.HasSuffix(value, ".") || strings.HasSuffix(value, " ") || folder.MatchString(value)) {
			return false
		}
		if !f.Secret {
			return true
		}
		if value == "" {
			return !f.Required
		}
		if strings.TrimSpace(value) == "" || slices.Contains([]string{"change-me", "change-me-admin", "change-me-rcon"}, strings.ToLower(value)) {
			return false
		}
		if f.Role == "invite" {
			return invite.MatchString(value)
		}
		if kind == "openmp" || f.ID == "JoinPassword" {
			return join.MatchString(value)
		}
		return kind != "valheim" || len(utf16.Encode([]rune(value))) >= 5
	}
	return false
}

type Draft struct {
	Version int
	Game    string
	Values  map[string]string
	Missing []string
}

// Restore accepts only recognized non-secret edits. Secret values, including
// those misfiled by old clients, are discarded before returning the draft.
func (g Game) Restore(version int, values map[string]string, enabled []string) (Draft, error) {
	if version < 0 || version > 1 {
		return Draft{}, Invalid
	}
	d := Draft{Version: 1, Game: g.ID, Values: map[string]string{}}
	fields := map[string]Field{}
	for _, f := range g.Options {
		fields[f.ID] = f
	}
	for _, k := range enabled {
		if !fields[k].Secret {
			return Draft{}, Invalid
		}
	}
	for k, v := range values {
		if version == 0 && g.ID == "ark-se" {
			alias := map[string]string{"ServerSettings.ServerName": "SessionSettings.SessionName", "ServerSettings.MaxPlayers": "/Script/Engine.GameSession.MaxPlayers"}[k]
			if alias != "" {
				if _, ok := values[alias]; ok {
					continue
				}
				k = alias
			}
		}
		f, ok := fields[k]
		if !ok {
			return Draft{}, Invalid
		}
		if f.Secret {
			if v != "" {
				enabled = append(enabled, k)
			}
			continue
		}
		if !f.Valid(g.ID, v) {
			return Draft{}, Invalid
		}
		d.Values[k] = v
	}
	for _, f := range g.Options {
		if f.Secret && (f.Required || slices.Contains(enabled, f.ID)) {
			d.Missing = append(d.Missing, f.ID)
		}
	}
	for _, r := range g.Requirements {
		if r.Type == "secret" {
			d.Missing = append(d.Missing, "requirement:"+r.ID)
		}
	}
	return d, nil
}
