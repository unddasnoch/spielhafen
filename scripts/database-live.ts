import {randomUUID,randomBytes} from "node:crypto";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import assert from "node:assert/strict";
import {database} from "../packages/docker/database.ts";

const docker=async(...args:string[])=>(await promisify(execFile)("docker",args)).stdout.trim();
await Promise.allSettled((["mysql","mariadb"] as const).map(async engine=>{
  const key=randomBytes(32).toString("hex");
  const db=database(randomUUID(),engine,key);
  await db.create();
  try{
    assert.equal(await docker("port",db.name),"");
    assert.equal(await docker("network","inspect","--format","{{.Internal}}",db.name),"true");
    assert.ok(!(await docker("inspect",db.name)).includes(key));
    const probe=(network:string)=>docker("run","--rm","--network",network,"node:24-alpine","node","-e",
      `require("net").connect(3306,"${network==="bridge"?address:"database"}").setTimeout(3000,()=>process.exit(2)).on("data",()=>process.exit(0)).on("error",()=>process.exit(2))`);
    const address=await docker("inspect","--format","{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}",db.name);
    await probe(db.name);
    await assert.rejects(probe("bridge"),{code:2});
    await db.query("CREATE TABLE sample(id INT); INSERT INTO sample VALUES(42);");
    const sql=await db.dump();
    await db.query("DROP TABLE sample;");
    await docker("restart",db.name);
    await db.ready();
    await db.query(sql);
    assert.equal((await db.query("SELECT id FROM sample;")).trim(),"42");
    console.log(engine,"OK");
  }finally{
    for(const type of ["container","volume","network"] as const)await db.remove(type);
  }
})).then(results=>{
  for(const result of results)if(result.status==="rejected"){console.error(result.reason);process.exitCode=1;}
});
