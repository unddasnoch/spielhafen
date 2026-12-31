package network

import "context"

// RouterTable must lock both the internal and external tuple on the router.
// The snapshot includes every rule matching either tuple, including manual
// rules. A host mutex alone cannot implement this contract.
type RouterTable interface {
	Exclusive(context.Context, Lease, func([]Record) error) error
}

type CheckedTable struct {
	Table   RouterTable
	Current func(context.Context, Scope) Environment
}

func (a CheckedTable) examine(ctx context.Context, l Lease, op string, fn func(Record) error) error {
	if a.Table == nil || a.Current == nil || l.ID == "" || l.Nonce == [12]byte{} || !l.Scope.Matches(a.Current(ctx, l.Scope)) {
		return Invalid
	}
	called := false
	err := a.Table.Exclusive(ctx, l, func(rows []Record) error {
		if called || ctx.Err() != nil || len(rows) > 1 {
			return Invalid
		}
		called = true
		env := a.Current(ctx, l.Scope)
		if !l.Scope.Matches(env) {
			return Invalid
		}
		var row Record
		if len(rows) == 1 {
			row = rows[0]
			if !row.Present || row.Protocol != l.Port.Protocol || row.External != l.Port.External && (row.Address != l.Scope.Client || row.Internal != l.Port.Host) {
				return Invalid
			}
		}
		switch op {
		case "read":
		case "create", "renew":
			if l.Scope.Check(env, l.Consent, true) != "" || env.Process != l.Process || !containsPort(l.Scope.Ports, l.Port) {
				return Invalid
			}
			if op == "create" && (row.Present || l.State != "intent") {
				return Invalid
			}
			if op == "renew" && (!l.Owns(row) || row.Seconds <= 0 || l.State != "active") {
				return Invalid
			}
		case "delete":
			if l.State != "revoking" || !l.Owns(row) {
				return Invalid
			}
		default:
			return Invalid
		}
		return fn(row)
	})
	if err == nil && !called {
		return Invalid
	}
	return err
}
func containsPort(ports []Port, p Port) bool {
	for _, x := range ports {
		if x == p {
			return true
		}
	}
	return false
}
func (a CheckedTable) Lookup(ctx context.Context, l Lease) (r Record, err error) {
	err = a.examine(ctx, l, "read", func(row Record) error { r = row; return nil })
	return
}
func (a CheckedTable) Guard(ctx context.Context, l Lease, op string, run func() error) error {
	if run == nil || op == "read" {
		return Invalid
	}
	return a.examine(ctx, l, op, func(Record) error { return run() })
}
