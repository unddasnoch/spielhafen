-- +goose Up
-- No FK to server or port: revocation must survive deletion of both.
CREATE TABLE gateway_leases(
 id TEXT PRIMARY KEY NOT NULL, server TEXT NOT NULL, host TEXT NOT NULL,
 protocol TEXT NOT NULL, port INTEGER NOT NULL, state TEXT NOT NULL,
 record TEXT NOT NULL CHECK(json_valid(record))
);
CREATE UNIQUE INDEX outstanding_gateway ON gateway_leases(host,protocol,port) WHERE state!='closed';
CREATE INDEX gateway_server ON gateway_leases(server,state);
