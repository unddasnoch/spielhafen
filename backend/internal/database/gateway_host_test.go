package database

import (
	"context"
	n "github.com/unddasnoch/spielhafen/backend/internal/network"
	"testing"
	"time"
)

type tableFixture struct{ rows []n.Record }

func (f *tableFixture) Exclusive(_ context.Context, _ n.Lease, fn func([]n.Record) error) error {
	return fn(f.rows)
}

func TestRouterOwnership(t *testing.T) {
	x := gatewayLab(t, "minecraft")
	must(t, x.open(t))
	l := x.leases(t, 1)[0]
	row := x.router.table["tcp"]
	table := &tableFixture{}
	a := n.CheckedTable{Table: table, Current: func(context.Context, n.Scope) n.Environment { return x.env }}
	check := func(op string, ok bool) {
		t.Helper()
		calls := 0
		err := a.Guard(t.Context(), l, op, func() error { calls++; return nil })
		if (err == nil) != ok || calls != map[bool]int{true: 1, false: 0}[ok] {
			t.Fatal(op, err, calls)
		}
	}
	l.State = "intent"
	check("create", true)
	table.rows = []n.Record{row}
	check("create", false)
	l.State = "active"
	check("renew", true)
	table.rows[0].Nonce[0] ^= 1
	check("renew", false)
	l.State = "revoking"
	check("delete", false)
	table.rows = []n.Record{row, row}
	check("delete", false)
	table.rows = []n.Record{row}
	check("delete", true)
	x.env.Network = "other"
	check("delete", false)
}

func TestHostReconciliation(t *testing.T) {
	for _, stop := range []bool{false, true} {
		x := gatewayLab(t, "minecraft")
		must(t, x.open(t))
		row := x.router.table["tcp"]
		row.Seconds = 9
		x.router.table["tcp"] = row
		ctx, cancel := context.WithTimeout(t.Context(), 5*time.Second)
		events := make(chan struct{}, 1)
		events <- struct{}{}
		calls := 0
		err := x.g.RunHost(ctx, events, func(string) *n.Consent {
			calls++
			if calls == 2 {
				if x.router.writes != 2 {
					t.Error("shortened lease not renewed")
				}
				if stop {
					return nil
				}
				cancel()
			}
			return &x.consent
		}, func(e error) {
			if ctx.Err() == nil {
				t.Error(e)
			}
		})
		cancel()
		must(t, err)
		if calls != 2 || x.router.deletes != 1 {
			t.Fatal(calls, x.router.deletes)
		}
		x.leases(t, 0)
	}
}
