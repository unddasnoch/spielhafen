-- +goose Up
-- Legacy automation schedules in jobs remain paused until explicitly imported.
CREATE TABLE tasks(
 id TEXT PRIMARY KEY NOT NULL,
 request TEXT NOT NULL UNIQUE,
 spec TEXT NOT NULL CHECK(json_valid(spec)),
 phase TEXT NOT NULL CHECK(phase IN ('planned','checking','running','waiting','paused','verifying','done','failed','cancelled','rollback')),
 resume TEXT NOT NULL DEFAULT '',
 reason TEXT NOT NULL DEFAULT '',
 attempts INTEGER NOT NULL DEFAULT 0,
 wake INTEGER NOT NULL DEFAULT 0,
 command TEXT NOT NULL DEFAULT '',
 bytes INTEGER NOT NULL DEFAULT 0 CHECK(bytes>=0),
 rate REAL NOT NULL DEFAULT 0,
 activity INTEGER NOT NULL,
 revision INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX tasks_due ON tasks(phase,wake,activity);
CREATE TABLE task_locks(resource TEXT PRIMARY KEY NOT NULL, owner TEXT NOT NULL REFERENCES tasks(id));
CREATE INDEX task_owner ON task_locks(owner);
CREATE TABLE task_plans(id TEXT PRIMARY KEY NOT NULL REFERENCES tasks(id), plan TEXT NOT NULL CHECK(json_valid(plan)));
CREATE TABLE task_history(
 id TEXT NOT NULL REFERENCES tasks(id), revision INTEGER NOT NULL,
 phase TEXT NOT NULL, reason TEXT NOT NULL, at INTEGER NOT NULL,
 PRIMARY KEY(id,revision)
);
