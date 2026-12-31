-- +goose Up
CREATE TABLE config_drafts(
 account TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 game TEXT NOT NULL,
 revision INTEGER NOT NULL,
 record TEXT NOT NULL CHECK(json_valid(record)),
 PRIMARY KEY(account,game)
);
