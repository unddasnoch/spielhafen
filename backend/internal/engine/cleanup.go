package engine

import (
	"context"
	"github.com/moby/moby/client"
	"slices"
)

type ImageUsage struct {
	ID, Owner                string
	Tags                     []string
	Size, Shared, References int64
}

func (e *Engine) Usage(ctx context.Context) (map[string]ImageUsage, error) {
	u, err := e.cli.DiskUsage(ctx, client.DiskUsageOptions{Images: true, Verbose: true})
	if err != nil {
		return nil, err
	}
	list, err := e.cli.ContainerList(ctx, client.ContainerListOptions{All: true})
	if err != nil {
		return nil, err
	}
	refs := map[string]int64{}
	for _, c := range list.Items {
		refs[c.ImageID]++
	}
	out := map[string]ImageUsage{}
	for _, i := range u.Images.Items {
		out[i.ID] = ImageUsage{i.ID, i.Labels[label], slices.Clone(i.RepoTags), i.Size, i.SharedSize, max(i.Containers, refs[i.ID])}
	}
	return out, nil
}
func (e *Engine) RemoveOwned(ctx context.Context, id, owner, tag string) error {
	e.changes.Lock()
	defer e.changes.Unlock()
	if owner == "" || tag == "" || len(id) != 71 || id[:7] != "sha256:" || !idPattern.MatchString(id[7:]) {
		return conflict
	}
	u, err := e.Usage(ctx)
	if err != nil {
		return err
	}
	i, ok := u[id]
	if !ok || i.Owner != owner || i.References != 0 || !slices.Equal(i.Tags, []string{tag}) {
		return conflict
	}
	current, err := e.cli.ImageInspect(ctx, id)
	if err != nil || current.ID != id || current.Config == nil || current.Config.Labels[label] != owner || !slices.Equal(current.RepoTags, []string{tag}) {
		return conflict
	}
	_, err = e.cli.ImageRemove(ctx, id, client.ImageRemoveOptions{Force: false, PruneChildren: false})
	return err
}
