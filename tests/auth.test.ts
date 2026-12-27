import {test} from "node:test";
import assert from "node:assert/strict";
import {
  base32Decode,base32Encode,formatSecret,generateRecoveryCodes,generateTotpSecret,hotp,
  normalizeRecoveryCode,otpauthUrl,recoveryCodeHash,totpCode,verifyTotp,
} from "../packages/auth/totp.ts";
import {
  THROTTLE_KEEP_MS,THROTTLE_LOCK_SECONDS,THROTTLE_MAX_FAILURES,THROTTLE_WINDOW_MS,
  blockedFor,clearThrottle,pruneThrottle,recordFailure,type ThrottleState,
} from "../packages/auth/throttle.ts";

test("TOTP: RFC-6238-Testvektoren, Base32-Rundlauf und 6-stellige Codes",()=>{
  // RFC 6238 nutzt den ASCII-Schlüssel "12345678901234567890".
  const secret="GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  assert.equal(base32Encode(Buffer.from("12345678901234567890","ascii")),secret);
  assert.equal(base32Decode(secret).toString("ascii"),"12345678901234567890");
  assert.equal(base32Decode(formatSecret(secret)).toString("ascii"),"12345678901234567890");
  assert.equal(base32Decode(secret.toLowerCase()).toString("ascii"),"12345678901234567890");
  assert.throws(()=>base32Decode(" nicht base32! "),/Base32/);
  const vectors:[number,string][]=[
    [59,"94287082"],[1111111109,"07081804"],[1111111111,"14050471"],
    [1234567890,"89005924"],[2000000000,"69279037"],[20000000000,"65353130"],
  ];
  for(const [seconds,expected] of vectors){
    assert.equal(hotp(secret,Math.floor(seconds/30),8),expected,`T=${seconds}`);
  }
  assert.equal(totpCode(secret,59*1000),"287082");
  assert.equal(totpCode(secret,59*1000,30,8),"94287082");
  assert.match(generateTotpSecret(),/^[A-Z2-7]{32}$/);
  assert.notEqual(generateTotpSecret(),generateTotpSecret());
});

test("TOTP: Zeitfenster, Wiederholungsschutz und Einrichtungs-Link",()=>{
  const secret="GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  const codeAt59=totpCode(secret,59*1000);
  const at59=verifyTotp(secret,codeAt59,{timeMs:59*1000});
  assert.equal(at59.ok,true);
  assert.equal(at59.step,1);
  // Ein Schritt daneben (30 s später) wird im Standardfenster noch akzeptiert.
  assert.equal(verifyTotp(secret,codeAt59,{timeMs:89*1000}).ok,true);
  // Zwei Schritte daneben nicht mehr.
  assert.equal(verifyTotp(secret,codeAt59,{timeMs:119*1000}).ok,false);
  // Format und falscher Code werden abgelehnt.
  assert.equal(verifyTotp(secret,"12345",{timeMs:59*1000}).ok,false);
  assert.equal(verifyTotp(secret,"abcdef",{timeMs:59*1000}).ok,false);
  // Ein bereits verwendeter Zeitschritt ist eine Wiederholung.
  const replay=verifyTotp(secret,codeAt59,{timeMs:59*1000,lastStep:1});
  assert.equal(replay.ok,false);
  assert.equal(replay.replay,true);
  const url=new URL(otpauthUrl(secret));
  assert.equal(url.protocol,"otpauth:");
  assert.equal(url.host,"totp");
  assert.equal(decodeURIComponent(url.pathname),"/Spielhafen:admin");
  assert.equal(url.searchParams.get("secret"),secret);
  assert.equal(url.searchParams.get("issuer"),"Spielhafen");
  assert.equal(url.searchParams.get("digits"),"6");
  assert.equal(url.searchParams.get("period"),"30");
});

test("Wiederherstellungscodes: Format, Normalisierung, Einmal-Hashes",()=>{
  const codes=generateRecoveryCodes();
  assert.equal(codes.length,10);
  assert.equal(new Set(codes).size,10);
  for(const code of codes){
    assert.match(code,/^[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}$/);
    assert.equal(normalizeRecoveryCode(code).length,10);
    assert.equal(normalizeRecoveryCode(code.toLowerCase()).length,10);
    assert.equal(recoveryCodeHash(code),recoveryCodeHash(` ${code.slice(0,5).toLowerCase()} ${code.slice(6)} `));
    assert.match(recoveryCodeHash(code),/^[a-f0-9]{64}$/);
  }
  assert.notEqual(recoveryCodeHash(codes[0]),recoveryCodeHash(codes[1]));
  assert.equal(new Set(codes.map(recoveryCodeHash)).size,10);
});

test("Anmelde-Bremse: gleitendes Fenster, wachsende Sperre und Zurücksetzen",()=>{
  const state:ThrottleState={};
  const t0=1_000_000_000;
  for(let i=0;i<THROTTLE_MAX_FAILURES-1;i++){
    recordFailure(state,"ip:a",t0+i);
    assert.equal(blockedFor(state,"ip:a",t0+i),0,`Versuch ${i+1} sperrt noch nicht`);
  }
  recordFailure(state,"ip:a",t0+10);
  assert.equal(blockedFor(state,"ip:a",t0+10),THROTTLE_LOCK_SECONDS[0]);
  assert.equal(blockedFor(state,"ip:a",t0+10+THROTTLE_LOCK_SECONDS[0]*1000),0,"nach Ablauf entsperrt");
  // Zweite Sperrstufe ist länger als die erste.
  for(let i=0;i<THROTTLE_MAX_FAILURES;i++)recordFailure(state,"ip:a",t0+100_000+i);
  assert.equal(blockedFor(state,"ip:a",t0+100_000+THROTTLE_MAX_FAILURES),THROTTLE_LOCK_SECONDS[1]);
  assert.equal(blockedFor(state,"ip:b",t0),0,"andere Schlüssel bleiben unberührt");
  clearThrottle(state,"ip:a");
  assert.equal(blockedFor(state,"ip:a",t0+100_000+THROTTLE_MAX_FAILURES),0);
  assert.equal(state["ip:a"],undefined);
  // Fehlversuche außerhalb des Fensters zählen nicht mit.
  const spread:ThrottleState={};
  for(let i=0;i<4;i++)recordFailure(spread,"ip:d",t0+i*60_000);
  recordFailure(spread,"ip:d",t0+THROTTLE_WINDOW_MS+60_000);
  assert.equal(blockedFor(spread,"ip:d",t0+THROTTLE_WINDOW_MS+60_000),0);
  // Alte Einträge werden aufgeräumt.
  const old:ThrottleState={};
  recordFailure(old,"ip:c",t0);
  assert.ok(old["ip:c"],"Fehlversuch wird gespeichert");
  pruneThrottle(old,t0+THROTTLE_KEEP_MS+1);
  assert.deepEqual(old,{},"alte Einträge verschwinden nach 24 Stunden");
});
