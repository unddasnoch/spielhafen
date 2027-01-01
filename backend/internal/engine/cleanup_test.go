package engine

import (
	"github.com/google/uuid"
	"os"
	"testing"
)

func TestCleanupLive(t *testing.T) {
	owner := os.Getenv("SH_G17_OWNER")
	if owner == "" {
		t.Skip("requires disposable image")
	}
	if uuid.Validate(owner) != nil {
		t.Fatal("owner")
	}
	e, err := New()
	check(t, err)
	defer e.Close()
	ctx := t.Context()
	id := os.Getenv("SH_G17_ID")
	tag := "spielhafen-g17:" + owner
	usage, err := e.Usage(ctx)
	check(t, err)
	i, ok := usage[id]
	if !ok || i.Owner != owner {
		t.Fatal("missing ownership", ok)
	}
	t.Log("references", i.References, "size", i.Size, "shared", i.Shared)
	if e.RemoveOwned(ctx, id, uuid.NewString(), tag) == nil {
		t.Fatal("foreign removal")
	}
	err = e.RemoveOwned(ctx, id, owner, tag)
	if os.Getenv("SH_G17_REMOVE") == "yes" {
		check(t, err)
		usage, err = e.Usage(ctx)
		check(t, err)
		if _, ok = usage[id]; ok {
			t.Fatal("image retained")
		}
	} else if err == nil || i.References < 1 {
		t.Fatal("reference lost")
	}
}
