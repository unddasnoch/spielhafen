import {test} from "node:test";
import assert from "node:assert/strict";
import {execFile,spawn,type ChildProcess} from "node:child_process";
import {once} from "node:events";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {createServer} from "node:net";
import {request as httpRequest} from "node:http";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {randomUUID} from "node:crypto";
import {DatabaseSync} from "node:sqlite";
import {promisify} from "node:util";
import {totpCode} from "../packages/auth/totp.ts";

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
interface CallOptions{method?:string;body?:unknown;cookie?:string;userAgent?:string}
interface CallResult{status:number;body:any;cookie?:string;setCookie?:string;retryAfter?:string}
function call(port:number,path:string,opts:CallOptions={}):Promise<CallResult>{
  return new Promise((resolve,reject)=>{
    const payload=opts.body===undefined?undefined:JSON.stringify(opts.body);
    const host=`127.0.0.1:${port}`;
    const headers:Record<string,string>={host};
    if(payload!==undefined){headers["content-type"]="application/json";headers["content-length"]=String(Buffer.byteLength(payload));}
    if(opts.cookie)headers.cookie=opts.cookie;
    if(opts.userAgent)headers["user-agent"]=opts.userAgent;
    const method=opts.method??(payload===undefined?"GET":"POST");
    if(method!=="GET")headers.origin=`http://${host}`;
    const req=httpRequest({hostname:"127.0.0.1",port,path,method,headers},res=>{
      const chunks:Buffer[]=[];
      res.on("data",chunk=>chunks.push(Buffer.from(chunk)));
      res.on("end",()=>{
        const text=Buffer.concat(chunks).toString("utf8");
        let body:any=null;
        try{body=JSON.parse(text);}catch{}
        const setCookieRaw=res.headers["set-cookie"]?.[0];
        const setCookie=setCookieRaw?setCookieRaw.split(";")[0]:undefined;
        resolve({
          status:res.statusCode??0,body,setCookie,
          cookie:opts.cookie??setCookie,
          retryAfter:typeof res.headers["retry-after"]==="string"?res.headers["retry-after"]:undefined,
        });
      });
    });
    req.on("error",reject);
    if(payload!==undefined)req.write(payload);
    req.end();
  });
}

test("Auth-API: Zweiter Faktor, Sitzungen, Passwortwechsel und persistente Anmelde-Bremse",async t=>{
  const root=mkdtempSync(join(tmpdir(),"spielhafen-auth-"));
  const port=await freePort();
  const base=`http://127.0.0.1:${port}`;
  const password="correct-horse-battery";
  const newPassword="brand-new-strong-passphrase";
  const env={...process.env,PANEL_DATA:root,PANEL_KEY_FILE:join(root,"keys","test.key"),PANEL_PORT:String(port),PANEL_HOST:"127.0.0.1",PANEL_SKIP_NET_CHECKS:"1",PANEL_SKIP_NETWORK_METRICS:"1"};
  const start=()=>spawn(process.execPath,["apps/panel/api/server.ts"],{env,stdio:["ignore","pipe","inherit"]});
  let child:ChildProcess=start();
  const stop=async()=>{if(child.exitCode===null){child.kill();await once(child,"exit").catch(()=>{});}};
  t.after(async()=>{await stop();rmSync(root,{recursive:true,force:true,maxRetries:3});});
  let out="";
  for await(const chunk of child.stdout!.iterator({destroyOnReturn:false})){
    out+=chunk;
    if(out.includes(base)&&out.includes("Einrichtungscode")) break;
  }
  const code=readFileSync(join(root,"SETUP-CODE.txt"),"utf8").match(/^Einrichtungscode: (\w+)$/m)?.[1];
  assert.ok(code&&!out.includes(code));

  // Konto anlegen
  let r=await call(port,"/api/setup/account",{body:{code,password},userAgent:"SetupBrowser/1.0"});
  assert.equal(r.status,200);
  let cookie=r.cookie!;
  assert.ok(cookie.startsWith("sid="));
  r=await call(port,"/api/account");
  assert.equal(r.status,401,"Kontodaten brauchen Anmeldung");
  r=await call(port,"/api/account",{cookie});
  assert.equal(r.status,200);
  assert.equal(r.body.twoFactorEnabled,false);
  assert.equal(r.body.recoveryCodesRemaining,0);
  assert.equal(r.body.sessions.length,1);
  assert.equal(r.body.sessions[0].current,true);
  assert.equal(r.body.sessions[0].ip,"127.0.0.1");
  assert.match(r.body.sessions[0].userAgent,/SetupBrowser/);
  const firstSessionId=r.body.currentSessionId;

  // Zweite Sitzung von einem anderen Gerät; beide bleiben aktiv.
  r=await call(port,"/api/login",{body:{password},userAgent:"SecondDevice/2.0"});
  assert.equal(r.status,200);
  assert.equal(r.body.ok,true);
  const secondCookie=r.cookie!;
  r=await call(port,"/api/account",{cookie});
  assert.equal(r.body.sessions.length,2);
  const second=r.body.sessions.find((s:any)=>!s.current);
  assert.ok(second,"zweite Sitzung sichtbar");
  assert.match(second.userAgent,/SecondDevice/);
  assert.equal(second.current,false);
  assert.equal((await call(port,"/api/account",{cookie:secondCookie})).body.currentSessionId,second.id);

  // Sitzung einzeln widerrufen
  r=await call(port,"/api/account/sessions/revoke",{cookie,body:{id:second.id}});
  assert.equal(r.status,200);
  assert.equal(r.body.currentRevoked,false);
  assert.equal((await call(port,"/api/account",{cookie:secondCookie})).status,401,"widerrufene Sitzung ist ungültig");
  r=await call(port,"/api/account",{cookie});
  assert.equal(r.body.sessions.length,1);
  assert.equal(r.body.currentSessionId,firstSessionId);
  r=await call(port,"/api/account/sessions/revoke",{cookie,body:{id:"does-not-exist"}});
  assert.equal(r.status,400);
  assert.match(r.body.error,/Sitzung nicht gefunden/);

  // Passwortwechsel: falsches aktuelles Passwort, gleiches Passwort, dann gültig
  r=await call(port,"/api/account/password",{cookie,body:{currentPassword:"wrong-password-123",newPassword}});
  assert.equal(r.status,400);
  assert.match(r.body.error,/Aktuelles Passwort falsch/);
  r=await call(port,"/api/account/password",{cookie,body:{currentPassword:password,newPassword:password}});
  assert.equal(r.status,400);
  assert.match(r.body.error,/identisch/);
  // Dritte Sitzung anlegen, damit der Widerruf aller anderen Sitzungen prüfbar ist.
  r=await call(port,"/api/login",{body:{password},userAgent:"ThirdDevice/3.0"});
  assert.equal(r.status,200);
  const thirdCookie=r.cookie!;
  r=await call(port,"/api/account/password",{cookie,body:{currentPassword:password,newPassword}});
  assert.equal(r.status,200);
  const rotated=r.setCookie!;
  assert.ok(rotated?.startsWith("sid=")&&rotated!==cookie,"Passwortwechsel stellt ein neues Sitzungs-Cookie aus");
  assert.equal((await call(port,"/api/account",{cookie})).status,401,"altes Cookie ist ungültig");
  assert.equal((await call(port,"/api/account",{cookie:thirdCookie})).status,401,"andere Sitzungen sind abgemeldet");
  r=await call(port,"/api/account",{cookie:rotated});
  assert.equal(r.status,200);
  assert.equal(r.body.sessions.length,1,"nur die aktuelle Sitzung bleibt");
  assert.equal(typeof r.body.passwordChangedAt,"number");
  cookie=rotated;
  r=await call(port,"/api/login",{body:{password}});
  assert.equal(r.status,400,"altes Passwort gilt nicht mehr");
  r=await call(port,"/api/login",{body:{password:newPassword},userAgent:"FourthDevice/4.0"});
  assert.equal(r.status,200,"neues Passwort funktioniert");
  cookie=r.cookie!;

  // Zwei-Faktor einrichten
  r=await call(port,"/api/account/2fa/setup",{cookie,body:{password:"wrong-password-123"}});
  assert.equal(r.status,400);
  assert.match(r.body.error,/Aktuelles Passwort falsch/);
  r=await call(port,"/api/account/2fa/setup",{cookie,body:{password:newPassword}});
  assert.equal(r.status,200);
  const secret=String(r.body.secret);
  assert.match(secret,/^[A-Z2-7]{32}$/);
  assert.match(r.body.formatted,/^[A-Z2-7]{4} [A-Z2-7]{4} /);
  assert.ok(String(r.body.otpauth).startsWith("otpauth://totp/Spielhafen:admin?secret="));
  assert.equal((await call(port,"/api/account",{cookie})).body.twoFactorEnabled,false,"erst nach Bestätigung aktiv");
  r=await call(port,"/api/account/2fa/enable",{cookie,body:{code:"000000"}});
  assert.equal(r.status,400);
  assert.match(r.body.error,/Code ungültig/);
  r=await call(port,"/api/account/2fa/enable",{cookie,body:{code:totpCode(secret)}});
  assert.equal(r.status,200);
  const recovery:string[]=r.body.recoveryCodes;
  assert.equal(recovery.length,10);
  assert.equal(new Set(recovery).size,10);
  for(const item of recovery)assert.match(item,/^[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}$/);
  r=await call(port,"/api/account",{cookie});
  assert.equal(r.body.twoFactorEnabled,true);
  assert.equal(r.body.recoveryCodesRemaining,10);
  r=await call(port,"/api/account/2fa/setup",{cookie,body:{password:newPassword}});
  assert.equal(r.status,400);
  assert.match(r.body.error,/bereits aktiv/);

  // Anmeldung mit Passwort liefert nur eine Challenge, noch kein Sitzungs-Cookie.
  r=await call(port,"/api/login",{body:{password:newPassword},userAgent:"TwoFactorDevice/5.0"});
  assert.equal(r.status,200);
  assert.equal(r.body.twoFactorRequired,true);
  assert.equal(r.body.ok,false);
  assert.equal(r.setCookie,undefined,"ohne zweiten Faktor kein Sitzungs-Cookie");
  const challenge=String(r.body.challenge);
  assert.ok(challenge.length>=32);
  r=await call(port,"/api/login/2fa",{body:{challenge,code:"000000"}});
  assert.equal(r.status,400,"falscher Code wird abgelehnt");
  assert.match(r.body.error,/Code ungültig/);
  r=await call(port,"/api/login/2fa",{body:{challenge,code:recovery[0]}});
  assert.equal(r.status,200,"Wiederherstellungscode wird als zweiter Faktor akzeptiert");
  assert.equal(r.body.recoveryCodeUsed,true,"dieselbe Challenge bleibt nach Fehlversuch nutzbar");
  const recoveryCookie=r.cookie!;
  assert.equal((await call(port,"/api/account",{cookie:recoveryCookie})).body.recoveryCodesRemaining,9);
  // Derselbe Wiederherstellungscode funktioniert kein zweites Mal.
  r=await call(port,"/api/login",{body:{password:newPassword}});
  assert.equal(r.status,200);
  r=await call(port,"/api/login/2fa",{body:{challenge:String(r.body.challenge),code:recovery[0]}});
  assert.equal(r.status,400);
  assert.match(r.body.error,/Code ungültig/);
  // TOTP-Code aus dem nächsten Zeitschritt (aktueller Schritt wurde beim Einrichten verbraucht).
  r=await call(port,"/api/login",{body:{password:newPassword},userAgent:"TotpDevice/6.0"});
  const totpChallenge=String(r.body.challenge);
  const freshTotp=totpCode(secret,Date.now()+30_000);
  r=await call(port,"/api/login/2fa",{body:{challenge:totpChallenge,code:freshTotp}});
  assert.equal(r.status,200,"gültiger TOTP-Code meldet an");
  assert.equal(r.body.recoveryCodeUsed,false);
  const totpCookie=r.cookie!;
  // Derselbe TOTP-Code ist eine Wiederholung und wird abgelehnt.
  r=await call(port,"/api/login",{body:{password:newPassword}});
  r=await call(port,"/api/login/2fa",{body:{challenge:String(r.body.challenge),code:freshTotp}});
  assert.equal(r.status,400);
  assert.match(r.body.error,/Code ungültig/);
  // Unbekannte Challenge wird abgelehnt.
  r=await call(port,"/api/login/2fa",{body:{challenge:"f".repeat(48),code:"123456"}});
  assert.equal(r.status,400);
  assert.match(r.body.error,/abgelaufen/);

  // Wiederherstellungscodes neu erzeugen: alte werden ungültig
  r=await call(port,"/api/account/2fa/recovery",{cookie:totpCookie,body:{password:newPassword}});
  assert.equal(r.status,200);
  const regenerated:string[]=r.body.recoveryCodes;
  assert.equal(regenerated.length,10);
  assert.notDeepEqual(regenerated,recovery);
  assert.equal((await call(port,"/api/account",{cookie:totpCookie})).body.recoveryCodesRemaining,10);
  // Deaktivieren: falsches Passwort, alter Code, dann korrekt mit neuem Code
  r=await call(port,"/api/account/2fa/disable",{cookie:totpCookie,body:{password:"wrong-password-123",code:regenerated[0]}});
  assert.equal(r.status,400);
  r=await call(port,"/api/account/2fa/disable",{cookie:totpCookie,body:{password:newPassword,code:recovery[1]}});
  assert.equal(r.status,400,"alter Wiederherstellungscode ist ungültig");
  r=await call(port,"/api/account/2fa/disable",{cookie:totpCookie,body:{password:newPassword,code:regenerated[0]}});
  assert.equal(r.status,200);
  r=await call(port,"/api/account",{cookie:totpCookie});
  assert.equal(r.body.twoFactorEnabled,false);
  assert.equal(r.body.recoveryCodesRemaining,0);
  r=await call(port,"/api/login",{body:{password:newPassword},userAgent:"AfterDisable/7.0"});
  assert.equal(r.status,200);
  assert.equal(r.body.ok,true);
  assert.equal(r.body.twoFactorRequired,undefined);
  const afterDisableCookie=r.cookie!;

  // Anmelde-Bremse: fünf Fehlversuche sperren den sechsten Versuch, auch mit richtigem Passwort.
  for(let i=0;i<5;i++){
    r=await call(port,"/api/login",{body:{password:"wrong-password-123"}});
    assert.equal(r.status,400,`Fehlversuch ${i+1}`);
    assert.match(r.body.error,/Passwort falsch/);
  }
  r=await call(port,"/api/login",{body:{password:"wrong-password-123"}});
  assert.equal(r.status,429,"sechster Versuch ist gesperrt");
  assert.match(r.body.error,/Zu viele Versuche/);
  assert.ok(Number(r.body.retryAfterSeconds)>=1);
  assert.ok(Number(r.retryAfter)>=1,"Retry-After-Header gesetzt");
  r=await call(port,"/api/login",{body:{password:newPassword}});
  assert.equal(r.status,429,"Sperre gilt auch für das richtige Passwort");

  // Neustart: Sitzungen bleiben gültig, die Sperre bleibt bestehen (persistent in SQLite).
  await stop();
  child=start();
  out="";
  for await(const chunk of child.stdout!.iterator({destroyOnReturn:false})){
    out+=chunk;
    if(out.includes(base)) break;
  }
  r=await call(port,"/api/account",{cookie:afterDisableCookie});
  assert.equal(r.status,200,"Sitzung überlebt Panel-Neustart");
  assert.equal(r.body.twoFactorEnabled,false);
  r=await call(port,"/api/login",{body:{password:newPassword}});
  assert.equal(r.status,429,"Anmelde-Bremse überlebt Panel-Neustart");
});

test("Auth-API: Delegierte Konten sind pro Server, Aktion und Sitzung getrennt",async t=>{
  const root=mkdtempSync(join(tmpdir(),"spielhafen-members-"));
  const port=await freePort(),base=`http://127.0.0.1:${port}`;
  const adminPassword="local-administrator-passphrase",password="member-original-passphrase",resetPassword="member-replacement-passphrase";
  const assigned=randomUUID(),unassigned=randomUUID(),volume="terraria-"+assigned;
  const label="local.gameserverpanel.terraria";
  const docker=async(...args:string[])=>(await promisify(execFile)("docker",args)).stdout.trim();
  const live=process.env.PANEL_MEMBER_DOCKER_TEST==="1";
  let container="",volumeCreated=false,child:ChildProcess|undefined;
  const stop=async()=>{
    if(child&&child.exitCode===null){const exited=once(child,"exit");child.kill();await exited;}
  };
  t.after(async()=>{
    await stop();
    try{
      if(container){
        assert.equal(await docker("inspect","--type","container","--format",`{{index .Config.Labels "${label}"}}`,container),assigned);
        await docker("rm","-f",container);
      }
      if(volumeCreated){
        assert.equal(await docker("volume","inspect","--format",`{{index .Labels "${label}"}}`,volume),assigned);
        await docker("volume","rm",volume);
      }
    }finally{rmSync(root,{recursive:true,force:true,maxRetries:3});}
  });
  const start=async()=>{
    child=spawn(process.execPath,["apps/panel/api/server.ts"],{env:{...process.env,PANEL_NODE_TEST_LOOPBACK:"1",PANEL_DATA:root,PANEL_KEY_FILE:join(root,"key"),
      PANEL_PORT:String(port),PANEL_HOST:"127.0.0.1",PANEL_SKIP_NET_CHECKS:"1",PANEL_SKIP_NETWORK_METRICS:"1"},stdio:["ignore","pipe","inherit"]});
    let output="";
    for await(const chunk of child.stdout!.iterator({destroyOnReturn:false})){
      output+=chunk;
      if(output.includes(base))break;
    }
    return output;
  };
  await start();
  const code=readFileSync(join(root,"SETUP-CODE.txt"),"utf8").match(/^Einrichtungscode: (\w+)$/m)?.[1];
  assert.ok(code);
  const admin=await call(port,"/api/setup/account",{body:{code,password:adminPassword}});
  assert.equal(admin.status,200);
  const adminCookie=admin.cookie!;
  if(live){
    await docker("volume","create","--label",`${label}=${assigned}`,volume);
    volumeCreated=true;
    container=await docker("create","--pull=never","--network","none","--label",`${label}=${assigned}`,
      "-v",`${volume}:/data`,"node:24-alpine","sh","-c","trap 'exit 0' TERM; while :; do sleep 0.1; done");
  }
  const fixture=new DatabaseSync(join(root,"panel.db"));
  fixture.prepare("INSERT OR REPLACE INTO settings VALUES(?,?)").run("terraria",JSON.stringify([
    {owner:assigned,name:"Zugewiesener Testserver",port:7777,container:container||"missing-"+assigned,version:"1.4.6"},
    {owner:unassigned,name:"Nicht zugewiesener Testserver",port:7778,container:"missing-"+unassigned,version:"1.4.6"}
  ]));
  fixture.close();
  const manage=(body:object,cookie=adminCookie)=>call(port,"/api/members",{cookie,body});
  const login=(username:string,currentPassword=password)=>call(port,"/api/login",{body:{username,password:currentPassword}});
  const create=(login:string,role:string)=>manage({action:"create",login,role,servers:[assigned],password,adminPassword});
  assert.equal((await create("admin","operator")).status,400);
  assert.equal((await create("someone","admin")).status,400);
  const viewer=await create("Leser","viewer"),operator=await create("Operator","operator");
  assert.equal(viewer.status,200);
  assert.equal(operator.status,200);
  assert.equal((await create("LESER","operator")).status,400);
  assert.deepEqual(Object.keys(viewer.body).sort(),["id","login","role","servers"]);
  assert.deepEqual((await call(port,"/api/members",{cookie:adminCookie})).body.servers.map((server:{id:string})=>server.id),[assigned,unassigned]);
  const viewerCookie=(await login("LESER")).cookie!,operatorCookie=(await login("operator")).cookie!;
  assert.ok(viewerCookie&&operatorCookie);
  assert.deepEqual((await call(port,"/api/auth",{cookie:viewerCookie})).body.member,{login:"leser",role:"viewer"});
  const visible=(await call(port,"/api/member/servers",{cookie:viewerCookie})).body.list;
  assert.deepEqual(visible.map((row:{id:string})=>row.id),[assigned]);
  assert.deepEqual(Object.keys(visible[0]).sort(),["game","id","name","state"]);
  for(const path of ["/api/status","/api/overview","/api/secrets","/api/members","/api/my-servers","/api/setup/profile",
    `/api/my-servers/terraria/${assigned}/logs`,`/api/my-servers/terraria/${assigned}/config`]){
    assert.equal((await call(port,path,{cookie:viewerCookie})).status,403,path);
    assert.equal((await call(port,path,{cookie:operatorCookie})).status,403,path);
  }
  assert.equal((await manage({action:"delete",id:operator.body.id,adminPassword},viewerCookie)).status,403);
  const control=(cookie:string,id:string,action:string)=>call(port,"/api/member/servers/control",{cookie,body:{id,action}});
  assert.equal((await control(viewerCookie,assigned,"start")).status,403);
  assert.equal((await control(operatorCookie,unassigned,"start")).status,403);
  assert.equal((await control(operatorCookie,assigned,"delete")).status,400);
  if(live){
    for(const action of ["start","restart","stop"]){
      assert.equal((await control(operatorCookie,assigned,action)).status,200,action);
      assert.equal((await docker("inspect","--format","{{.State.Running}}",container)),action==="stop"?"false":"true");
    }
  }

  const nodes=(path:string,body?:object,cookie=adminCookie)=>call(port,"/api/nodes"+path,{cookie,body});
  assert.equal((await nodes("/link",undefined,operatorCookie)).status,403);
  const centralRoot=mkdtempSync(join(tmpdir(),"spielhafen-controller-"));
  const centralPort=await freePort(),centralOrigin=`http://127.0.0.1:${centralPort}`;
  const central=spawn(process.execPath,["apps/panel/api/server.ts"],{env:{...process.env,PANEL_DATA:centralRoot,
    PANEL_KEY_FILE:join(centralRoot,"key"),PANEL_PORT:String(centralPort),PANEL_HOST:"127.0.0.1",
    PANEL_SKIP_NET_CHECKS:"1",PANEL_SKIP_NETWORK_METRICS:"1"},stdio:["ignore","pipe","inherit"]});
  t.after(async()=>{
    if(central.exitCode===null){const exited=once(central,"exit");central.kill();await exited;}
    rmSync(centralRoot,{recursive:true,force:true,maxRetries:3});
  });
  let startup="";
  for await(const chunk of central.stdout.iterator({destroyOnReturn:false})){
    startup+=chunk;
    if(startup.includes(centralOrigin))break;
  }
  const controller=await call(centralPort,"/api/setup/account",{body:{code:readFileSync(join(centralRoot,"SETUP-CODE.txt"),"utf8").match(/^Einrichtungscode: (\w+)$/m)?.[1],password:adminPassword}});
  assert.equal(controller.status,200);
  const remote=(path:string,body?:object)=>call(centralPort,"/api/nodes"+path,{cookie:controller.cookie,body});
  const invite=await remote("",{action:"invite",name:"Loopback",password:adminPassword});
  assert.equal(invite.status,200,invite.body.error);
  const connect={action:"connect",password:adminPassword,origin:centralOrigin,code:invite.body.code,servers:[assigned]};
  assert.equal((await nodes("/link",{...connect,origin:"http://example.org"})).status,400);
  const linked=await nodes("/link",connect);
  assert.equal(linked.status,200,linked.body.error);
  const host=(await remote("")).body[0];
  assert.deepEqual(host.servers.map((s:{id:string})=>s.id),[assigned]);
  const share={action:"console",server:assigned,commands:false,password:adminPassword};
  assert.equal((await nodes("/link",share,operatorCookie)).status,403);
  assert.equal((await nodes("/link",{...share,server:unassigned})).status,400);
  assert.equal((await nodes("/link",share)).status,200);
  assert.equal((await nodes("/link")).body.console.commands,false);
  assert.equal((await remote("/console",{id:host.id,server:assigned,command:"save",grant:randomUUID()})).status,403);
  assert.equal((await nodes("/link",{...share,server:null})).status,200);
  assert.equal((await nodes("/link")).body.console,undefined);
  const plan={name:"Test",edition:"tshock",grant:randomUUID()};
  assert.equal((await remote("/provision",{id:host.id,plan})).status,403);
  assert.equal((await remote("/provision",{id:host.id,plan:{...plan,port:7777}})).status,400);
  assert.equal((await nodes("/link",{action:"offer",port:7777,password:adminPassword})).status,400);
  assert.equal((await nodes("/link",{action:"offer",port:await freePort(),password:adminPassword},operatorCookie)).status,403);
  const installPort=await freePort();
  assert.equal((await nodes("/link",{action:"offer",port:installPort,password:adminPassword})).status,200);
  assert.equal((await nodes("/link")).body.offer.port,installPort);
  assert.equal((await nodes("/link",{action:"offer",port:null,password:adminPassword})).status,200);
  assert.equal((await nodes("/link")).body.offer,undefined);
  const command={id:host.id,server:assigned,action:"start"};
  assert.equal((await nodes("/control",command,operatorCookie)).status,403);
  assert.equal((await remote("/control",{...command,server:unassigned})).status,403);
  assert.equal((await remote("/control",{...command,action:"delete"})).status,400);
  const document={action:"document",server:assigned,path:"motd.txt",editable:true,password:adminPassword};
  assert.equal((await nodes("/link",document,operatorCookie)).status,403);
  assert.equal((await nodes("/link",{...document,server:unassigned})).status,400);
  assert.equal((await remote("/edit",{id:host.id,server:assigned,grant:randomUUID(),text:"x"})).status,403);
  if(live){
    for(const action of ["start","restart","stop"]){
      assert.equal((await remote("/control",{...command,action})).status,200);
      let state;
      for(let attempt=0;attempt<80;attempt++){
        state=(await remote("")).body[0].job.status;
        if(state==="done"||state==="failed")break;
        await new Promise(resolve=>setTimeout(resolve,300));
      }
      assert.equal(state,"done",action);
      assert.equal(await docker("inspect","--format","{{.State.Running}}",container),action==="stop"?"false":"true");
      if(action==="start")assert.equal((await nodes("/link",document)).status,400);
    }
    const helper=(script:string)=>docker("run","--rm","--network","none","-v",`${volume}:/data`,"node:24-alpine","node","-e",script);
    await helper(`const fs=require("fs");fs.chownSync("/data",1000,1000);fs.writeFileSync("/data/motd.txt","Hello");fs.writeFileSync("/data/serverconfig.txt","maxplayers=8\\npassword=private-value\\n")`);
    const choices=await nodes("/documents",{server:assigned});
    assert.equal(choices.status,200);
    assert.ok(choices.body.files.some((f:{field:string})=>f.field==="maxplayers"));
    assert.ok(!JSON.stringify(choices.body).includes("password"));
    assert.equal((await nodes("/link",{...document,path:"serverconfig.txt",field:"password"})).status,400);
    assert.equal((await nodes("/link",{...document,path:"../motd.txt"})).status,400);
    async function waitFor(test:(node:any)=>boolean){
      for(let i=0;i<80;i++){
        const node=(await remote("")).body[0];
        if(test(node))return node;
        await new Promise(resolve=>setTimeout(resolve,300));
      }
      throw Error("Document timeout");
    }
    for(const mode of ["read","conflict","write","config"]){
      const body=mode==="config"?{...document,path:"serverconfig.txt",field:"maxplayers"}:{...document,editable:mode!=="read"};
      const opened=await nodes("/link",body);
      assert.equal(opened.status,200,opened.body.error);
      const grant=(await nodes("/link")).body.document.grant;
      const shared=(await waitFor(n=>n.document?.grant===grant)).document;
      assert.equal(shared.hash,undefined);
      assert.equal(shared.text,mode==="config"?"8":mode==="write"?"Changed":"Hello");
      const edit={id:host.id,server:assigned,grant,text:mode==="config"?"12":"Willkommen!"};
      if(mode==="read"){
        assert.equal((await remote("/edit",edit)).status,403);
        assert.equal((await nodes("/link",{action:"close-document",password:adminPassword})).status,200);
        continue;
      }
      if(mode==="conflict")await helper(`require("fs").writeFileSync("/data/motd.txt","Changed")`);
      assert.equal((await remote("/edit",edit)).status,200);
      const result=await waitFor(n=>n.job?.grant===grant&&["done","failed"].includes(n.job.status));
      assert.equal(result.job.status,mode==="conflict"?"failed":"done");
      assert.equal(result.document,undefined);
      assert.equal((await remote("/edit",edit)).status,403);
    }
    assert.equal(await helper(`console.log(require("fs").readFileSync("/data/motd.txt","utf8"))`),"Willkommen!");
    const tunnel=await nodes("/tunnel");
    assert.equal(tunnel.status,200);
    assert.ok(tunnel.body.ports.length&&tunnel.body.ports.every((p:{id:string})=>p.id.startsWith(assigned+":")));
    const bundle={vps:"relay.example.com",slot:2,password:adminPassword,ports:[tunnel.body.ports[0].id]};
    assert.equal((await nodes("/tunnel",{...bundle,ports:[unassigned+":7778/tcp"]})).status,400);
    assert.equal((await nodes("/tunnel",bundle)).status,200);
    let backupId:string|undefined;
    for(const action of ["backup","restore"]){
      assert.equal((await nodes("/link",{action:"backup",server:assigned,backupId,password:adminPassword})).status,200);
      const {backup}=await waitFor(n=>n.backup);
      const ticket={id:host.id,server:assigned,grant:backup.grant,action};
      assert.equal((await remote("/backup",{...ticket,action:action==="backup"?"restore":"backup"})).status,403);
      assert.equal((await remote("/backup",ticket)).status,200);
      const result=await waitFor(n=>n.job?.grant===ticket.grant&&["done","failed"].includes(n.job.status));
      assert.equal(result.job.status,"done");
      assert.equal((await remote("/backup",ticket)).status,403);
      if(action==="backup"){
        backupId=(await nodes("/link")).body.servers.find((s:{id:string})=>s.id===assigned).backups[0].id;
        await helper(`require("fs").writeFileSync("/data/motd.txt","After backup")`);
      }
    }
    assert.equal(await helper(`console.log(require("fs").readFileSync("/data/motd.txt","utf8"))`),"Willkommen!");
    assert.equal((await call(port,`/api/my-servers/terraria/${assigned}/backups`,{cookie:adminCookie,body:{action:"delete",id:backupId}})).status,200);
    assert.equal(await helper(`const s=require("fs").readFileSync("/data/serverconfig.txt","utf8");console.log(s.includes("maxplayers=12")&&s.includes("password=private-value"))`),"true");
  }
  assert.equal((await nodes("/link",{action:"disconnect",password:adminPassword})).status,200);
  assert.equal((await nodes("/link")).body.link,null);
  const account=(cookie:string)=>call(port,"/api/account",{cookie});
  const adminState=(await account(adminCookie)).body,viewerState=(await account(viewerCookie)).body;
  assert.equal(viewerState.sessions.length,1);
  assert.notEqual(viewerState.currentSessionId,adminState.currentSessionId);
  assert.equal((await call(port,"/api/account/sessions/revoke",{cookie:operatorCookie,body:{id:viewerState.currentSessionId}})).status,400);
  assert.equal((await account(viewerCookie)).status,200);
  const otherViewer=(await login("leser")).cookie!;
  assert.equal((await account(viewerCookie)).body.sessions.length,2);
  assert.equal((await call(port,"/api/account/sessions/revoke-others",{cookie:viewerCookie,body:{}})).body.removed,1);
  assert.equal((await account(otherViewer)).status,401);
  const memberCall=(cookie:string,path:string,body:object)=>call(port,"/api/account/"+path,{cookie,body});
  assert.equal((await memberCall(viewerCookie,"password",{currentPassword:adminPassword,newPassword:resetPassword})).status,400);
  const rotated=await memberCall(viewerCookie,"password",{currentPassword:password,newPassword:resetPassword});
  assert.equal(rotated.status,200);
  assert.equal((await account(viewerCookie)).status,401);
  let reader=rotated.setCookie!;
  const setup=await memberCall(reader,"2fa/setup",{password:resetPassword});
  assert.equal(setup.status,200);
  assert.match(setup.body.otpauth,/leser/);
  const setupCode=totpCode(setup.body.secret);
  assert.equal((await memberCall(operatorCookie,"2fa/enable",{code:setupCode})).status,400);
  const sameAccountOtherDevice=(await login("leser",resetPassword)).cookie!;
  assert.equal((await memberCall(sameAccountOtherDevice,"2fa/enable",{code:setupCode})).status,400);
  const enabled=await memberCall(reader,"2fa/enable",{code:setupCode});
  assert.equal(enabled.status,200);
  assert.equal((await account(sameAccountOtherDevice)).status,401);
  assert.equal((await account(adminCookie)).body.twoFactorEnabled,false);
  const factor=await login("leser",resetPassword);
  assert.ok(factor.body.twoFactorRequired&&!factor.cookie);
  const verified=await call(port,"/api/login/2fa",{body:{challenge:factor.body.challenge,code:enabled.body.recoveryCodes[0]}});
  assert.equal(verified.status,200);
  reader=verified.cookie!;
  assert.equal((await account(reader)).body.recoveryCodesRemaining,9);

  const changed=await manage({action:"access",id:operator.body.id,role:"viewer",servers:[unassigned],adminPassword});
  assert.equal(changed.status,200);
  assert.equal((await account(operatorCookie)).status,401);
  const reassigned=(await login("operator")).cookie!;
  assert.deepEqual((await call(port,"/api/member/servers",{cookie:reassigned})).body.list.map((row:{id:string})=>row.id),[unassigned]);
  assert.equal((await control(reassigned,unassigned,"start")).status,403);

  const pending=await login("leser",resetPassword);
  assert.equal((await manage({action:"password",id:viewer.body.id,password,adminPassword})).status,200);
  assert.equal((await account(reader)).status,401);
  assert.equal((await call(port,"/api/login/2fa",{body:{challenge:pending.body.challenge,code:enabled.body.recoveryCodes[1]}})).status,400);
  assert.equal((await login("leser")).body.twoFactorRequired,true);

  await stop();
  await start();
  assert.equal((await account(adminCookie)).status,200);
  assert.equal((await account(reassigned)).status,200);
  const database=new DatabaseSync(join(root,"panel.db"));
  const get=(key:string)=>JSON.parse(String(database.prepare("SELECT v FROM settings WHERE k=?").get(key)?.v));
  assert.equal(Object.keys(get("sessions")).length,1,"alte Panel-Versionen sehen nur Admin-Sitzungen");
  assert.equal(Object.values(get("memberSessions")).length,1);
  database.close();
  const nextAdminPassword="local-administrator-replacement";
  const rotatedAdmin=await memberCall(adminCookie,"password",{currentPassword:adminPassword,newPassword:nextAdminPassword});
  assert.equal(rotatedAdmin.status,200);
  assert.equal((await account(adminCookie)).status,401);
  assert.equal((await account(reassigned)).status,200,"Änderung des Admin-Passworts beendet keine Mitgliedssitzung");
  assert.equal((await manage({action:"delete",id:operator.body.id,adminPassword:nextAdminPassword},rotatedAdmin.setCookie!)).status,200);
  assert.equal((await account(reassigned)).status,401);
  assert.equal((await login("operator")).status,400);
  assert.equal((await account(rotatedAdmin.setCookie!)).status,200);
});
