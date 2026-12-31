package network

import (
	"bytes"
	"context"
	"crypto/tls"
	"crypto/x509"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/netip"
	"strings"
	"time"
)

// Operator-managed control endpoint, never a URL supplied by a game client.
// The provider bridge owns the data plane. No system proxy or redirects.
type TLSAgent struct {
	Address netip.AddrPort
	Roots   *x509.CertPool
}

func (a TLSAgent) Open(ctx context.Context, r Route, token []byte) error {
	return a.send(ctx, r, token, "open")
}
func (a TLSAgent) Revoke(ctx context.Context, r Route, token []byte) error {
	return a.send(ctx, r, token, "revoke")
}
func (a TLSAgent) send(ctx context.Context, r Route, token []byte, op string) error {
	if a.Roots == nil || !a.Address.IsValid() || a.Address.Port() == 0 || a.Address.Addr().Zone() != "" || (!a.Address.Addr().IsGlobalUnicast() && !a.Address.Addr().IsLoopback()) {
		return ErrCertificate
	}
	if len(token) == 0 || len(token) > 4096 || strings.ContainsAny(string(token), " \r\n\t") {
		return ErrToken
	}
	ctx, cancel := context.WithTimeout(ctx, 4*time.Second)
	defer cancel()
	raw, err := json.Marshal(r)
	if err != nil {
		return Invalid
	}
	tr := &http.Transport{TLSClientConfig: &tls.Config{RootCAs: a.Roots, MinVersion: tls.VersionTLS13}, DisableKeepAlives: true, DisableCompression: true, MaxResponseHeaderBytes: 8192}
	req, err := http.NewRequestWithContext(ctx, "POST", "https://"+a.Address.String()+"/v1/routes/"+op, bytes.NewReader(raw))
	if err != nil {
		return Invalid
	}
	req.Header.Set("Authorization", "Bearer "+string(token))
	req.Header.Set("Content-Type", "application/json")
	res, err := tr.RoundTrip(req)
	if err != nil {
		var cert *tls.CertificateVerificationError
		if errors.As(err, &cert) {
			return ErrCertificate
		}
		return ErrDisconnected
	}
	defer res.Body.Close()
	switch res.StatusCode {
	case 401, 403:
		return ErrToken
	case 422:
		return ErrTransport
	case 200:
	default:
		return ErrDisconnected
	}
	b, err := io.ReadAll(io.LimitReader(res.Body, 4097))
	var ack struct {
		Route  Route
		Active *bool
	}
	if err != nil || len(b) > 4096 || json.Unmarshal(b, &ack) != nil || ack.Route != r || ack.Active == nil || *ack.Active != (op == "open") {
		return ErrDisconnected
	}
	return nil
}
