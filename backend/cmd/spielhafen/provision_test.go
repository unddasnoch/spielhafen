package main

import (
	"strings"
	"testing"
)

func TestPlatformChecks(t *testing.T) {
	table := "1 2 3 4 /data rw\n1 2 3 4 /keys rw\n1 2 3 4 /var/run/docker.sock rw"
	for _, c := range []struct{ arch, addr, table, want string }{
		{"amd64", "https://127.0.0.1:3443", table, ""},
		{"arm64", "https://127.0.0.1:3443", table, "unsupported_cpu_use_linux_amd64"},
		{"amd64", "https://127.0.0.1:3443", strings.Replace(table, "/keys", "/keyset", 1), "missing_mount_/keys"},
		{"amd64", "https://0.0.0.0:3443", table, "use_private_ipv4"},
	} {
		if got := provisionProblem(c.arch, c.addr, c.table); got != c.want {
			t.Fatal(got)
		}
	}
}
