package storage

import (
	"bytes"
	"context"
	"errors"
	"filippo.io/age"
	"github.com/google/uuid"
	"os"
	"path/filepath"
	"testing"
)

func setupArchive(t *testing.T) (*Store, Repository) {
	owner := uuid.NewString()
	src, _ := fixture(t, owner, "servers")
	dst, _ := fixture(t, owner, "backups")
	key, e := age.GenerateX25519Identity()
	must(t, e)
	return src, Repository{dst, key, 64 << 20}
}
func TestArchiveVariants(t *testing.T) {
	// File layout fixtures only. Do not fetch games, accept licenses or run clients.
	for _, tc := range []struct{ id, build, world string }{
		{"bedrock.preview", "1.27.0.22", "worlds/world/level.dat"},
		{"bedrock.release", "1.26.71.1", "worlds/world/level.dat"},
		{"core-keeper.standard", "27381648", "data/worlds/0.world.gzip"},
		{"factorio.experimental", "2.1.28", "saves/world.zip"},
		{"factorio.stable", "2.1.28", "saves/world.zip"},
		{"minecraft.fabric", "26.4.1 / loader 0.20.1", "world/level.dat"},
		{"minecraft.paper", "26.3 #278 STABLE", "world/level.dat"},
		{"minecraft.vanilla", "26.4.1", "world/level.dat"},
		{"openmp.standard", "1.6.7.3218", "scriptfiles/save.txt"},
		{"terraria.tmodloader", "2026.10.3.1", "Worlds/Hafen14.twld"},
		{"terraria.tshock", "6.2.1 / Terraria 1.4.5.8", "Worlds/Hafen14.wld"},
		{"terraria.vanilla", "1.4.6.2", "Worlds/Hafen14.wld"},
		{"valheim.standard", "27032955", "save-data/worlds_local/Hafen14.db"},
	} {
		t.Run(tc.id, func(t *testing.T) {
			src, p := setupArchive(t)
			files := map[string]string{tc.world: "world-ID-147258369", "config/server.cfg": "test-private-config", "mods/test.bin": "fixture-mod", "version.txt": tc.build}
			for name, v := range files {
				file := filepath.Join(src.dir, name)
				must(t, os.MkdirAll(filepath.Dir(file), 0700))
				must(t, os.WriteFile(file, []byte(v), 0600))
			}
			a, e := p.Create(t.Context(), src, uuid.NewString(), "game", tc.id, tc.build)
			must(t, e)
			raw, e := os.ReadFile(filepath.Join(p.Target.dir, a.name()))
			must(t, e)
			if bytes.Contains(raw, []byte("test-private-config")) || bytes.Contains(raw, []byte("server.cfg")) {
				t.Fatal("plaintext")
			}
			must(t, os.WriteFile(filepath.Join(src.dir, tc.world), []byte("later"), 0600))
			dst, _ := fixture(t, uuid.NewString(), "servers")
			must(t, p.Stage(t.Context(), a, dst))
			for name, v := range files {
				got, e := os.ReadFile(filepath.Join(dst.dir, name))
				must(t, e)
				if string(got) != v {
					t.Fatal("wrong content", name)
				}
			}
			if p.Stage(t.Context(), a, dst) == nil {
				t.Fatal("overwrote live tree")
			}
		})
	}
}
func TestArchiveFaults(t *testing.T) {
	src, p := setupArchive(t)
	file := filepath.Join(src.dir, "world")
	must(t, os.WriteFile(file, bytes.Repeat([]byte{123}, 1<<20), 0600))
	create := func() (Archive, error) { return p.Create(t.Context(), src, uuid.NewString(), "game", "test", "1") }
	good, e := create()
	must(t, e)
	other := p
	other.Identity, e = age.GenerateX25519Identity()
	must(t, e)
	if other.Verify(t.Context(), good) == nil {
		t.Fatal("wrong key")
	}
	p.Target.free = func(string) (uint64, error) { return 0, nil }
	if _, e = create(); !errors.Is(e, ErrSpace) {
		t.Fatal(e)
	}
	p.Target.free = space
	quota := p.Quota
	p.Quota = good.Size + 1024
	if _, e = create(); !errors.Is(e, ErrSpace) {
		t.Fatal(e)
	}
	p.Quota = quota
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	if _, e = p.Create(ctx, src, uuid.NewString(), "game", "test", "1"); e == nil {
		t.Fatal("cancel")
	}
	root := p.Target.dir
	must(t, os.Rename(root, root+"-offline"))
	if _, e = create(); e == nil {
		t.Fatal("offline")
	}
	if _, e = os.Stat(root); !errors.Is(e, os.ErrNotExist) {
		t.Fatal("wrote to bare mount")
	}
	must(t, os.Rename(root+"-offline", root))
	second, e := create()
	must(t, e)
	second.At = good.At + 1
	bad, e := create()
	must(t, e)
	bad.At = good.At + 2
	must(t, os.Truncate(filepath.Join(root, bad.name()), 17))
	if _, e = p.Retire(t.Context(), []Archive{good, bad}, 1); e == nil {
		t.Fatal("retained corrupt archive")
	}
	must(t, p.Verify(t.Context(), good))
	stage, _ := fixture(t, uuid.NewString(), "servers")
	if p.Stage(t.Context(), bad, stage) == nil {
		t.Fatal("damaged restore")
	}
	if st, e := os.Stat(file); e != nil || st.Size() != 1<<20 {
		t.Fatal("lost original")
	}
	removed, e := p.Retire(t.Context(), []Archive{good, second}, 1)
	must(t, e)
	if len(removed) != 1 || removed[0].ID != good.ID {
		t.Fatal("retention")
	}
	must(t, p.Verify(t.Context(), second))
	must(t, os.Symlink(file, filepath.Join(src.dir, "link")))
	if _, e = create(); e == nil {
		t.Fatal("followed symlink")
	}
}
