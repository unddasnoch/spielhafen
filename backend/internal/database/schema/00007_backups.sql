-- +goose Up
CREATE TABLE backup_swaps(
 job TEXT PRIMARY KEY NOT NULL,
 server_id TEXT NOT NULL REFERENCES servers,
 previous_volume TEXT NOT NULL,
 previous_container TEXT NOT NULL,
 previous_record TEXT NOT NULL CHECK(json_valid(previous_record)),
 new_volume TEXT NOT NULL,
 new_container TEXT NOT NULL,
 checkpoint TEXT NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('switched','confirmed','reverted'))
);
