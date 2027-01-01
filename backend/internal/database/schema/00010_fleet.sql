-- +goose Up
CREATE TABLE fleet(
 host TEXT PRIMARY KEY REFERENCES hosts(id),
 server TEXT NOT NULL UNIQUE,
 fingerprint TEXT NOT NULL UNIQUE,
 pairing TEXT, deadline INTEGER NOT NULL,
 revoked INTEGER NOT NULL DEFAULT 0,
 seen INTEGER NOT NULL DEFAULT 0,
 state TEXT NOT NULL DEFAULT 'unknown',
 FOREIGN KEY(host,server) REFERENCES servers(host_id,id)
);
CREATE TABLE fleet_jobs(
 id TEXT PRIMARY KEY, host TEXT NOT NULL REFERENCES fleet(host),
 actor TEXT NOT NULL, session TEXT NOT NULL, action TEXT NOT NULL,
 phase TEXT NOT NULL, created INTEGER NOT NULL
);
CREATE UNIQUE INDEX fleet_active ON fleet_jobs(host) WHERE phase IN ('queued','sent');
CREATE TABLE fleet_moves(
 id TEXT PRIMARY KEY, source TEXT NOT NULL REFERENCES fleet(host),
 destination TEXT NOT NULL REFERENCES fleet(host), plan TEXT NOT NULL,
 phase TEXT NOT NULL
);
