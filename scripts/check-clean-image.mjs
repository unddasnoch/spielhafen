import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";

// No host socket, network or host volumes. Only compare ephemeral values in memory.
const image=process.argv[2]||"spielhafen:latest";
const docker=(...args)=>execFileSync("docker",args,{encoding:"utf8",timeout:60000}).trim();
const inspect=`const fs=require('node:fs');
const db=new (require('node:sqlite').DatabaseSync)('/data/panel.db',{readOnly:true});
const counts=['secrets','consents','local_import','hytale_refresh'].map(table=>db.prepare('SELECT count(*) n FROM '+table).get().n);
const defaults=db.prepare('SELECT k,v FROM settings').all();
if(defaults.length!==1||defaults[0].k!=='servers'||defaults[0].v!=='[]')throw Error('Unexpected initial settings');
const digest=file=>require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex');
fetch('http://127.0.0.1:3000/api/auth').then(r=>r.json()).then(auth=>console.log(JSON.stringify({
 auth, counts, key:digest('/keys/panel.key'), code:digest('/data/SETUP-CODE.txt'),
 modes:['/keys/panel.key','/data/SETUP-CODE.txt'].map(f=>fs.statSync(f).mode&511)
})))`;
docker("run","--rm","--network","none","--entrypoint","node",image,"-e",
  `for(const p of ['/data','/keys'])if(require('node:fs').readdirSync(p).length)process.exit(1)`);
function fresh(){
  const id=docker("run","-d","--network","none","--user","1000:1000","--entrypoint","node",image,"apps/panel/api/server.ts");
  try{
    docker("exec",id,"node","-e",`const end=Date.now()+15000;
      (async()=>{while(Date.now()<end){
        try{if((await fetch('http://127.0.0.1:3000/api/auth')).ok)return}catch{}
        await new Promise(resolve=>setTimeout(resolve,200));
      }process.exit(1)})()`);
    const result=JSON.parse(docker("exec",id,"node","-e",inspect));
    assert.deepEqual(result.auth,{setup:true,authenticated:false,onboarded:false});
    assert.deepEqual(result.counts,[0,0,0,0]);
    assert.deepEqual(result.modes,[0o600,0o600]);
    return result;
  }finally{docker("rm","-fv",id);}
}
const first=fresh(),second=fresh();
assert.ok(first.key!==second.key&&first.code!==second.code,"Installations share credentials");
console.log("OK: empty data and keys, setup required, fresh credentials, mode 0600.");
