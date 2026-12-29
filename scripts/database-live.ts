import {randomUUID,randomBytes} from "node:crypto";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import assert from "node:assert/strict";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {setTimeout as delay} from "node:timers/promises";
import {database} from "../packages/docker/database.ts";

const docker=async(...args:string[])=>(await promisify(execFile)("docker",args)).stdout.trim();
const engineList:("mysql"|"mariadb")[]=process.env.SQL_ENGINE==="mysql"?["mysql"]:process.env.SQL_ENGINE==="mariadb"?["mariadb"]:["mysql","mariadb"];
await Promise.allSettled(engineList.map(async engine=>{
  const key=randomBytes(32).toString("hex");
  const owner=randomUUID(),db=database(owner,engine,key);
  const game=`game-${owner}`;
  await db.create();
  const dir=await mkdtemp(join(tmpdir(),"sql-test-"));
  try{
    await docker("create","--name",game,"--label",`test.owner=${owner}`,"node:24-alpine","sleep","300");
    await db.connect(game,"test.owner");
    await docker("start",game);
    await docker("exec",game,"node","-e",'require("net").connect(3306,"database").on("data",()=>process.exit(0)).setTimeout(5000,()=>process.exit(2))');
    await docker("stop",game);
    assert.ok((await db.status()).available);
    assert.equal(await docker("port",db.name),"");
    assert.equal(await docker("network","inspect","--format","{{.Internal}}",db.name),"true");
    assert.ok(!(await docker("inspect",db.name)).includes(key));
    const probe=(network:string)=>docker("run","--rm","--network",network,"node:24-alpine","node","-e",
      `require("net").connect(3306,"${network==="bridge"?address:"database"}").setTimeout(3000,()=>process.exit(2)).on("data",()=>process.exit(0)).on("error",()=>process.exit(2))`);
    const address=await docker("inspect","--format","{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}",db.name);
    await probe(db.name);
    await assert.rejects(probe("bridge"),{code:2});
    await db.query("CREATE TABLE sample(id INT); INSERT INTO sample VALUES(42);");
    const admin=randomBytes(32).toString("hex"),secret=randomBytes(32).toString("hex");
    await db.user(admin,"tester","read",secret);
    const test=(sql:string)=>db.query(sql,"sh_tester",secret);
    assert.equal((await test("SELECT id FROM sample;")).trim(),"42");
    await assert.rejects(test("UPDATE sample SET id=5;"));
    await db.user(admin,"tester","write",secret);
    await test("UPDATE sample SET id=42;");
    await assert.rejects(test("CREATE TABLE other(id INT);"));
    await db.user(admin,"tester","schema",secret);
    await test("CREATE TABLE other(id INT); DROP TABLE other;");
    await db.user(admin,"tester","delete",secret);
    await assert.rejects(test("SELECT 1;"));
    assert.deepEqual((await db.browse("sample")).rows,[["42"]]);
    await assert.rejects(db.browse("missing"));
    const sql=await db.backup(dir);
    await db.query("DROP TABLE sample;");
    await db.control("stop");
    assert.equal((await db.status()).running,false);
    await db.control("start");
    await db.query("CREATE TABLE newer(id INT); INSERT INTO newer VALUES(5);");
    await assert.rejects(db.restore(dir,sql,async()=>{throw Error("game failed");}),/game failed/);
    assert.equal((await db.query("SELECT id FROM newer;")).trim(),"5");
    await db.restore(dir,sql,async()=>{});
    assert.equal((await db.query("SHOW TABLES LIKE 'newer';")).trim(),"");
    assert.equal((await db.query("SELECT id FROM sample;")).trim(),"42");
    const staged=await db.importFile(dir,Buffer.from("CREATE TABLE players(id INT PRIMARY KEY, nickname VARCHAR(100)); INSERT INTO players VALUES(1,'Alex');"));
    await db.restore(dir,staged,async()=>{});
    await db.edit("players","nickname","1","Alex","O'Brian");
    await assert.rejects(db.edit("players","nickname","1","Alex","stale"));
    await assert.rejects(db.edit("players","id","1","1","2"));
    await assert.rejects(db.importFile(dir,Buffer.from("CREATE TABLE broken(")));
    assert.deepEqual((await db.browse("players")).rows,[["1","O'Brian"]]);
    const incoming=await db.importFile(dir,Buffer.from(`
      CREATE TABLE players(id INT PRIMARY KEY,nickname VARCHAR(100));
      INSERT INTO players VALUES(1,'Incoming'),(3,'Third');
      CREATE TABLE fresh(id INT PRIMARY KEY,label VARCHAR(50));
      INSERT INTO fresh VALUES(7,'new');`));
    await assert.rejects(db.merge(dir,incoming,"append"),/Tabellen bereits vorhanden: players/);
    assert.deepEqual((await db.browse("players")).rows,[["1","O'Brian"]]);
    const addedOnly=await db.importFile(dir,Buffer.from("CREATE TABLE extra(id INT PRIMARY KEY); INSERT INTO extra VALUES(9);"));
    assert.deepEqual(await db.merge(dir,addedOnly,"append"),{mode:"append",newTables:["extra"],mergedTables:[]});
    assert.equal((await db.query("SELECT id FROM extra;")).trim(),"9");
    assert.deepEqual((await db.browse("players")).rows,[["1","O'Brian"]]);
    const merged=await db.merge(dir,incoming,"merge");
    assert.deepEqual(merged,{mode:"merge",newTables:["fresh"],mergedTables:["players"]});
    assert.deepEqual((await db.query("SELECT id,nickname FROM players ORDER BY id;")).trim().split(/\r?\n/).map(row=>row.split("\t")),[["1","O'Brian"],["3","Third"]]);
    assert.deepEqual((await db.query("SELECT id,label FROM fresh;")).trim(),"7\tnew");
    await db.query("CREATE TABLE logs(message TEXT); INSERT INTO logs VALUES('old');");
    const logs=await db.importFile(dir,Buffer.from("CREATE TABLE logs(message TEXT); INSERT INTO logs VALUES('new');"));
    await assert.rejects(db.merge(dir,logs,"merge"),/keinen Primärschlüssel/);
    await db.query("CREATE TABLE strict(id INT PRIMARY KEY,amount INT NOT NULL); INSERT INTO strict VALUES(1,10);");
    const broken=await db.importFile(dir,Buffer.from("CREATE TABLE rollback_new(id INT PRIMARY KEY); INSERT INTO rollback_new VALUES(99); CREATE TABLE strict(id INT PRIMARY KEY,amount INT NULL); INSERT INTO strict VALUES(2,NULL);"));
    await assert.rejects(db.merge(dir,broken,"merge"),/vorheriger Stand wiederhergestellt/);
    assert.equal((await db.query("SHOW TABLES LIKE 'rollback_new';")).trim(),"");
    assert.deepEqual((await db.query("SELECT id,amount FROM strict;")).trim(),"1\t10");
    assert.deepEqual((await db.query("SELECT id,nickname FROM players ORDER BY id;")).trim().split(/\r?\n/).map(row=>row.split("\t")),[["1","O'Brian"],["3","Third"]]);
    const schema=await db.importFile(dir,Buffer.from(`CREATE TABLE players(id INT PRIMARY KEY,nickname VARCHAR(100),title VARCHAR(40) DEFAULT 'Neu',note VARCHAR(50) NULL);
      INSERT INTO players(id,nickname,title,note) VALUES(3,'Changed','X','Y'),(4,'New','VIP',NULL);`));
    const migrated=await db.merge(dir,schema,"merge");
    assert.deepEqual(migrated,{mode:"merge",newTables:[],mergedTables:["players"],migratedColumns:[{table:"players",column:"title"},{table:"players",column:"note"}]});
    assert.deepEqual((await db.query("SELECT id,nickname,title,IFNULL(note,'NULL') FROM players ORDER BY id;")).trim().split(/\r?\n/).map(row=>row.split("\t")),
      [["1","O'Brian","Neu","NULL"],["3","Third","Neu","NULL"],["4","New","VIP","NULL"]]);
    const objects=await db.importFile(dir,Buffer.from(`CREATE TABLE obj(id INT PRIMARY KEY,v INT); INSERT INTO obj VALUES(1,10);
      CREATE VIEW obj_view AS SELECT id FROM obj;
      DELIMITER //
      CREATE PROCEDURE obj_count() BEGIN SELECT COUNT(*) FROM obj; END//
      CREATE FUNCTION obj_value() RETURNS INT DETERMINISTIC RETURN 7//
      CREATE TRIGGER obj_before BEFORE INSERT ON obj FOR EACH ROW SET NEW.v=IFNULL(NEW.v,0)//
      DELIMITER ;
      CREATE EVENT obj_daily ON SCHEDULE EVERY 1 DAY STARTS CURRENT_TIMESTAMP + INTERVAL 1 DAY DO UPDATE obj SET v=v+1;
      CREATE EVENT obj_disabled ON SCHEDULE EVERY 1 DAY DISABLE DO UPDATE obj SET v=v-1;`));
    await assert.rejects(db.merge(dir,objects,"merge"),/nur Tabellen/);
    await db.restore(dir,objects,async()=>{});
    const objectCounts=async()=> (await db.query(`SELECT (SELECT COUNT(*) FROM information_schema.views WHERE table_schema='game'),(SELECT COUNT(*) FROM information_schema.routines WHERE routine_schema='game'),(SELECT COUNT(*) FROM information_schema.triggers WHERE trigger_schema='game'),(SELECT COUNT(*) FROM information_schema.events WHERE event_schema='game');`)).trim();
    assert.equal(await objectCounts(),"1\t2\t1\t2");
    assert.equal((await db.query("SELECT obj_value();")).trim(),"7");
    assert.equal((await db.query("SELECT COUNT(*) FROM obj_view;")).trim(),"1");
    const objectsAgain=await db.backup(dir);
    await db.restore(dir,objectsAgain,async()=>{});
    assert.equal(await objectCounts(),"1\t2\t1\t2");
    assert.equal((await db.query("SELECT status FROM information_schema.events WHERE event_schema='game' ORDER BY event_name;")).trim().replace(/\r/g,""),"ENABLED\nDISABLED");
    await db.setEventScheduler(false);
    assert.equal((await db.status()).eventScheduler,"OFF");
    const activeEvent=await db.importFile(dir,Buffer.from(`CREATE TABLE event_counter(value INT NOT NULL);
      INSERT INTO event_counter VALUES(IF(@@GLOBAL.event_scheduler='OFF',0,NULL));
      CREATE EVENT run_counter ON SCHEDULE EVERY 1 SECOND DO UPDATE event_counter SET value=value+1;`));
    await db.restore(dir,activeEvent,async()=>{});
    assert.equal((await db.query("SELECT value FROM event_counter;")).trim(),"0");
    await db.setEventScheduler(true);
    assert.equal((await db.status()).eventScheduler,"ON");
    let executed=false;
    for(let i=0;i<15&&!executed;i++){
      executed=Number((await db.query("SELECT value FROM event_counter;")).trim())>0;
      if(!executed)await delay(400);
    }
    assert.ok(executed,"Enabled restored event must execute with the live scheduler on");
    await db.control("restart");
    assert.equal((await db.status()).eventScheduler,"ON");
    await db.restore(dir,objectsAgain,async()=>{});
    await db.query(`CREATE TABLE parent(id INT PRIMARY KEY);
      CREATE TABLE child(id INT PRIMARY KEY,parent_id INT NOT NULL,points INT NOT NULL,note VARCHAR(8),
        INDEX parent_ix(parent_id),CONSTRAINT child_parent FOREIGN KEY(parent_id) REFERENCES parent(id));
      INSERT INTO parent VALUES(1); INSERT INTO child VALUES(1,1,1000,'alt');`);
    await assert.rejects(db.migrateSchema(dir,"ALTER TABLE child MODIFY COLUMN points TINYINT NOT NULL",()=>assert.fail("Ungültige Änderung gespeichert")),/Testkopie/);
    assert.equal((await db.query("SELECT points FROM child;")).trim(),"1000");
    const previous=await db.migrateSchema(dir,"ALTER TABLE child DROP FOREIGN KEY child_parent, DROP INDEX parent_ix, DROP COLUMN parent_id, MODIFY COLUMN points BIGINT NOT NULL, ADD INDEX points_ix(points);",copy=>assert.equal(copy.engine,engine));
    assert.deepEqual((await db.browse("child")).columns,["id","points","note"]);
    assert.deepEqual((await db.browse("child")).rows,[["1","1000","alt"]]);
    assert.equal((await db.query("SELECT data_type FROM information_schema.columns WHERE table_schema='game' AND table_name='child' AND column_name='points';")).trim(),"bigint");
    assert.equal((await db.query("SELECT index_name FROM information_schema.statistics WHERE table_schema='game' AND table_name='child' ORDER BY index_name;")).trim().replace(/\r/g,""),"points_ix\nPRIMARY");
    await db.restore(dir,previous,async()=>{});
    assert.deepEqual((await db.browse("child")).rows,[["1","1","1000","alt"]]);
    assert.equal(await objectCounts(),"1\t2\t1\t2");
    const next=randomBytes(32).toString("hex");
    await db.rotate(next);
    await assert.rejects(db.query("SELECT 1;"));
    assert.ok((await database(owner,engine,next).status()).available);
    console.log(engine,"OK");
  }finally{
    await rm(dir,{recursive:true,force:true});
    try{await db.destroy(game);}
    finally{await docker("rm","-f",game);}
  }
})).then(results=>{
  for(const result of results)if(result.status==="rejected"){console.error(result.reason);process.exitCode=1;}
});
