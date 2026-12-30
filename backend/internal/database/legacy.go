package database

import (
	"bytes"
	"context"
	"crypto/aes"
	"crypto/cipher"
	"database/sql"
	"embed"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"net/url"
	"regexp"
	"slices"
	"strings"

	"github.com/google/uuid"
	"github.com/pressly/goose/v3"
	_ "modernc.org/sqlite"
)

//go:embed schema/*.sql
var schema embed.FS

var ErrConflict = errors.New("migration: conflicting inventory")
var ErrInvalid = errors.New("migration: invalid or unsupported source")
var ErrKey = errors.New("migration: missing or incompatible key")

// Only verified, panel-owned objects from a stopped installation belong here.
// The engine adapter must independently verify owner labels and volume identity.
type Object struct {
	Kind, Owner, Container, Name, Volume string
}
type Inventory struct {
	Objects []Object
	// Includes independent databases, apps, Dune stacks, worlds and backups.
	DataRevision string
}

func openDB(path string) (*sql.DB, error) {
	u := url.URL{Scheme: "file", Path: path}
	db, err := sql.Open("sqlite", u.String()+"?mode=rw&_pragma=foreign_keys(1)&_pragma=trusted_schema(0)&_pragma=busy_timeout(1000)&_pragma=synchronous(FULL)")
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(1)
	return db, nil
}

func integrity(db *sql.DB) error {
	var result string
	if err := db.QueryRow("PRAGMA integrity_check").Scan(&result); err != nil || result != "ok" {
		return ErrInvalid
	}
	if err := db.QueryRow("PRAGMA foreign_key_check").Scan(); err != sql.ErrNoRows {
		return ErrInvalid
	}
	return nil
}

var legacyColumns = map[string]string{
	"settings": "k,v", "secrets": "kind,scope,iv,tag,cipher,verified", "consents": "user,url,revision,at",
	"local_import": "id,bytes", "hytale_refresh": "owner,until_ms",
}

func validateSource(db *sql.DB) error {
	var version int
	if err := db.QueryRow("PRAGMA user_version").Scan(&version); err != nil || version != 0 {
		return ErrInvalid
	}
	rows, err := db.Query(`SELECT type,name FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%'`)
	if err != nil {
		return ErrInvalid
	}
	var tables []string
	for rows.Next() {
		var typ, name string
		if rows.Scan(&typ, &name) != nil || typ != "table" || legacyColumns[name] == "" {
			rows.Close()
			return ErrInvalid
		}
		tables = append(tables, name)
	}
	if rows.Err() != nil || !slices.Contains(tables, "settings") {
		return ErrInvalid
	}
	for _, name := range tables {
		var cols string
		if db.QueryRow("SELECT group_concat(name,',') FROM pragma_table_info(?)", name).Scan(&cols) != nil || cols != legacyColumns[name] {
			return ErrInvalid
		}
	}
	return integrity(db)
}

func checkVault(db *sql.DB, key []byte) error {
	if len(key) != 32 {
		return ErrKey
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return ErrKey
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return ErrKey
	}
	rows, err := db.Query("SELECT kind,scope,iv,tag,cipher FROM secrets")
	if err != nil {
		return err
	}
	defer rows.Close()
	for rows.Next() {
		var kind, scope string
		var iv, tag, data []byte
		if rows.Scan(&kind, &scope, &iv, &tag, &data) != nil || len(iv) != gcm.NonceSize() || len(tag) != gcm.Overhead() {
			return ErrKey
		}
		var aad bytes.Buffer
		enc := json.NewEncoder(&aad)
		enc.SetEscapeHTML(false)
		if enc.Encode([]string{kind, scope}) != nil {
			return ErrKey
		}
		plain, err := gcm.Open(nil, iv, append(data, tag...), bytes.TrimSuffix(aad.Bytes(), []byte("\n")))
		clear(plain)
		if err != nil {
			return ErrKey
		}
	}
	return rows.Err()
}

var kinds = strings.Fields("minecraft fivem openmp enshrouded cs2 terraria venice-unleashed bedrock factorio windrose cod cod-uo cod2 cod4x cod-waw cod-bo3 palworld valheim satisfactory project-zomboid seven-days-to-die unturned core-keeper soulmask rust ark-se conan-exiles arma-reforger csgo-legacy v-rising sons-of-the-forest tf2 garrys-mod dont-starve-together hytale ark-survival-ascended dayz arma-3 space-engineers")
var aliasSuffix = regexp.MustCompile(`^pool-[0-9a-f]{32}$`)
var mcSuffix = regexp.MustCompile(`^-[0-9a-f]{8}$`)

func importSettings(db *sql.DB, inv Inventory) error {
	rows, err := db.Query("SELECT k,v FROM settings")
	if err != nil {
		return err
	}
	values := map[string]json.RawMessage{}
	for rows.Next() {
		var k, v string
		if rows.Scan(&k, &v) != nil || !json.Valid([]byte(v)) {
			rows.Close()
			return ErrInvalid
		}
		values[k] = json.RawMessage(v)
	}
	if rows.Err() != nil {
		return ErrInvalid
	}
	tx, err := db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	insert := func(query string, args ...any) {
		if err == nil {
			_, err = tx.Exec(query, args...)
		}
	}
	insert("INSERT INTO hosts VALUES('local','{}')")
	if a := values["admin"]; len(a) > 0 && string(a) != "null" {
		var account struct{ Salt, Digest string }
		if json.Unmarshal(a, &account) != nil || account.Salt == "" || account.Digest == "" {
			return ErrInvalid
		}
		insert("INSERT INTO accounts VALUES('owner','admin','owner',?)", string(a))
	}
	if len(values["servers"]) == 0 && len(values["instance"]) > 0 && string(values["instance"]) != "null" {
		var v map[string]json.RawMessage
		if json.Unmarshal(values["instance"], &v) != nil || v == nil {
			return ErrInvalid
		}
		if v["port"] == nil {
			v["port"] = json.RawMessage("25565")
		}
		if v["name"] == nil {
			v["name"] = json.RawMessage(`"Paper"`)
		}
		values["servers"], _ = json.Marshal([]any{v})
	}
	objects := map[string]Object{}
	for _, o := range inv.Objects {
		if _, ok := objects[o.Owner]; ok {
			return ErrConflict
		}
		objects[o.Owner] = o
	}
	var conflicts []error
	for _, k := range []string{"panelMembers", "nodes", "automation:tasks"} {
		if values[k] == nil {
			continue
		}
		var list []json.RawMessage
		if json.Unmarshal(values[k], &list) != nil {
			return ErrInvalid
		}
		for _, row := range list {
			var v struct{ ID, Role, Login string }
			if json.Unmarshal(row, &v) != nil || v.ID == "" {
				return ErrInvalid
			}
			switch k {
			case "panelMembers":
				insert("INSERT INTO accounts VALUES(?,?,?,?)", v.ID, v.Login, v.Role, string(row))
			case "nodes":
				insert("INSERT INTO hosts VALUES(?,?)", v.ID, string(row))
			case "automation:tasks":
				insert("INSERT INTO jobs(id,state,record) VALUES(?,'paused',?)", v.ID, string(row))
			}
		}
	}
	for k, row := range values {
		if strings.HasSuffix(k, "Draft") || k == "draft" || strings.HasPrefix(k, "creationDraft:") || strings.HasPrefix(k, "directDraft:") {
			insert("INSERT INTO drafts VALUES(?,?)", k, string(row))
		}
	}
	for _, kind := range kinds {
		k := kind
		if kind == "minecraft" {
			k = "servers"
		}
		if values[k] == nil {
			continue
		}
		var list []json.RawMessage
		if json.Unmarshal(values[k], &list) != nil {
			return ErrInvalid
		}
		for _, row := range list {
			var v struct {
				Owner, Container string
				Port             int
			}
			if json.Unmarshal(row, &v) != nil || uuid.Validate(v.Owner) != nil || len(v.Owner) != 36 || v.Container == "" || v.Port < 1 || v.Port > 65535 {
				return ErrInvalid
			}
			prefix := map[string]string{"minecraft": "panel", "openmp": "omp", "enshrouded": "ens", "venice-unleashed": "venice"}[kind]
			if prefix == "" {
				prefix = kind
			}
			volume := prefix + "-" + v.Owner
			if m := values["storageMove:"+kind+":"+v.Owner]; m != nil {
				var move struct{ Phase, Destination string }
				if json.Unmarshal(m, &move) != nil {
					return ErrInvalid
				}
				switch move.Phase {
				case "confirmed":
					if !aliasSuffix.MatchString(strings.TrimPrefix(move.Destination, volume+"-")) || !strings.HasPrefix(move.Destination, volume+"-") {
						return ErrInvalid
					}
					volume = move.Destination
				case "reverted", "failed":
				default:
					return fmt.Errorf("%w: pending storage move", ErrConflict)
				}
			}
			o, ok := objects[v.Owner]
			base := prefix + "-" + v.Owner
			nameOK := o.Name == base || o.Name == volume || (kind == "minecraft" && strings.HasPrefix(o.Name, base) && mcSuffix.MatchString(strings.TrimPrefix(o.Name, base)))
			add := func(reason string) {
				conflicts = append(conflicts, fmt.Errorf("%w: %s %s %s", ErrConflict, kind, v.Owner, reason))
			}
			if !ok {
				add("missing_object")
			} else {
				if o.Container != v.Container || o.Kind != kind {
					add("identity_mismatch")
				}
				if o.Volume != volume {
					add("volume_mismatch")
				}
				if !nameOK {
					add("renamed_container")
				}
			}
			delete(objects, v.Owner)
			insert("INSERT INTO servers VALUES(?,'local',?,?)", v.Owner, kind, string(row))
			insert("INSERT INTO containers VALUES(?,'local',?)", v.Owner, v.Container)
			insert("INSERT INTO storage VALUES(?,'local',?)", v.Owner, volume)
			backupKey := "managed-backups:" + kind + ":" + v.Owner
			if kind == "minecraft" {
				backupKey = "copies:" + v.Owner
			}
			if raw := values[backupKey]; raw != nil {
				var backups []json.RawMessage
				if json.Unmarshal(raw, &backups) != nil {
					return ErrInvalid
				}
				for _, b := range backups {
					var rec struct{ ID, Name string }
					if json.Unmarshal(b, &rec) != nil {
						return ErrInvalid
					}
					if rec.ID == "" {
						rec.ID = rec.Name
					}
					if rec.ID == "" {
						return ErrInvalid
					}
					insert("INSERT INTO backups VALUES(?,?,?)", v.Owner, rec.ID, string(b))
				}
			}
		}
	}
	for owner := range objects {
		if uuid.Validate(owner) != nil {
			owner = "invalid_id"
		}
		conflicts = append(conflicts, fmt.Errorf("%w: unassigned %s", ErrConflict, owner))
	}
	if len(conflicts) > 0 {
		return errors.Join(conflicts...)
	}
	if err != nil {
		return ErrInvalid
	}
	return tx.Commit()
}

func upgrade(ctx context.Context, db *sql.DB, key []byte, inv Inventory) error {
	if err := validateSource(db); err != nil {
		return err
	}
	migrations, err := fs.Sub(schema, "schema")
	if err != nil {
		return err
	}
	provider, err := goose.NewProvider(goose.DialectSQLite3, db, migrations)
	if err != nil {
		return err
	}
	if _, err = provider.Up(ctx); err != nil {
		return err
	}
	if err = checkVault(db, key); err != nil {
		return err
	}
	if err = importSettings(db, inv); err != nil {
		return err
	}
	return integrity(db)
}
