import {test} from "node:test";
import assert from "node:assert/strict";
import {schemaMigration} from "../packages/docker/database.ts";

test("SQL-Schemaänderung akzeptiert genau eine Anweisung für eine lokale Tabelle",()=>{
  assert.deepEqual(schemaMigration("ALTER TABLE `player-items`\n MODIFY COLUMN count BIGINT;"),
    {table:"player-items",statement:"ALTER TABLE `player-items`\n MODIFY COLUMN count BIGINT"});
  for(const sql of [
    "DROP TABLE player",
    "ALTER TABLE game.player DROP COLUMN score",
    "ALTER TABLE player DROP COLUMN score; DROP TABLE teams",
    "ALTER TABLE player /*! DROP COLUMN score */",
    "ALTER TABLE player DROP COLUMN score\n\\! other",
    "ALTER TABLE player DROP COLUMN score\nDELIMITER $$",
    "ALTER TABLE player DROP COLUMN score -- comment"
  ])assert.throws(()=>schemaMigration(sql),/Genau eine ALTER-TABLE/);
});
