-- +goose Up
CREATE TABLE access_roles(id TEXT PRIMARY KEY NOT NULL,name TEXT NOT NULL UNIQUE COLLATE NOCASE,actions TEXT NOT NULL CHECK(json_valid(actions)));
CREATE TABLE access_scope(account TEXT PRIMARY KEY REFERENCES accounts ON DELETE CASCADE,host TEXT NOT NULL REFERENCES hosts,server TEXT NOT NULL,FOREIGN KEY(host,server) REFERENCES servers(host_id,id) ON DELETE CASCADE);
CREATE TABLE invitations(digest TEXT PRIMARY KEY NOT NULL,issuer TEXT NOT NULL REFERENCES accounts ON DELETE CASCADE,role TEXT NOT NULL,host TEXT NOT NULL,server TEXT NOT NULL,expires INTEGER NOT NULL,used INTEGER,FOREIGN KEY(host,server) REFERENCES servers(host_id,id) ON DELETE CASCADE);
CREATE TABLE access_audit(seq INTEGER PRIMARY KEY,at INTEGER NOT NULL,actor TEXT NOT NULL,event TEXT NOT NULL,target TEXT NOT NULL);
CREATE TABLE devices(session TEXT PRIMARY KEY REFERENCES sessions ON DELETE CASCADE,handle TEXT NOT NULL UNIQUE,created INTEGER NOT NULL);
INSERT INTO devices SELECT id,lower(hex(randomblob(16))),max(0,expires-28800000) FROM sessions WHERE revoked=0;
-- +goose StatementBegin
CREATE TRIGGER keep_owner BEFORE DELETE ON accounts WHEN OLD.role='owner' AND NOT EXISTS(SELECT 1 FROM accounts WHERE role='owner' AND id<>OLD.id)
BEGIN SELECT RAISE(ABORT,'last owner'); END;
-- +goose StatementEnd
-- +goose StatementBegin
CREATE TRIGGER keep_owner_role BEFORE UPDATE OF role ON accounts WHEN OLD.role='owner' AND NEW.role<>'owner' AND NOT EXISTS(SELECT 1 FROM accounts WHERE role='owner' AND id<>OLD.id)
BEGIN SELECT RAISE(ABORT,'last owner'); END;
-- +goose StatementEnd
