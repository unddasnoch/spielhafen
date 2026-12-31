package engine

import (
	"github.com/unddasnoch/spielhafen/backend/internal/storage"
	"os"
	"testing"
)

func TestMountedVolume(t *testing.T) {
	if os.Getenv("SH_STORAGE_TEST") != "1" {
		t.Skip("requires disposable volume")
	}
	if os.Geteuid() != 1000 {
		t.Fatal("unexpected UID")
	}
	e, err := New()
	check(t, err)
	defer e.Close()
	b := storage.Binding{Owner: os.Getenv("OWNER"), Volume: os.Getenv("VOLUME"), PanelRoot: "/pool"}
	panel, game := os.Getenv("PANEL"), os.Getenv("GAME")
	inspect := func(target string) storage.Verify {
		return e.StorageVerifier(t.Context(), panel, game, label, target, b)
	}
	if _, err = storage.Open(b, inspect("/wrong")); err == nil {
		t.Fatal("wrong mount accepted")
	}
	s, err := storage.Open(b, inspect("/game"))
	check(t, err)
	check(t, s.Ready())
	if _, err = os.Stat("/pool/absent"); !os.IsNotExist(err) {
		t.Fatal("unexpected replacement")
	}
}
