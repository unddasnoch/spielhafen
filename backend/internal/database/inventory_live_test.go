package database

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/x509"
	"encoding/pem"
	"math/big"
	"net"
	"os"
	"path/filepath"
	"testing"
	"time"
)

// Only export a disposable test generation into a newly created directory.
func TestInventoryExport(t *testing.T) {
	if os.Getenv("SH_INVENTORY_FIXTURE") != "1" {
		t.Skip("requires disposable test volume")
	}
	const dir = "/work/fixture"
	must(t, os.Mkdir(dir, 0700))
	o, _ := fixture(t, 3)
	must(t, o.Switch(t.Context(), false))
	db, err := openDB(active(t, o))
	must(t, err)
	_, err = db.Exec("DELETE FROM settings WHERE k='twoFactor'")
	must(t, err)
	_, err = db.Exec(`UPDATE containers SET engine_id=? WHERE server_id=?`, os.Getenv("SH_CONTAINER_ID"), inventory(3).Objects[0].Owner)
	must(t, err)
	_, err = db.Exec(`UPDATE storage SET volume=? WHERE server_id=?`, os.Getenv("SH_GAME_VOLUME"), inventory(3).Objects[0].Owner)
	must(t, err)
	must(t, db.Close())
	gen := filepath.Base(filepath.Dir(active(t, o)))
	must(t, os.Mkdir(dir+"/"+gen, 0700))
	must(t, copyFile(active(t, o), dir+"/"+gen+"/panel.db"))
	must(t, copyFile(o.Root+"/active.json", dir+"/active.json"))
	must(t, copyFile(o.KeyFile, dir+"/legacy.key"))
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	must(t, err)
	tmpl := &x509.Certificate{SerialNumber: big.NewInt(1), NotBefore: time.Now().Add(-time.Minute), NotAfter: time.Now().Add(time.Hour), IPAddresses: []net.IP{net.ParseIP("127.0.0.1")}}
	cert, err := x509.CreateCertificate(rand.Reader, tmpl, tmpl, &key.PublicKey, key)
	must(t, err)
	raw, err := x509.MarshalECPrivateKey(key)
	must(t, err)
	must(t, os.WriteFile(dir+"/key.pem", pem.EncodeToMemory(&pem.Block{Type: "EC PRIVATE KEY", Bytes: raw}), 0600))
	must(t, os.WriteFile(dir+"/cert.pem", pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: cert}), 0600))
	must(t, filepath.Walk(dir, func(path string, info os.FileInfo, err error) error {
		if err != nil {
			return err
		}
		return os.Chown(path, 1000, 1000)
	}))
}
