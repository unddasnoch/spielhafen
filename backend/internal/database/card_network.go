package database

import (
	"database/sql"
	"encoding/json"
	"net"
	"net/netip"
	"os"
	"regexp"
	"strconv"
	"strings"

	"github.com/unddasnoch/spielhafen/backend/internal/network"
)

type cardEndpoint struct {
	Scope     string `json:"scope"`
	Address   string `json:"address"`
	Protocol  string `json:"protocol"`
	Role      string `json:"role"`
	LocalPort int    `json:"localPort"`
}
type cardBinding struct {
	Address, Protocol, Role string
	Port                    int
}

var relayLabel = regexp.MustCompile(`^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$`)

func publicEndpoint(raw string) string {
	host, port, err := net.SplitHostPort(raw)
	if err != nil && !strings.Contains(raw, ":") {
		host = raw
	} else if n, e := strconv.Atoi(port); err != nil || e != nil || n < 1 || n > 65535 || strconv.Itoa(n) != port {
		return ""
	}
	if len(host) > 253 {
		return ""
	}
	if ip, err := netip.ParseAddr(host); err == nil {
		if port == "" || ip.Zone() != "" || !ip.Unmap().IsGlobalUnicast() || ip.Unmap().IsPrivate() {
			return ""
		}
	} else {
		labels := strings.Split(host, ".")
		if len(labels) < 2 {
			return ""
		}
		for _, label := range labels {
			if !relayLabel.MatchString(label) {
				return ""
			}
		}
		if _, err := strconv.Atoi(labels[len(labels)-1]); err == nil || strings.EqualFold(labels[len(labels)-1], "localhost") {
			return ""
		}
	}
	if port == "" {
		return strings.ToLower(host)
	}
	return net.JoinHostPort(strings.ToLower(host), port)
}

// Use actual reservations first. Legacy inventory only stores a base port;
// derive required ports from the game profile, never optional services.
func (c *serverCard) endpoints(base sql.NullInt64, exposure string, bindings []cardBinding, relay map[string]json.RawMessage) {
	if exposure == "isolated" {
		return
	}
	lan := os.Getenv("GAME_LAN_IP")
	if ip := net.ParseIP(lan); ip == nil || !ip.IsPrivate() || ip.To4() == nil {
		lan = ""
	}
	if len(bindings) == 0 && base.Valid && base.Int64 > 0 && base.Int64 <= 65535 {
		addr := netip.MustParseAddr("127.0.0.1")
		if exposure == "network" || exposure == "playit" {
			addr = netip.IPv4Unspecified()
		}
		rules, _ := network.Rules(c.Game, false)
		ports, _ := network.Expand(int(base.Int64), addr, rules)
		for _, p := range ports {
			if p.CanForward() {
				bindings = append(bindings, cardBinding{addr.String(), p.Protocol, p.Role, p.Host})
			}
		}
		if len(rules) == 0 {
			bindings = append(bindings, cardBinding{addr.String(), "", "game", int(base.Int64)})
		}
	}
	seen := map[cardEndpoint]bool{}
	addresses := map[string]bool{}
	add := func(b cardBinding, scope, address string) {
		item := cardEndpoint{scope, address, b.Protocol, b.Role, b.Port}
		if seen[item] {
			return
		}
		seen[item] = true
		c.Connections = append(c.Connections, item)
		if address != "" && !addresses[address] {
			c.Addresses = append(c.Addresses, address)
			addresses[address] = true
		}
	}
	for _, b := range bindings {
		if b.Role != "game" && b.Role != "query" && b.Role != "voice" {
			continue
		}
		ip, err := netip.ParseAddr(b.Address)
		if err != nil || ip.Zone() != "" {
			continue
		}
		scope, host := "lan", ip.String()
		switch {
		case ip.IsLoopback():
			scope = "local"
		case ip.Is4() && ip.IsUnspecified():
			host = lan
		case ip.IsUnspecified():
			host = ""
		case !ip.IsPrivate():
			continue
		}
		port := strconv.Itoa(b.Port)
		address := ""
		if host != "" {
			address = net.JoinHostPort(host, port)
		}
		add(b, scope, address)
		if exposure == "playit" && b.Protocol != "" {
			raw := relay[c.ID+":"+port+"/"+b.Protocol]
			var values []string
			var single string
			if json.Unmarshal(raw, &single) == nil {
				values = []string{single}
			} else if json.Unmarshal(raw, &values) != nil {
				continue
			}
			for _, value := range values {
				if remote := publicEndpoint(value); remote != "" {
					add(b, "playit", remote)
				}
			}
		}
	}
}

func relayAddresses(tx *sql.Tx) map[string]json.RawMessage {
	var raw string
	var data map[string]json.RawMessage
	if tx.QueryRow(`SELECT v FROM settings WHERE k='relayAddresses' AND length(v)<=1048576`).Scan(&raw) != nil || json.Unmarshal([]byte(raw), &data) != nil {
		return nil
	}
	return data
}
