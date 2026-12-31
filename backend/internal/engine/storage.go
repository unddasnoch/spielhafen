package engine

import (
	"context"
	"github.com/moby/moby/api/types/mount"
	"github.com/moby/moby/client"
	"github.com/unddasnoch/spielhafen/backend/internal/storage"
	"time"
)

// StorageVerifier binds independently persisted IDs to live Docker evidence.
// The panel needs the whole legacy volume, or the exact pool root as a bind.
func (e *Engine) StorageVerifier(ctx context.Context, panelID, gameID, ownerLabel, target string, b storage.Binding) storage.Verify {
	return func() (storage.Evidence, error) {
		var v storage.Evidence
		if !idPattern.MatchString(panelID) || !idPattern.MatchString(gameID) || ownerLabel == "" || target == "" {
			return v, conflict
		}
		c, end := context.WithTimeout(ctx, 4*time.Second)
		defer end()
		game, err := e.cli.ContainerInspect(c, gameID, client.ContainerInspectOptions{})
		if err != nil {
			return v, err
		}
		g := game.Container
		if g.ID != gameID || g.Config == nil || g.State == nil || g.HostConfig == nil || g.Config.Labels[ownerLabel] != b.Owner {
			return v, conflict
		}
		v.Owner = b.Owner
		v.Stopped = g.State.Status == "exited" || g.State.Status == "created"
		if !v.Stopped || len(g.Mounts) != 1 || g.Mounts[0].Type != mount.TypeVolume || g.Mounts[0].Name != b.Volume || g.Mounts[0].Destination != target || !g.Mounts[0].RW {
			return v, conflict
		}
		panel, err := e.cli.ContainerInspect(c, panelID, client.ContainerInspectOptions{})
		if err != nil {
			return v, err
		}
		p := panel.Container
		if p.ID != panelID || p.HostConfig == nil {
			return v, conflict
		}
		for _, m := range append(p.HostConfig.Mounts, g.HostConfig.Mounts...) {
			if m.VolumeOptions != nil && m.VolumeOptions.Subpath != "" {
				return v, conflict
			}
		}
		for _, m := range p.Mounts {
			if len(m.Destination) > len(b.PanelRoot) && m.Destination[:len(b.PanelRoot)+1] == b.PanelRoot+"/" {
				return v, conflict
			}
			if m.Destination != b.PanelRoot {
				continue
			}
			v.Writable = m.RW
			v.Whole = b.EngineRoot == "" && m.Type == mount.TypeVolume && m.Name == b.Volume || b.EngineRoot != "" && m.Type == mount.TypeBind && m.Source == b.EngineRoot
		}
		vol, err := e.cli.VolumeInspect(c, b.Volume, client.VolumeInspectOptions{})
		if err != nil {
			return v, err
		}
		x := vol.Volume
		if x.Driver != "local" || x.Name != b.Volume {
			return v, conflict
		}
		v.Volume = x.Name
		if b.EngineRoot != "" {
			if len(x.Options) != 3 || x.Options["type"] != "none" || x.Options["o"] != "bind" {
				return v, conflict
			}
			v.Marker = x.Labels["local.spielhafen.storage"]
			v.Device = x.Options["device"]
		} else if len(x.Options) != 0 {
			return v, conflict
		}
		return v, nil
	}
}
