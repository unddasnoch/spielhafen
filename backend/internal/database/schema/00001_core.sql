-- +goose Up
-- The legacy tables stay intact, including opaque settings and encrypted bytes.
CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS consents(user TEXT, url TEXT, revision TEXT, at TEXT);
CREATE TABLE IF NOT EXISTS local_import(id INTEGER PRIMARY KEY,bytes BLOB NOT NULL);
CREATE TABLE IF NOT EXISTS hytale_refresh(owner TEXT PRIMARY KEY,until_ms INTEGER);
CREATE TABLE IF NOT EXISTS secrets(kind TEXT,scope TEXT,iv BLOB,tag BLOB,cipher BLOB,verified TEXT,PRIMARY KEY(kind,scope));
CREATE TABLE accounts(id TEXT PRIMARY KEY NOT NULL,login TEXT NOT NULL COLLATE NOCASE UNIQUE,role TEXT NOT NULL,record TEXT NOT NULL CHECK(json_valid(record)));
CREATE TABLE sessions(id TEXT PRIMARY KEY NOT NULL,account_id TEXT NOT NULL REFERENCES accounts ON DELETE CASCADE,expires INTEGER NOT NULL,revoked INTEGER NOT NULL DEFAULT 1 CHECK(revoked IN (0,1)));
CREATE TABLE hosts(id TEXT PRIMARY KEY NOT NULL,record TEXT NOT NULL CHECK(json_valid(record)));
CREATE TABLE servers(id TEXT PRIMARY KEY NOT NULL,host_id TEXT NOT NULL REFERENCES hosts,kind TEXT NOT NULL,record TEXT NOT NULL CHECK(json_valid(record)),UNIQUE(host_id,id));
CREATE TABLE containers(server_id TEXT PRIMARY KEY NOT NULL,host_id TEXT NOT NULL,engine_id TEXT NOT NULL,UNIQUE(host_id,engine_id),FOREIGN KEY(host_id,server_id) REFERENCES servers(host_id,id));
CREATE TABLE storage(server_id TEXT PRIMARY KEY NOT NULL,host_id TEXT NOT NULL,volume TEXT NOT NULL,UNIQUE(host_id,volume),FOREIGN KEY(host_id,server_id) REFERENCES servers(host_id,id));
CREATE TABLE ports(id INTEGER PRIMARY KEY,host_id TEXT NOT NULL,server_id TEXT NOT NULL,address TEXT NOT NULL,protocol TEXT NOT NULL CHECK(protocol IN ('tcp','udp')),port INTEGER NOT NULL CHECK(port BETWEEN 1 AND 65535),role TEXT NOT NULL,UNIQUE(host_id,address,protocol,port),FOREIGN KEY(host_id,server_id) REFERENCES servers(host_id,id));
CREATE TABLE mappings(id TEXT PRIMARY KEY NOT NULL,port_id INTEGER NOT NULL REFERENCES ports,network_id TEXT NOT NULL,consent TEXT NOT NULL,state TEXT NOT NULL,expires INTEGER,UNIQUE(port_id,network_id));
CREATE TABLE drafts(id TEXT PRIMARY KEY NOT NULL,record TEXT NOT NULL CHECK(json_valid(record)));
CREATE TABLE jobs(id TEXT PRIMARY KEY NOT NULL,server_id TEXT REFERENCES servers,state TEXT NOT NULL,record TEXT NOT NULL CHECK(json_valid(record)));
CREATE INDEX jobs_by_state ON jobs(state);
CREATE TABLE backups(server_id TEXT NOT NULL REFERENCES servers,id TEXT NOT NULL,record TEXT NOT NULL CHECK(json_valid(record)),PRIMARY KEY(server_id,id));
CREATE TABLE events(seq INTEGER PRIMARY KEY,host_id TEXT REFERENCES hosts,at INTEGER NOT NULL,code TEXT NOT NULL);
CREATE INDEX events_by_time ON events(at);
PRAGMA user_version=2;
