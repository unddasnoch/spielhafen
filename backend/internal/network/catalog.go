package network

import (
	_ "embed"
	"encoding/json"
)

//go:embed catalog.json
var catalog []byte

func Rules(kind string, voice bool) ([]Rule, error) {
	var all map[string][]Rule
	if json.Unmarshal(catalog, &all) != nil || len(all[kind]) == 0 {
		return nil, Invalid
	}
	rules := all[kind]
	for i := range rules {
		if rules[i].Role == "voice" {
			rules[i].Enabled = voice
		}
	}
	return rules, nil
}
