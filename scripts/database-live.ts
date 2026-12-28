import {randomUUID,randomBytes} from "node:crypto";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import assert from "node:assert/strict";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {database} from "../packages/docker/database.ts";

const docker=async(...args:string[])=>(await promisify(execFile)("docker",args)).stdout.trim();
await Promise.allSettled((["mysql","mariadb"] as const).map(async engine=>{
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
