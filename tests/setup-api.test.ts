import {test} from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {existsSync,mkdtempSync,readFileSync,rmSync} from "node:fs";
import {createServer} from "node:net";
import {request as httpRequest} from "node:http";
import {argon2Sync,randomBytes} from "node:crypto";
import {DatabaseSync} from "node:sqlite";
import {tmpdir} from "node:os";
import {join} from "node:path";

async function freePort(){
  return new Promise<number>((resolve,reject)=>{
    const server=createServer();
    server.once("error",reject);
    server.listen(0,"127.0.0.1",()=>{
      const info=server.address();
      const port=typeof info==="object"&&info?info.port:0;
      server.close(()=>resolve(port));
    });
  });
}
interface CallOptions{method?:string;body?:unknown;cookie?:string;host?:string;origin?:string|null}
interface CallResult{status:number;body:any;cookie?:string;text:string}
function call(port:number,path:string,opts:CallOptions={}):Promise<CallResult>{
  return new Promise((resolve,reject)=>{
    const payload=opts.body===undefined?undefined:JSON.stringify(opts.body);
    const host=opts.host??`127.0.0.1:${port}`;
    const headers:Record<string,string>={host};
    if(payload!==undefined){headers["content-type"]="application/json";headers["content-length"]=String(Buffer.byteLength(payload));}
    if(opts.cookie) headers.cookie=opts.cookie;
    const method=opts.method??"GET";
    const origin=opts.origin===undefined?(method==="GET"?undefined:`http://${host}`):opts.origin;
    if(origin) headers.origin=origin;
    const req=httpRequest({hostname:"127.0.0.1",port,path,method,headers},res=>{
      const chunks:Buffer[]=[];
      res.on("data",chunk=>chunks.push(Buffer.from(chunk)));
      res.on("end",()=>{
        const text=Buffer.concat(chunks).toString("utf8");
        let body:any=null;
        try{body=JSON.parse(text);}catch{}
        const setCookie=res.headers["set-cookie"]?.[0];
        resolve({status:res.statusCode??0,body,cookie:opts.cookie??(setCookie?setCookie.split(";")[0]:undefined),text});
      });
    });
    req.on("error",reject);
    if(payload!==undefined) req.write(payload);
    req.end();
  });
}

test("Setup-API: Konto, Wege, Systemcheck, Host-Filter und Persistenz",async t=>{
  const root=mkdtempSync(join(tmpdir(),"spielhafen-setup-"));
  const port=await freePort();
  const base=`http://127.0.0.1:${port}`;
  const password="correct-horse-battery";
  const env={...process.env,PANEL_DATA:root,PANEL_KEY_FILE:join(root,"keys","test.key"),PANEL_PORT:String(port),PANEL_HOST:"127.0.0.1",PANEL_SKIP_NET_CHECKS:"1"};
  const start=()=>spawn(process.execPath,["apps/panel/api/server.ts"],{env,stdio:["ignore","pipe","inherit"]});
  let child=start();
  t.after(async()=>{
    if(child.exitCode===null){child.kill();await once(child,"exit").catch(()=>{});}
    rmSync(root,{recursive:true,force:true,maxRetries:3});
  });
  let out="";
  for await(const chunk of child.stdout!.iterator({destroyOnReturn:false})){
    out+=chunk;
    if(out.includes(base)&&out.includes("Einrichtungscode")) break;
  }
  const code=out.match(/Minuten\): (\w+)/)?.[1];
  assert.ok(code&&code.length===16,"Einrichtungscode im Log");
  const setupFile=join(root,"SETUP-CODE.txt");
  assert.ok(existsSync(setupFile),"SETUP-CODE.txt wird beim Erststart geschrieben");
  const fileText=readFileSync(setupFile,"utf8");
  assert.ok(fileText.includes(`Einrichtungscode: ${code}`));
  assert.ok(fileText.includes(`Link: ${base}/#setup=${code}`));

  // Öffentlicher Status vor der Einrichtung
  let r=await call(port,"/api/auth");
  assert.equal(r.status,200);
  assert.deepEqual(r.body,{setup:true,authenticated:false,onboarded:false});
  r=await call(port,"/api/setup");
  assert.deepEqual(r.body,{required:true,expired:false});
  assert.equal((await call(port,"/api/setup/check")).status,401);
  assert.equal((await call(port,"/api/auth",{host:"evil.example"})).status,403);
  // Docker veröffentlicht oft einen anderen Host-Port als 3000: Loopback bleibt über jeden Port erlaubt.
  assert.equal((await call(port,"/api/auth",{host:`127.0.0.1:${port+1}`})).status,200);
  assert.equal((await call(port,"/api/setup/account",{method:"POST",body:{code,password},origin:"http://evil.example"})).status,403);

  // Konto anlegen: falscher Code, kurzes Passwort, dann korrekt
  r=await call(port,"/api/setup/account",{method:"POST",body:{code:"WRONG",password}});
  assert.equal(r.status,400);
  assert.match(r.body.error,/Einrichtungscode falsch oder abgelaufen/);
  r=await call(port,"/api/setup/account",{method:"POST",body:{code,password:"short"}});
  assert.equal(r.status,400);
  r=await call(port,"/api/setup/account",{method:"POST",body:{code,password}});
  assert.equal(r.status,200);
  assert.equal(r.body.authenticated,true);
  assert.equal(r.body.onboarded,false);
  let cookie=r.cookie;
  assert.ok(cookie?.startsWith("sid="));
  assert.equal(existsSync(setupFile),false,"Setup-Datei wird nach Kontoerstellung entfernt");

  r=await call(port,"/api/auth",{cookie});
  assert.deepEqual(r.body,{setup:false,authenticated:true,onboarded:false});
  r=await call(port,"/api/setup");
  assert.deepEqual(r.body,{required:false,expired:false});

  // Systemcheck: Struktur, lokaler Weg und Zugriffsarten
  r=await call(port,"/api/setup/check?path=local&access=local",{cookie});
  assert.equal(r.status,200);
  assert.equal(r.body.path,"local");
  assert.equal(r.body.detectedAccess,"local");
  assert.equal(r.body.recommendedPath,null,"ohne Netzmessung keine automatische Wegsempfehlung");
  assert.ok(Array.isArray(r.body.missing)&&Array.isArray(r.body.recommended)&&Array.isArray(r.body.ready)&&Array.isArray(r.body.info));
  assert.ok(r.body.ready.some((c:any)=>c.id==="arch"),"x86_64-Host erkennt Architektur");
  assert.ok(r.body.ready.some((c:any)=>c.id==="data"),"Datenordner beschreibbar");
  assert.ok(r.body.info.some((i:any)=>i.id==="connection"&&i.tone==="neutral"));
  assert.ok(r.body.urls.some((u:any)=>u.url===base));
  assert.equal(r.body.currentHost,`127.0.0.1:${port}`);

  r=await call(port,"/api/setup/check?path=local&access=lan",{cookie});
  assert.equal(r.body.access,"lan");
  assert.ok(r.body.urls.some((u:any)=>u.url===base));
  r=await call(port,"/api/setup/check?path=local&access=domain",{cookie});
  assert.ok(r.body.missing.some((c:any)=>c.id==="publicHost"),"Domain-Zugriff ohne Domain meldet fehlende Domain");

  r=await call(port,"/api/setup/check?path=cgnat&access=lan&vpsHost=198.51.100.7&publicHost=panel.example.de",{cookie});
  assert.equal(r.body.path,"cgnat");
  assert.ok(r.body.ready.some((c:any)=>c.id==="vps"),"VPS-IP wird ohne Netzwerk direkt aufgelöst");
  assert.ok(r.body.recommended.some((c:any)=>c.id==="https"),"HTTPS auf dem VPS noch offen");
  r=await call(port,"/api/setup/check?"+new URLSearchParams({path:"cgnat",access:"lan",vpsHost:"kein-gueltiger host"}),{cookie});
  assert.ok(r.body.missing.some((c:any)=>c.id==="vps"),"ungültige VPS-Angabe wird als fehlend behandelt");

  // Profil speichern: Validierung und Erfolg
  assert.equal((await call(port,"/api/setup/profile",{method:"POST",cookie,body:{path:"local",access:"domain"}})).status,400);
  r=await call(port,"/api/setup/profile",{method:"POST",cookie,body:{path:"local",access:"domain",publicHost:"https://panel.example.de"}});
  assert.equal(r.status,400);
  assert.match(r.body.error,/Domain ungültig/);
  r=await call(port,"/api/setup/profile",{method:"POST",cookie,body:{path:"cgnat",access:"lan",vpsHost:"bad host!"}});
  assert.equal(r.status,400);
  assert.match(r.body.error,/VPS-Adresse ungültig/);
  r=await call(port,"/api/setup/profile",{method:"POST",cookie,body:{path:"local",access:"domain",publicHost:"Panel.Example.de"}});
  assert.equal(r.status,200);
  assert.deepEqual(r.body.profile,{...r.body.profile,path:"local",access:"domain",publicHost:"panel.example.de",completed:true});

  r=await call(port,"/api/auth",{cookie});
  assert.deepEqual(r.body,{setup:false,authenticated:true,onboarded:true});
  r=await call(port,"/api/setup/check",{cookie});
  assert.equal(r.body.access,"domain");
  assert.equal(r.body.publicHost,"panel.example.de");
  assert.ok(r.body.urls.some((u:any)=>u.url==="https://panel.example.de"));
  assert.ok(r.body.recommended.some((c:any)=>c.id==="https"));

  // Host- und Origin-Filter: Domain erlaubt, fremde Hosts nicht
  r=await call(port,"/api/setup/profile",{cookie,host:"panel.example.de"});
  assert.equal(r.status,200);
  assert.equal((await call(port,"/api/setup/profile",{cookie,host:"panel.example.de:443"})).status,200);
  assert.equal((await call(port,"/api/setup/profile",{cookie,host:"panel.example.de:8443"})).status,200);
  assert.equal((await call(port,"/api/setup/profile",{cookie,host:"evil.example"})).status,403);
  r=await call(port,"/api/setup/profile",{method:"POST",cookie,host:"panel.example.de",origin:"https://panel.example.de",
    body:{path:"cgnat",access:"lan",vpsHost:"198.51.100.7",publicHost:"panel.example.de"}});
  assert.equal(r.status,200);
  assert.equal(r.body.profile.path,"cgnat");
  assert.equal(r.body.profile.vpsHost,"198.51.100.7");
  assert.equal(r.body.profile.publicHost,"panel.example.de");
  const badOrigin=await call(port,"/api/setup/profile",{method:"POST",cookie,host:"panel.example.de",origin:"https://evil.example",body:{path:"local",access:"local"}});
  assert.equal(badOrigin.status,403);

  // Neustart: Profil bleibt erhalten, kein neuer Einrichtungscode, Onboarding abgeschlossen
  child.kill();
  await once(child,"exit");
  child=start();
  out="";
  for await(const chunk of child.stdout!.iterator({destroyOnReturn:false})){
    out+=chunk;
    if(out.includes(base)) break;
  }
  r=await call(port,"/api/auth");
  assert.deepEqual(r.body,{setup:false,authenticated:false,onboarded:true});
  assert.equal((await call(port,"/api/setup/profile")).status,401);
  r=await call(port,"/api/login",{method:"POST",body:{password}});
  assert.equal(r.status,200);
  cookie=r.cookie;
  r=await call(port,"/api/setup/profile",{cookie});
  assert.equal(r.body.profile.path,"cgnat");
  assert.equal(r.body.profile.access,"lan");
  assert.equal(r.body.profile.vpsHost,"198.51.100.7");
  assert.equal(existsSync(setupFile),false,"kein Setup-Code nach abgeschlossener Einrichtung");
});

test("Setup-API: bestehende Installationen gelten automatisch als eingerichtet",async t=>{
  const root=mkdtempSync(join(tmpdir(),"spielhafen-legacy-"));
  const port=await freePort();
  const base=`http://127.0.0.1:${port}`;
  const password="legacy-password-123";
  const salt=randomBytes(12).toString("hex");
  const digest=argon2Sync("argon2id",{message:password,nonce:salt,memory:65536,passes:3,parallelism:1,tagLength:32}).toString("hex");
  const db=new DatabaseSync(join(root,"panel.db"));
  db.exec("CREATE TABLE settings(k TEXT PRIMARY KEY, v TEXT NOT NULL)");
  db.prepare("INSERT INTO settings VALUES(?,?)").run("admin",JSON.stringify({salt,digest}));
  db.prepare("INSERT INTO settings VALUES(?,?)").run("servers",JSON.stringify([]));
  db.close();
  const env={...process.env,PANEL_DATA:root,PANEL_KEY_FILE:join(root,"keys","test.key"),PANEL_PORT:String(port),PANEL_HOST:"127.0.0.1",PANEL_SKIP_NET_CHECKS:"1"};
  const child=spawn(process.execPath,["apps/panel/api/server.ts"],{env,stdio:["ignore","pipe","inherit"]});
  t.after(async()=>{
    if(child.exitCode===null){child.kill();await once(child,"exit").catch(()=>{});}
    rmSync(root,{recursive:true,force:true,maxRetries:3});
  });
  let out="";
  for await(const chunk of child.stdout!.iterator({destroyOnReturn:false})){
    out+=chunk;
    if(out.includes(base)) break;
  }
  assert.ok(!out.includes("Einrichtungscode"),"bestehende Installation erzeugt keinen Setup-Code");
  assert.equal(existsSync(join(root,"SETUP-CODE.txt")),false);
  let r=await call(port,"/api/auth");
  assert.deepEqual(r.body,{setup:false,authenticated:false,onboarded:true});
  r=await call(port,"/api/login",{method:"POST",body:{password}});
  assert.equal(r.status,200);
  const cookie=r.cookie;
  r=await call(port,"/api/setup/profile",{cookie});
  assert.equal(r.body.profile.completed,true);
  assert.equal(r.body.profile.migrated,true);
  assert.equal(r.body.profile.path,"local");
  assert.equal(r.body.profile.access,"local");
  r=await call(port,"/api/setup/check",{cookie});
  assert.equal(r.status,200);
  assert.equal(r.body.path,"local");
});
