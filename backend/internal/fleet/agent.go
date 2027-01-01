// Package fleet exposes only an outbound, certificate-authenticated poll.
package fleet

import (
	"bytes"
	"context"
	"crypto/tls"
	"crypto/x509"
	"encoding/json"
	"errors"
	"github.com/google/uuid"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"time"
)

var ErrDenied = errors.New("fleet unavailable")

type Report struct{ Host, Server, Code, State, Ack, Result string }
type Command struct {
	ReceiptOnly              bool
	ID, Host, Server, Action string
	Until                    int64
}
type Local interface {
	State(context.Context) string
	Change(context.Context, string) error
}
type Agent struct {
	Host, Server, Dir, Origin string
	Local                     Local
	client                    *http.Client
}

func New(host, server, dir, origin string, cert tls.Certificate, roots *x509.CertPool, local Local) (*Agent, error) {
	u, e := url.Parse(origin)
	info, err := os.Lstat(dir)
	if e != nil || u.Scheme != "https" || u.Hostname() == "" || origin != "https://"+u.Host || err != nil || !info.IsDir() || !filepath.IsAbs(dir) || info.Mode().Perm()&0077 != 0 || uuid.Validate(host) != nil || uuid.Validate(server) != nil || roots == nil || len(cert.Certificate) == 0 || local == nil {
		return nil, ErrDenied
	}
	tr := &http.Transport{DisableKeepAlives: true, TLSClientConfig: &tls.Config{MinVersion: tls.VersionTLS13, RootCAs: roots, Certificates: []tls.Certificate{cert}}}
	return &Agent{host, server, dir, origin, local, &http.Client{Transport: tr, Timeout: 5 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return ErrDenied }}}, nil
}
func (a *Agent) request(ctx context.Context, b Report) (Command, error) {
	b.Host = a.Host
	b.Server = a.Server
	data, _ := json.Marshal(b)
	req, e := http.NewRequestWithContext(ctx, "POST", a.Origin+"/api/v2/fleet/poll", bytes.NewReader(data))
	if e != nil {
		return Command{}, ErrDenied
	}
	req.Header.Set("Content-Type", "application/json")
	res, e := a.client.Do(req)
	if e != nil {
		return Command{}, ErrDenied
	}
	defer res.Body.Close()
	var cmd Command
	if res.StatusCode != 200 || json.NewDecoder(io.LimitReader(res.Body, 4096)).Decode(&cmd) != nil || cmd.Host != a.Host || cmd.Server != a.Server {
		return Command{}, ErrDenied
	}
	return cmd, nil
}
func (a *Agent) Poll(ctx context.Context) error {
	state := a.Local.State(ctx)
	cmd, e := a.request(ctx, Report{State: state})
	if e != nil {
		path := filepath.Join(a.Dir, "pair.txt")
		st, err := os.Lstat(path)
		if err != nil || !st.Mode().IsRegular() || st.Mode().Perm()&0077 != 0 || st.Size() != 64 {
			return ErrDenied
		}
		code, err := os.ReadFile(path)
		if err != nil {
			return ErrDenied
		}
		cmd, e = a.request(ctx, Report{Code: string(code), State: state})
		if e != nil {
			return e
		}
	}
	os.Remove(filepath.Join(a.Dir, "pair.txt"))
	if cmd.ID == "" {
		return nil
	}
	if uuid.Validate(cmd.ID) != nil || len(cmd.ID) != 36 || cmd.Action != "start" && cmd.Action != "stop" || time.Now().UnixMilli() >= cmd.Until {
		return ErrDenied
	}
	result, e := a.apply(ctx, cmd)
	if e != nil {
		return e
	}
	_, e = a.request(ctx, Report{State: a.Local.State(ctx), Ack: cmd.ID, Result: result})
	return e
}

// Durably mark a command before touching Docker. An interrupted effect is
// ambiguous and must be inspected; replay never calls Change a second time.
func (a *Agent) apply(ctx context.Context, c Command) (string, error) {
	path := filepath.Join(a.Dir, c.ID)
	if c.ReceiptOnly {
		b, e := os.ReadFile(path)
		if e == nil && (string(b) == "done" || string(b) == "failed") {
			return string(b), nil
		}
		return "uncertain", nil
	}
	f, e := os.OpenFile(path, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if errors.Is(e, os.ErrExist) {
		b, err := os.ReadFile(path)
		if err != nil {
			return "", err
		}
		if string(b) == "done" || string(b) == "failed" {
			return string(b), nil
		}
		return "uncertain", nil
	}
	if e != nil {
		return "", e
	}
	defer f.Close()
	d, e := os.Open(a.Dir)
	if e != nil {
		return "", e
	}
	defer d.Close()
	if f.Sync() != nil || d.Sync() != nil || ctx.Err() != nil || time.Now().UnixMilli() >= c.Until {
		return "", ErrDenied
	}
	result := "failed"
	if a.Local.Change(ctx, c.Action) == nil {
		result = "done"
	}
	if _, e = f.WriteString(result); e != nil || f.Sync() != nil {
		return "", ErrDenied
	}
	return result, nil
}
func (a *Agent) Run(ctx context.Context) {
	for ctx.Err() == nil {
		delay := 3 * time.Second
		if a.Poll(ctx) != nil {
			delay = 10 * time.Second
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(delay):
		}
	}
}
