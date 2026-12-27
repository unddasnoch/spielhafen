import {test} from "node:test";
import assert from "node:assert/strict";
import {spawn,type ChildProcess} from "node:child_process";
import {once} from "node:events";
import {mkdtempSync,rmSync} from "node:fs";
import {createServer} from "node:net";
import {request as httpRequest} from "node:http";
import {tmpdir} from "node:os";
import {join} from "node:path";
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
  const code=out.match(/Minuten\): (\w+)/)?.[1];
  assert.ok(code,"Einrichtungscode im Log");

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
