-- +goose Up
CREATE TABLE host_network(
 host_id TEXT PRIMARY KEY REFERENCES hosts,
 role TEXT NOT NULL DEFAULT 'standalone' CHECK(role IN ('standalone','controller','agent')),
 panel TEXT NOT NULL DEFAULT '{"Mode":"local","Address":"127.0.0.1"}',
 candidate TEXT, challenge TEXT, session_id TEXT REFERENCES sessions, expires INTEGER
);
CREATE TABLE game_network(
 server_id TEXT PRIMARY KEY REFERENCES servers,
 endpoint TEXT NOT NULL, profile TEXT NOT NULL
);
ALTER TABLE ports ADD COLUMN definition TEXT;
CREATE INDEX port_lookup ON ports(host_id,port,protocol);
