import {test} from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {existsSync,mkdtempSync,readFileSync,readdirSync,rmSync} from "node:fs";
import {createServer} from "node:net";
import {createSocket} from "node:dgram";
import {request as httpRequest} from "node:http";
import {argon2Sync,randomBytes,randomUUID} from "node:crypto";
import {DatabaseSync} from "node:sqlite";
import {tmpdir} from "node:os";
import {join} from "node:path";

async function freePort(preferred=0){
  return new Promise<number>((resolve,reject)=>{
    const server=createServer();
    server.once("error",reject);
    server.listen(preferred,"127.0.0.1",()=>{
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
  const code=readFileSync(join(root,"SETUP-CODE.txt"),"utf8").match(/^Einrichtungscode: (\w+)$/m)?.[1];
  assert.ok(code&&code.length===16&&!out.includes(code),"Code nur in Datei");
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
  assert.ok(r.body.expiresInMs>0&&r.body.expiresInMs<=r.body.ttlMs);
  assert.deepEqual(r.body,{required:true,expired:false,expiresInMs:r.body.expiresInMs,ttlMs:r.body.ttlMs});
  assert.equal((await call(port,"/api/setup/check")).status,401);
  assert.equal((await call(port,"/api/setup/network")).status,401);
  const blocked=await call(port,"/api/auth",{host:"evil.example"});
  assert.equal(blocked.status,403);
  assert.match(blocked.body.hint??"",/erlaubte Adresse/,"403 nennt die Lösung");
  // Docker veröffentlicht oft einen anderen Host-Port als 3000: Loopback bleibt über jeden Port erlaubt.
  assert.equal((await call(port,"/api/auth",{host:`127.0.0.1:${port+1}`})).status,200);
  assert.equal((await call(port,"/api/setup/account",{method:"POST",body:{code,password},origin:"http://evil.example"})).status,403);

  // Konto anlegen: falscher Code, kurzes Passwort, dann korrekt
  r=await call(port,"/api/setup/account",{method:"POST",body:{code:"WRONG",password}});
  assert.equal(r.status,400);
  assert.match(r.body.error,/Einrichtungscode falsch/);
  assert.match(r.body.hint??"",/SETUP-CODE\.txt/,"Fehler enthält einen Lösungshinweis");
  r=await call(port,"/api/setup/account",{method:"POST",body:{code,password:"short"}});
  assert.equal(r.status,400);
  r=await call(port,"/api/setup/code/check",{method:"POST",body:{code}});
  assert.ok(r.body.valid&&!JSON.stringify(r.body).includes(code));
  assert.equal((await call(port,"/api/setup/draft")).status,401);
  r=await call(port,"/api/setup/account",{method:"POST",body:{code,password,language:"de"}});
  assert.equal(r.status,200);
  assert.equal(r.body.authenticated,true);
  assert.equal(r.body.onboarded,false);
  let cookie=r.cookie;
  assert.ok(cookie?.startsWith("sid="));
  assert.equal(existsSync(setupFile),false,"Setup-Datei wird nach Kontoerstellung entfernt");
  const draft={step:"configure",path:"vpn",access:"local",vpnProvider:"zerotier",vpnAddress:"10.0.0.1",publicHost:"",vpsHost:""};
  assert.equal((await call(port,"/api/setup/draft",{method:"POST",cookie,body:{...draft,password}})).status,400);
  assert.equal((await call(port,"/api/setup/draft",{method:"POST",cookie,body:draft})).status,200);
  assert.deepEqual((await call(port,"/api/setup/draft",{cookie})).body.draft,draft);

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
  assert.ok(!r.body.recommended.some((c:any)=>c.id==="https"),"Ohne HTTPS-Auswahl keine Domainprüfung");
  r=await call(port,"/api/setup/check?path=cgnat&access=domain&vpsHost=198.51.100.7&publicHost=panel.example.de",{cookie});
  assert.ok(r.body.recommended.some((c:any)=>c.id==="https"));
  r=await call(port,"/api/setup/check?"+new URLSearchParams({path:"cgnat",access:"lan",vpsHost:"kein-gueltiger host"}),{cookie});
  assert.ok(r.body.missing.some((c:any)=>c.id==="vps"),"ungültige VPS-Angabe wird als fehlend behandelt");

  // Profil speichern: Validierung und Erfolg
  const missingAgent=await call(port,"/api/setup/profile",{method:"POST",cookie,body:{path:"relay",access:"local"}});
  assert.equal(missingAgent.status,400);
  assert.match(missingAgent.body.error,/Relay-Agent/);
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
  assert.equal((await call(port,"/api/setup/draft",{cookie})).body.draft,null);
  const gameDraft={kind:"terraria",variant:"tshock"};
  const postDraft=(body:object)=>call(port,"/api/creation-draft",{method:"POST",cookie,body});
  assert.equal((await call(port,"/api/creation-draft",{method:"POST",body:gameDraft})).status,401);
  const badDraft=await postDraft({...gameDraft,draft:{name:"Test",values:{password}}});
  assert.equal(badDraft.status,400);
  assert(!JSON.stringify(badDraft.body).includes(password));
  assert.equal((await postDraft({...gameDraft,draft:{name:"Test",enabled:["password"]}})).status,200);
  assert.equal((await postDraft({...gameDraft,variant:"vanilla"})).body.draft,null);
  assert.deepEqual((await postDraft(gameDraft)).body.draft.enabled,["password"]);
  assert.equal((await postDraft({...gameDraft,draft:null})).status,200);
  assert.equal((await postDraft(gameDraft)).body.draft,null);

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

  const bundlePath="/api/setup/vps-bundles";
  assert.equal((await call(port,bundlePath)).status,401);
  const gameOwner=randomUUID();
  const gameFixture=new DatabaseSync(join(root,"panel.db"));
  gameFixture.prepare("INSERT INTO settings VALUES(?,?)").run("venice-unleashed",
    JSON.stringify([{owner:gameOwner,name:"VPS-Test",container:"fixture",port:25200}]));
  gameFixture.close();
  r=await call(port,bundlePath,{cookie});
  assert.deepEqual(r.body.profile,{path:"cgnat",vps:"198.51.100.7",domain:"panel.example.de"});
  const gamePorts=r.body.ports.map((entry:{id:string})=>entry.id);
  assert.deepEqual(gamePorts,[`${gameOwner}:25200/udp`,`${gameOwner}:25201/udp`],"RCON bleibt aus der Spielportliste ausgeschlossen");
  const exportBundle=(body:object)=>call(port,bundlePath,{method:"POST",cookie,body});
  assert.equal((await exportBundle({password:"wrong-password",includePanel:true,ports:[]})).status,400);
  r=await exportBundle({password,includePanel:false,ports:[]});
  assert.match(r.body.error,/Mindestens einen Spielport/);
  r=await exportBundle({password,includePanel:true,ports:["unknown-port"]});
  assert.match(r.body.error,/Spielport ist nicht mehr verfügbar/);
  r=await exportBundle({password,includePanel:true,ports:[`${gameOwner}:25202/tcp`]});
  assert.match(r.body.error,/Spielport ist nicht mehr verfügbar/);
  if(process.env.PANEL_OPENSSL){
    r=await exportBundle({password,includePanel:true,ports:gamePorts});
    assert.equal(r.status,200,r.body.error);
    assert.equal(Buffer.from(r.body.vps,"base64")[0],0x1f);
    assert.equal(Buffer.from(r.body.home,"base64")[0],0x1f);
  }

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
  const reset=(confirm:string,pass:string)=>call(port,"/api/setup/reset",{method:"POST",cookie,body:{confirm,password:pass}});
  assert.equal((await reset("",password)).status,400);
  assert.equal((await reset("RESET","wrong")).status,400);
  assert.equal(existsSync(setupFile),false);
  assert.equal((await reset("RESET",password)).status,200);
  assert.equal((await call(port,"/api/setup/profile",{cookie})).status,401);
  assert.deepEqual((await call(port,"/api/auth",{cookie})).body,{setup:true,authenticated:false,onboarded:false});
  assert.ok(!readFileSync(setupFile,"utf8").includes(code));
  const backups=readdirSync(join(root,"maintenance")).filter(f=>f.startsWith("before-reset-"));
  assert.equal(backups.length,1);
  for(const [file,before] of [[join(root,"maintenance",backups[0]),true],[join(root,"panel.db"),false]] as const){
    const snapshot=new DatabaseSync(file,{readOnly:true});
    try{
      const read=snapshot.prepare("SELECT v FROM settings WHERE k=?");
      assert.equal(!!read.get("admin"),before);
      assert.equal(!!read.get("setup"),before);
      assert.equal(JSON.parse(String(read.get("venice-unleashed")?.v))[0].owner,gameOwner);
    }finally{snapshot.close();}
  }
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

test("Setup-API: Code-Refresh, weitere Wege, VPN-/Relay-Geheimnisse und Fix-Hinweise",async t=>{
  const root=mkdtempSync(join(tmpdir(),"spielhafen-setup-more-"));
  const port=await freePort();
  const base=`http://127.0.0.1:${port}`;
  const password="another-strong-password";
  const env={...process.env,PANEL_DATA:root,PANEL_KEY_FILE:join(root,"keys","test.key"),PANEL_PORT:String(port),PANEL_HOST:"127.0.0.1",PANEL_SKIP_NET_CHECKS:"1",PANEL_SETUP_CODE_TTL_MS:"2500",PANEL_SKIP_NETWORK_METRICS:"1"};
  const child=spawn(process.execPath,["apps/panel/api/server.ts"],{env,stdio:["ignore","pipe","inherit"]});
  t.after(async()=>{
    if(child.exitCode===null){child.kill();await once(child,"exit").catch(()=>{});}
    rmSync(root,{recursive:true,force:true,maxRetries:3});
  });
  let out="";
  for await(const chunk of child.stdout!.iterator({destroyOnReturn:false})){
    out+=chunk;
    if(out.includes(base)&&out.includes("Einrichtungscode")) break;
  }
  const firstCode=readFileSync(join(root,"SETUP-CODE.txt"),"utf8").match(/^Einrichtungscode: (\w+)$/m)?.[1];
  assert.ok(firstCode);
  const file=join(root,"SETUP-CODE.txt");
  assert.ok(readFileSync(file,"utf8").includes(`Einrichtungscode: ${firstCode}`));

  // Code läuft nach 2,5 s ab (nur Testkonfiguration) → Refresh erzeugt neuen Code, ohne ihn im Browser zu verraten.
  await new Promise(resolve=>setTimeout(resolve,3000));
  let r=await call(port,"/api/setup");
  assert.deepEqual(r.body,{required:true,expired:true,expiresInMs:0,ttlMs:2500});
  r=await call(port,"/api/setup/code/refresh",{method:"POST",body:{}});
  assert.equal(r.status,200);
  assert.equal(r.body.ok,true);
  assert.equal("code" in r.body,false,"neuer Code wird nicht über die API zurückgegeben");
  const secondCode=readFileSync(file,"utf8").match(/^Einrichtungscode: (\w+)$/m)?.[1];
  assert.ok(secondCode&&secondCode!==firstCode&&secondCode.length===16);
  r=await call(port,"/api/setup/code/refresh",{method:"POST",body:{}});
  assert.equal(r.status,400);
  assert.match(r.body.error,/noch gültig/);
  assert.match(r.body.hint??"",/SETUP-CODE\.txt/);

  r=await call(port,"/api/setup/account",{method:"POST",body:{code:firstCode,password}});
  assert.equal(r.status,400,"alter Code gilt nicht mehr");
  r=await call(port,"/api/setup/account",{method:"POST",body:{code:secondCode,password}});
  assert.equal(r.status,200);
  const cookie=r.cookie;
  assert.ok(cookie?.startsWith("sid="));

  // Live-Übersicht: Host-Werte + Serverzahlen; Node-Kachel nur bei nodebasierter Installation.
  r=await call(port,"/api/overview",{cookie});
  assert.equal(r.status,200);
  assert.ok(r.body.host.cpu.cores>=1);
  assert.ok(r.body.host.memory.totalBytes>0);
  assert.equal(r.body.host.network.available,false,"ohne Netzwerkzähler bleibt network nicht verfügbar");
  assert.equal(typeof r.body.servers.total,"number");
  assert.ok(r.body.disk.totalBytes>0);
  assert.ok(r.body.disk.freeBytes>=0&&r.body.disk.freeBytes<=r.body.disk.totalBytes);
  assert.equal(r.body.servers.total,0);
  assert.equal(r.body.nodes,null,"ohne Node-Flotte keine Node-Kachel");
  assert.equal((await call(port,"/api/overview")).status,401,"Übersicht erfordert Anmeldung");
  // Port-Übersicht: ohne Server nur Panel-Port und leere Summen; erfordert Anmeldung.
  r=await call(port,"/api/ports",{cookie});
  assert.equal(r.status,200);
  assert.deepEqual(r.body.panel,{port,bind:"127.0.0.1",exposure:"local"});
  assert.deepEqual(r.body.summary,{servers:0,ports:0,published:0,conflicts:0,warnings:0});
  assert.deepEqual(r.body.servers,[]);
  assert.equal((await call(port,"/api/ports")).status,401,"Port-Übersicht erfordert Anmeldung");
  const sqlPath="/api/my-servers/minecraft/824b95b6-cbb1-45dc-8d70-00cc36f33102/database";
  assert.equal((await call(port,"/api/databases")).status,401);
  assert.deepEqual((await call(port,"/api/databases",{cookie})).body,{list:[]});
  assert.equal((await call(port,sqlPath+"/tables")).status,401);
  assert.equal((await call(port,sqlPath+"/export")).status,401);
  assert.equal((await call(port,sqlPath.replace("/database","/extensions?name=test.jar"),{method:"POST",body:{}})).status,401);
  assert.equal((await call(port,sqlPath)).status,401);
  assert.equal((await call(port,sqlPath,{cookie})).status,400,"Fremde Server-ID zurückweisen");
  // Netzwerk-Aufschlüsselung: Host-Wert + Container-Liste (leer, wenn nichts läuft) bzw. klarer Hinweis ohne Docker.
  r=await call(port,"/api/overview/network",{cookie});
  assert.equal(r.status,200);
  assert.equal(typeof r.body.host,"object");
  assert.equal(typeof r.body.dockerReachable,"boolean");
  assert.ok(Array.isArray(r.body.containers));
  if(r.body.dockerReachable){
    assert.ok(r.body.containers.every((c:any)=>typeof c.name==="string"&&typeof c.kind==="string"&&"rxBytesPerSec" in c&&"txBytesPerSec" in c));
  }else assert.match(r.body.error??"",/Docker/);
  assert.equal((await call(port,"/api/overview/network")).status,401);

  // Privates VPN: Provider + Adresse speichern, Host-Filter erlaubt die VPN-Adresse, URL erscheint.
  r=await call(port,"/api/setup/profile",{method:"POST",cookie,body:{path:"vpn",access:"local",vpnProvider:"tailscale",vpnAddress:"100.64.0.5"}});
  assert.equal(r.status,200);
  assert.equal(r.body.profile.details.vpnProvider,"tailscale");
  assert.equal(r.body.profile.details.vpnAddress,"100.64.0.5");
  r=await call(port,"/api/setup/profile",{method:"POST",cookie,body:{path:"vpn",access:"local",vpnProvider:"tailscale",vpnAddress:"keine-ip"}});
  assert.equal(r.status,400);
  assert.match(r.body.error,/VPN-Adresse ungültig/);
  assert.match(r.body.hint??"",/100\.64\.0\.5/);
  r=await call(port,"/api/setup/check",{cookie});
  assert.equal(r.status,200);
  assert.equal(r.body.path,"vpn");
  assert.equal(r.body.vpnAddress,"100.64.0.5");
  assert.ok(r.body.ready.some((c:any)=>c.id==="vpnAddress"),"VPN-Adresse gilt als erfüllt");
  assert.ok(!r.body.urls.some((u:any)=>u.kind==="vpn"));
  assert.equal((await call(port,"/api/setup/profile",{cookie,host:"100.64.0.5:3000"})).status,403);
  assert.equal((await call(port,"/api/setup/profile",{method:"POST",cookie,body:{path:"vpn",access:"local",vpnPanel:true,vpnProvider:"tailscale",vpnAddress:"100.64.0.5"}})).status,200);
  r=await call(port,"/api/setup/check",{cookie});
  assert.ok(r.body.urls.some((u:any)=>u.kind==="vpn"&&u.url===`http://100.64.0.5:${port}`));
  assert.equal((await call(port,"/api/setup/profile",{cookie,host:"100.64.0.5:3000"})).status,200,"VPN-Adresse ist als Host erlaubt");
  assert.equal((await call(port,"/api/setup/profile",{method:"POST",cookie,host:"100.64.0.5:3000",body:{path:"vpn",access:"local",vpnPanel:false}})).status,400);
  const snapshot=await call(port,"/api/setup/network",{cookie});
  assert.equal(snapshot.status,200);
  assert.equal(snapshot.body.profile.details.vpnPanel,true);
  assert.equal(snapshot.body.servers.total,0);
  assert.equal(snapshot.body.panel.port,port);
  assert.equal(snapshot.body.targets,0);
  assert.doesNotMatch(JSON.stringify(snapshot.body),/password|agentSecret|authKey|logs/i);
  assert.equal((await call(port,"/api/setup/profile",{cookie,host:"100.64.0.6:3000"})).status,403);

  // VPN-Status und Tailscale-Validierung (ohne Containerstart).
  r=await call(port,"/api/vpn/status",{cookie});
  assert.equal(r.status,200);
  assert.equal(typeof r.body.tailscale.keyStored,"boolean");
  assert.equal(typeof r.body.zerotier.automatic,"boolean");
  r=await call(port,"/api/vpn/tailscale/connect",{method:"POST",cookie,body:{}});
  assert.equal(r.status,400);
  assert.match(r.body.error,/Auth-Key/);
  r=await call(port,"/api/vpn/tailscale/connect",{method:"POST",cookie,body:{authKey:"abc"}});
  assert.equal(r.status,400);
  assert.match(r.body.error,/Auth-Key ungültig/);

  // Relay-Host (playit.gg): Secret verschlüsselt speichern, Check spiegelt Secret + Agent-Status.
  r=await call(port,"/api/setup/profile",{method:"POST",cookie,body:{path:"relay",access:"local"}});
  assert.equal(r.status,400);
  r=await call(port,"/api/setup/check?path=relay&access=local",{cookie});
  assert.ok(r.body.recommended.some((c:any)=>c.id==="relaySecret"));
  r=await call(port,"/api/setup/relay-secret",{method:"POST",cookie,body:{secret:"short"}});
  assert.equal(r.status,400);
  assert.match(r.body.error,/Agent-Secret ungültig/);
  r=await call(port,"/api/setup/relay-secret",{method:"POST",cookie,body:{secret:"playit-test-secret-1234"}});
  assert.equal(r.status,200);
  assert.equal(r.body.secretStored,true);
  r=await call(port,"/api/setup/profile",{cookie});
  assert.equal(r.body.relaySecretStored,true);
  assert.ok(!JSON.stringify(r.body).includes("playit-test-secret-1234"),"Secret wird nie zurückgegeben");
  r=await call(port,"/api/setup/check?path=relay&access=local",{cookie});
  assert.ok(r.body.ready.some((c:any)=>c.id==="relaySecret"));
  r=await call(port,"/api/relay/status",{cookie});
  assert.equal(r.status,200);
  assert.equal(r.body.secretStored,true);
  assert.equal(typeof r.body.logs,"string");
  const relayLogs=JSON.stringify(r.body);
  assert.ok(!relayLogs.includes("playit-test-secret-1234"),"Status enthält kein Secret");
  r=await call(port,"/api/relay/stop",{method:"POST",cookie,body:{}});
  assert.equal(r.status,200);

  // Weitere Wege: Server, eigene IPv4, Node-Flotte.
  r=await call(port,"/api/setup/profile",{method:"POST",cookie,body:{path:"server",access:"lan",vpsHost:"198.51.100.7"}});
  assert.equal(r.status,200);
  r=await call(port,"/api/setup/check",{cookie});
  assert.equal(r.body.path,"server");
  assert.ok(r.body.ready.some((c:any)=>c.id==="vps"&&c.title==="Server-Adresse aufgelöst"));
  assert.ok(r.body.recommended.some((c:any)=>c.id==="domain"));
  assert.ok(!r.body.missing.some((c:any)=>c.id==="docker"),"Server-Weg verlangt kein lokales Docker");
  assert.ok(r.body.ready.every((c:any)=>c.id!=="docker"));

  r=await call(port,"/api/setup/profile",{method:"POST",cookie,body:{path:"ipv4",access:"local"}});
  assert.equal(r.status,200);
  r=await call(port,"/api/setup/check",{cookie});
  assert.equal(r.body.path,"ipv4");
  assert.ok(r.body.recommended.some((c:any)=>c.id==="publicIpv4"),"ohne Netzmessung Empfehlung zur öffentlichen IPv4");

  r=await call(port,"/api/setup/profile",{method:"POST",cookie,body:{path:"fleet",access:"local"}});
  assert.equal(r.status,200);
  r=await call(port,"/api/setup/check",{cookie});
  assert.equal(r.body.path,"fleet");
  const fleetInfo=r.body.info.find((i:any)=>i.id==="fleet");
  assert.equal(fleetInfo?.tone,"warn");
  assert.match(fleetInfo?.detail??"",/Einmalcode/);
  assert.ok(!r.body.ready.some((c:any)=>c.id==="docker"));
  assert.ok(!r.body.actions.startDocker);
  assert.equal((await call(port,"/api/relay/targets",{method:"POST",cookie,body:{id:"admin",address:"example.org:3000"}})).status,400);
  assert.ok(!r.body.missing.some((c:any)=>c.id==="docker"));
  r=await call(port,"/api/overview",{cookie});
  assert.equal(r.status,200);
  assert.deepEqual(r.body.nodes,{count:0,online:0},"Node-Flotte zeigt Node-Anzahl (0, in Vorbereitung)");
  assert.equal((await call(port,"/api/nodes")).status,401);
  assert.equal((await call(port,"/api/nodes/install")).status,401);
  const installer=await call(port,"/api/nodes/install",{cookie});
  assert.equal(installer.status,200);
  assert.match(installer.text,/restart: unless-stopped/);
  assert.match(installer.text,/read_only: true/);
  assert.doesNotMatch(installer.text,/docker\.sock|privileged: true/);
  assert.match((await call(port,"/api/nodes/agent",{cookie})).text,/Pairing code/);
  const invite=await call(port,"/api/nodes",{method:"POST",cookie,body:{action:"invite",name:"Test",password}});
  assert.equal(invite.status,200);
  const agent=spawn(process.execPath,["packages/system/spielhafen-agent.mjs",base],
    {env:{...env,HOME:root,USERPROFILE:root},stdio:["pipe","pipe","inherit"]});
  try{
    const paired=new Promise<void>((resolve,reject)=>{
      agent.stdout.on("data",chunk=>{if(String(chunk).includes("Paired."))resolve();});
      agent.once("exit",()=>reject(Error("Pairing failed")));
    });
    agent.stdin.end(invite.body.code+"\n");
    await Promise.race([paired,new Promise((_,reject)=>setTimeout(()=>reject(Error("Pairing timeout")),10000).unref())]);
  }finally{if(agent.exitCode===null){agent.kill();await once(agent,"exit");}}
  const {key}=JSON.parse(readFileSync(join(root,".spielhafen","agent.json"),"utf8"));
  const report=(key:string,code?:string)=>call(port,"/api/agent/report",{method:"POST",body:{key,code,platform:"linux",cores:1,memory:100,free:50}});
  assert.equal((await report(randomBytes(32).toString("hex"),invite.body.code)).status,403);
  assert.equal((await report(key)).status,200);
  const list=await call(port,"/api/nodes",{cookie});
  assert.equal(list.body[0].online,true);
  assert.ok(!list.text.includes(key)&&!list.text.includes("digest"));
  assert.deepEqual((await call(port,"/api/overview",{cookie})).body.nodes,{count:1,online:1});
  assert.equal((await call(port,"/api/nodes",{method:"POST",cookie,body:{action:"remove",password,id:list.body[0].id}})).status,200);
  assert.equal((await report(key)).status,403);

  const plan=(await import("../packages/templates/server-kits.ts")).makeKit("hytale",{});
  const htmlLanguage=async()=> (await (await fetch(`http://127.0.0.1:${port}/`)).text()).match(/<html lang="(\w+)"/)?.[1];
  assert.equal(await htmlLanguage(),"en");
  assert.equal((await call(port,"/api/language",{method:"POST",body:{language:"de"}})).status,401);
  const language=(language:string)=>call(port,"/api/language",{method:"POST",cookie,body:{language}});
  assert.equal((await language("fr")).status,400);
  assert.equal((await language("de")).status,200);
  assert.equal(await htmlLanguage(),"de");
  assert.equal((await language("en")).status,200);
  assert.equal(await htmlLanguage(),"en");
  assert.equal((await call(port,"/api/plans")).status,401);
  const savePlan=(body:object)=>call(port,"/api/plans",{method:"POST",cookie,body});
  assert.equal((await savePlan({action:"save",plan:{...plan,volume:"/"}})).status,400);
  const saved=await savePlan({action:"save",plan});
  assert.equal(saved.status,200);
  const planId=saved.body[0].id;
  assert.equal((await savePlan({action:"save",plan,id:planId,kind:"dayz"})).status,400);
  assert.equal((await savePlan({action:"save",plan,id:planId,kind:"hytale"})).body[0].integration,"hytale");
  for(const id of ["tf2","garrys-mod","dont-starve-together","hytale","dayz","arma-3","ark-survival-ascended","space-engineers"]){
    const info=await call(port,`/api/game/${id}`,{cookie});
    assert.equal(info.status,200,id);
    assert.ok(info.body.template.options.length,id);
    assert.equal(info.body.template.requiresToken,["tf2","garrys-mod","dont-starve-together","hytale"].includes(id));
  }
  assert.equal((await call(port,"/api/game/space-engineers",{cookie,method:"POST",body:{action:"prepare",port:27016,exposure:"local"}})).status,400);
  assert.deepEqual((await call(port,"/api/plans",{cookie})).body[0].plan,plan);
  assert.equal((await savePlan({action:"save",plan})).status,400);
  assert.equal((await savePlan({action:"save",id:planId,plan:{...plan,ram:12}})).body[0].plan.ram,12);
  const checked=await call(port,"/api/plans/check",{method:"POST",cookie,body:[{port,protocol:"tcp"}]});
  assert.equal(checked.body[0].conflict.type,"panel");
  assert.deepEqual((await savePlan({action:"delete",id:planId})).body,[]);
  // Automatische Portprüfung: frei, belegt (Prozess), Panel-Port, Bereich, Validierung.
  for(const [brand,mime] of [["terraria-tshock","image/png"],["software","image/svg+xml"]]){
    const cover=await fetch(`http://127.0.0.1:${port}/brands/${brand}`,{headers:{cookie:cookie!}});
    assert.equal(cover.status,200,brand);
    assert.equal(cover.headers.get("content-type")?.split(";")[0],mime);
    assert.ok((await cover.arrayBuffer()).byteLength>1000);
  }
  // Windows reserves different ranges for UDP and TCP. Verify both before the API test.
  let freeTestPort=0;
  for(let i=0;i<32&&!freeTestPort;i++){
    const udp=createSocket("udp4");
    try{
      // Windows can allocate consecutive TCP ports inside a UDP exclusion range.
      const candidate=15000+Math.floor(Math.random()*30000);
      udp.bind(candidate,"127.0.0.1");
      await once(udp,"listening");
      freeTestPort=await freePort(candidate);
    }catch(error){
      if(!["EACCES","EADDRINUSE"].includes((error as NodeJS.ErrnoException).code??""))throw error;
    }finally{udp.close();}
  }
  assert.ok(freeTestPort,"Kein gemeinsamer TCP-/UDP-Testport verfügbar");
  r=await call(port,"/api/port-check",{method:"POST",cookie,body:{kind:"terraria",port:freeTestPort}});
  assert.equal(r.status,200);
  assert.equal(r.body.ok,true);
  assert.equal(r.body.code,"free");
  assert.equal(r.body.message,`${freeTestPort} ist frei (TCP).`);
  r=await call(port,"/api/port-check",{method:"POST",cookie,body:{kind:"fivem",port:freeTestPort}});
  assert.equal(r.body.ok,true,"fivem prüft TCP und UDP auf demselben Port");
  assert.equal(r.body.message,`${freeTestPort} ist frei (TCP/UDP).`);

  // Ein gespeicherter Satisfactory-Server belegt auch den TCP-Port direkt darüber.
  const fixture=new DatabaseSync(join(root,"panel.db"));
  const setGames=fixture.prepare("INSERT OR REPLACE INTO settings VALUES(?,?)");
  try{
    setGames.run("satisfactory",JSON.stringify([{owner:"test",name:"Welt 1",port:7777}]));
    const check=(kind:string,base:number,auto:boolean)=>call(port,"/api/port-check",{method:"POST",cookie,body:{kind,port:base,auto}});
    const manual=await check("satisfactory",7777,false);
    assert.equal(manual.body.ok,false);
    assert.equal(manual.body.port,7777);
    const suggested=await check("satisfactory",7777,true);
    assert.equal(suggested.body.ok,true);
    assert.ok(suggested.body.port>=7779);
    assert.deepEqual(suggested.body.replaced,{port:7777,reason:manual.body.message});
    assert.equal(suggested.body.ports[2].port,suggested.body.port+1);
    assert.equal((await check("satisfactory",suggested.body.port,true)).body.port,suggested.body.port);
    setGames.run("satisfactory",JSON.stringify([{owner:"test",name:"Welt 1",port:65534}]));
    assert.equal((await check("satisfactory",65534,true)).body.ok,false);
    setGames.run("satisfactory",JSON.stringify([{owner:"test",name:"Welt 1",port:freeTestPort-2}]));
    const single=await check("terraria",freeTestPort-1,true);
    assert.equal(single.body.port,freeTestPort);
  }finally{
    fixture.prepare("DELETE FROM settings WHERE k=?").run("satisfactory");
    fixture.close();
  }

  const blocker=createServer();
  await new Promise<void>(resolve=>blocker.listen(0,"0.0.0.0",()=>resolve()));
  const busyPort=(blocker.address() as any).port;
  try{
    r=await call(port,"/api/port-check",{method:"POST",cookie,body:{kind:"terraria",port:busyPort}});
    assert.equal(r.status,200);
    assert.equal(r.body.ok,false);
    assert.equal(r.body.code,"host_conflict");
    assert.equal(r.body.conflict?.type,"process");
    assert.equal(r.body.message,`${busyPort} ist nicht frei: Ein anderes Programm oder ein Container belegt TCP ${busyPort} auf diesem Rechner.`);
    r=await call(port,"/api/port-check",{method:"POST",cookie,body:{kind:"satisfactory",port:busyPort-1}});
    assert.equal(r.body.ok,false);
    assert.deepEqual(r.body.ports,[{port:busyPort-1,protocol:"tcp"},{port:busyPort-1,protocol:"udp"},{port:busyPort,protocol:"tcp"}]);
    assert.equal(r.body.definitions[2].container,8888);
    assert.ok(r.body.conflicts.some((c:any)=>c.port===busyPort&&c.protocol==="tcp"));
    r=await call(port,"/api/game/satisfactory",{method:"POST",cookie,body:{action:"prepare",port:busyPort-1,exposure:"local"}});
    assert.equal(r.status,400);
    assert.match(r.body.error,new RegExp(`${busyPort}`));
  }finally{ await new Promise<void>(resolve=>blocker.close(()=>resolve())); }

  r=await call(port,"/api/port-check",{method:"POST",cookie,body:{kind:"minecraft",port}});
  assert.equal(r.status,200);
  assert.equal(r.body.ok,false);
  assert.equal(r.body.conflict?.type,"panel");
  assert.equal(r.body.message,`${port} ist nicht frei: Das Spielhafen-Panel selbst nutzt TCP ${port}.`);

  r=await call(port,"/api/port-check",{method:"POST",cookie,body:{kind:"venice-unleashed",port:65535}});
  assert.equal(r.status,200);
  assert.equal(r.body.ok,false);
  assert.equal(r.body.code,"range");
  assert.match(r.body.message,/zu hoch/);

  assert.equal((await call(port,"/api/port-check",{method:"POST",cookie,body:{kind:"unbekannt",port:25565}})).status,400);
  assert.equal((await call(port,"/api/port-check",{method:"POST",body:{kind:"terraria",port:freeTestPort}})).status,401);

  // Reparatur-Aktion: ungültige Aktion wird verständlich abgelehnt; läuft Docker, meldet start-docker „läuft bereits“.
  r=await call(port,"/api/system/fix",{method:"POST",cookie,body:{action:"format-disk"}});
  assert.equal(r.status,400);
  assert.match(r.body.error,/Eingaben unvollständig oder ungültig/);
  assert.match(r.body.hint??"",/Eingaben prüfen/);
  r=await call(port,"/api/setup/check",{cookie});
  if(r.body.ready.some((c:any)=>c.id==="docker")){
    r=await call(port,"/api/system/fix",{method:"POST",cookie,body:{action:"start-docker"}});
    assert.equal(r.status,200);
    assert.equal(r.body.alreadyRunning,true);
  }
});
