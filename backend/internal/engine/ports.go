package engine

import (
	"context"
	"github.com/moby/moby/client"
	"github.com/unddasnoch/spielhafen/backend/internal/network"
	"net/netip"
	"strconv"
	"strings"
	"time"
)

// HostProbe must run in the actual host namespace; no fallback to panel sockets.
type PortInventory struct {
	Engine    *Engine
	HostProbe func(context.Context, string, network.Port) bool
}

func (p PortInventory) HostFree(ctx context.Context, host string, v network.Port) bool {
	return p.HostProbe != nil && p.HostProbe(ctx, host, v)
}
func (p PortInventory) Published(ctx context.Context, host string) ([]network.Port, error) {
	if host != "local" || p.Engine == nil {
		return nil, unavailable
	}
	ctx, cancel := context.WithTimeout(ctx, 4*time.Second)
	defer cancel()
	c := p.Engine.cli
	list, e := c.ContainerList(ctx, client.ContainerListOptions{All: true})
	if e != nil {
		return nil, e
	}
	var out []network.Port
	for _, item := range list.Items {
		r, e := c.ContainerInspect(ctx, item.ID, client.ContainerInspectOptions{})
		if e != nil || r.Container.HostConfig == nil {
			return nil, unavailable
		}
		for port, bindings := range r.Container.HostConfig.PortBindings {
			proto := strings.Split(port.String(), "/")
			if len(proto) != 2 {
				return nil, conflict
			}
			if proto[1] == "sctp" {
				continue
			}
			for _, b := range bindings {
				if b.HostPort == "" || b.HostPort == "0" {
					continue
				}
				from, to, span := strings.Cut(b.HostPort, "-")
				if !span {
					to = from
				}
				start, x := strconv.Atoi(from)
				end, y := strconv.Atoi(to)
				if x != nil || y != nil || start < 1 || start > end || end > 65535 || end-start > 4096 {
					return nil, conflict
				}
				addr := b.HostIP.Unmap()
				if !addr.IsValid() {
					addr = netip.IPv6Unspecified()
				}
				for n := start; n <= end; n++ {
					out = append(out, network.Port{Address: addr, Host: n, Dual: addr.Is6() && addr.IsUnspecified(), Rule: network.Rule{Protocol: proto[1]}})
				}
			}
		}
		for _, pub := range item.Ports {
			if pub.PublicPort == 0 {
				continue
			}
			addr := pub.IP
			if !addr.IsValid() {
				addr = netip.IPv6Unspecified()
			}
			out = append(out, network.Port{Address: addr, Host: int(pub.PublicPort), Dual: addr.Is6() && addr.IsUnspecified(), Rule: network.Rule{Protocol: string(pub.Type)}})
		}
	}
	return out, nil
}
