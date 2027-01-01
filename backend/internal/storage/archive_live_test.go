package storage

import (
	"github.com/google/uuid"
	"os"
	"testing"
)

func TestGameArchiveLive(t *testing.T) {
	if os.Getenv("SH_G16") != "fixture" {
		t.Skip("isolated game test only")
	}
	src, p := setupArchive(t)
	open := func(dir, owner string) *Store {
		b := Binding{Owner: owner, Volume: "test-" + uuid.NewString(), PanelRoot: dir}
		s, e := Open(b, func() (Evidence, error) {
			return Evidence{Owner: owner, Volume: b.Volume, Whole: true, Stopped: true, Writable: true}, nil
		})
		must(t, e)
		return s
	}
	src = open("/tmp/input", src.b.Owner)
	dst := open("/tmp/output", uuid.NewString())
	a, e := p.Create(t.Context(), src, uuid.NewString(), "game", os.Getenv("VARIANT"), os.Getenv("BUILD"))
	must(t, e)
	must(t, p.Stage(t.Context(), a, dst))
	t.Log(a.Variant, a.Version, a.Expanded)
}
