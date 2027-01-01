-- +goose Up
CREATE TABLE install_journal(
 job TEXT PRIMARY KEY REFERENCES tasks(id),
 owner TEXT NOT NULL,
 directory TEXT NOT NULL UNIQUE,
 state TEXT NOT NULL CHECK(state IN ('reserved','staged','removed','installed'))
);
CREATE TABLE update_pins(
 job TEXT PRIMARY KEY REFERENCES tasks(id),
 image TEXT NOT NULL,
 target TEXT NOT NULL,
 backup TEXT NOT NULL DEFAULT '',
 released INTEGER NOT NULL DEFAULT 0 CHECK(released IN (0,1))
);
CREATE TABLE resource_journal(
 id TEXT PRIMARY KEY NOT NULL,
 owner TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('image','build','install')),
 tag TEXT NOT NULL,
 keep_until INTEGER NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('active','aborted','deleted','expired','removed')),
 bytes INTEGER,
 reviewed INTEGER
);
