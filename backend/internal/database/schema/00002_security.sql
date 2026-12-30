-- +goose Up
CREATE TABLE key_generation(singleton INTEGER PRIMARY KEY CHECK(singleton=1), file TEXT NOT NULL);
INSERT INTO key_generation VALUES(1,'legacy');
CREATE TABLE login_limits(subject TEXT PRIMARY KEY NOT NULL, started INTEGER NOT NULL, attempts INTEGER NOT NULL);
ALTER TABLE sessions ADD COLUMN csrf TEXT NOT NULL DEFAULT '';
CREATE INDEX session_expiry ON sessions(expires);
