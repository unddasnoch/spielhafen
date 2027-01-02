package main

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"encoding/pem"
	"errors"
	"math/big"
	"net"
	"net/url"
	"os"
	"runtime"
	"strings"
	"time"
)

func mounted(table, path string) bool {
	for _, line := range strings.Split(table, "\n") {
		fields := strings.Fields(line)
		if len(fields) > 5 && fields[4] == path {
			return true
		}
	}
	return false
}
func provisionProblem(arch, origin, table string) string {
	if arch != "amd64" {
		return "unsupported_cpu_use_linux_amd64"
	}
	for _, dir := range []string{"/data", "/keys", "/var/run/docker.sock"} {
		if !mounted(table, dir) {
			return "missing_mount_" + dir
		}
	}
	u, e := url.Parse(origin)
	if e != nil || u.Scheme != "https" || origin != "https://"+u.Host || u.Port() == "" {
		return "invalid_https_origin"
	}
	ip := net.ParseIP(u.Hostname())
	if ip == nil || ip.To4() == nil || !ip.IsLoopback() && !ip.IsPrivate() {
		return "use_private_ipv4"
	}
	return ""
}

// Explicit local preview only. Never replace keys or initialize a missing
// key volume under an existing installation.
func provision() string {
	table, e := os.ReadFile("/proc/self/mountinfo")
	if e != nil {
		return "mount_table_unavailable"
	}
	origin := os.Getenv("PANEL_ORIGIN")
	if problem := provisionProblem(runtime.GOARCH, origin, string(table)); problem != "" {
		return problem
	}
	if host := os.Getenv("PANEL_PUBLIC_HOST"); host != "" && origin != "https://"+host {
		return "check_PANEL_PUBLIC_HOST_and_PANEL_ORIGIN_use_same_host_and_external_port"
	}
	for _, dir := range []string{"/data", "/keys"} {
		info, e := os.Lstat(dir)
		if e != nil || !info.IsDir() || info.Mode().Perm() != 0700 {
			return "private_directories_uid_1000_mode_0700"
		}
		f, e := os.CreateTemp(dir, ".permission-")
		if e != nil {
			return "volume_not_writable_uid_1000"
		}
		f.Close()
		if os.Remove(f.Name()) != nil {
			return "volume_not_writable_uid_1000"
		}
	}
	const crt = "/keys/panel.crt"
	const key = "/keys/panel.key.pem"
	u, _ := url.Parse(origin)
	if pair, e := tls.LoadX509KeyPair(crt, key); e == nil {
		// An existing key volume must never bootstrap a replacement account
		// when Docker has silently recreated a missing data volume.
		if info, err := os.Lstat("/data/active.json"); err != nil || !info.Mode().IsRegular() {
			return "restore_matching_key_and_data_volumes"
		}
		leaf, e := x509.ParseCertificate(pair.Certificate[0])
		if e != nil || leaf.VerifyHostname(u.Hostname()) != nil || time.Now().Before(leaf.NotBefore) || !time.Now().Before(leaf.NotAfter) {
			return "check_tls_address_or_expiry"
		}
		return ""
	}
	for _, dir := range []string{"/data", "/keys"} {
		entries, e := os.ReadDir(dir)
		if e != nil || len(entries) != 0 {
			return "restore_matching_key_and_data_volumes"
		}
	}
	k, e := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if e != nil {
		return "tls_key_failed"
	}
	serial, e := rand.Int(rand.Reader, new(big.Int).Lsh(big.NewInt(1), 126))
	if e != nil {
		return "tls_key_failed"
	}
	tmpl := &x509.Certificate{SerialNumber: serial, NotBefore: time.Now().Add(-5 * time.Minute), NotAfter: time.Now().Add(365 * 24 * time.Hour), IPAddresses: []net.IP{net.ParseIP(u.Hostname())}, KeyUsage: x509.KeyUsageDigitalSignature, ExtKeyUsage: []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth}}
	der, e := x509.CreateCertificate(rand.Reader, tmpl, tmpl, &k.PublicKey, k)
	if e != nil {
		return "tls_certificate_failed"
	}
	raw, e := x509.MarshalECPrivateKey(k)
	if e != nil {
		return "tls_key_failed"
	}
	for _, item := range []struct {
		path, kind string
		data       []byte
	}{{key, "EC PRIVATE KEY", raw}, {crt, "CERTIFICATE", der}} {
		f, e := os.OpenFile(item.path, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
		if e != nil {
			return "tls_write_failed"
		}
		if errors.Join(pem.Encode(f, &pem.Block{Type: item.kind, Bytes: item.data}), f.Sync(), f.Close()) != nil {
			return "tls_write_failed"
		}
	}
	return ""
}
