import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {randomUUID} from "node:crypto";
import {Vault} from "../packages/secrets/vault.ts";
import {HytaleAuth,verificationUrl} from "../packages/secrets/hytale.ts";

test("Hytale: echte und dokumentierte Bestätigungsadresse nur mit passendem Code zulassen",()=>{
  for(const path of ["https://oauth.accounts.hytale.com/oauth2/device/verify","https://accounts.hytale.com/device"]){
    const url=path+"?user_code=ABC";
    assert.equal(verificationUrl(url,"ABC"),url);
    assert.throws(()=>verificationUrl(url,"XYZ"));
    assert.throws(()=>verificationUrl(url+"&redirect=https://example.org","ABC"));
    assert.throws(()=>verificationUrl(url.replace(".com/",".com.example.org/"),"ABC"));
  }
});

test("Hytale: Gerätecode, Profil, verschlüsselte Rotation und parallele Starts",async t=>{
  const dir=mkdtempSync(join(tmpdir(),"hytale-")),db=new DatabaseSync(":memory:");
  t.after(()=>{db.close();rmSync(dir,{recursive:true});});
  const vault=new Vault(db,join(dir,"test.key")),auth=new HytaleAuth(db,vault),owner=randomUUID(),uuid=randomUUID();
  const replies=[
    {device_code:"private-code",user_code:"ABC",verification_uri_complete:"https://oauth.accounts.hytale.com/oauth2/device/verify?user_code=ABC"},
    {access_token:"access",refresh_token:"original",expires_in:10},
    {profiles:[{uuid,username:"Test"}]},
    {access_token:"new",refresh_token:"rotated",expires_in:3600},
    {sessionToken:"session",identityToken:"identity"}
  ];
  const calls:RequestInit[]=[];
  t.mock.method(globalThis,"fetch",async(_:string,init:RequestInit)=>{
    calls.push(init);return Response.json(replies.shift());
  });
  await auth.begin(owner);
  assert.doesNotMatch(JSON.stringify(auth.status(owner)),/private-code/);
  await new Promise(resolve=>setTimeout(resolve,5100));
  assert.ok(auth.connected(owner));
  const start=auth.session(owner);
  await assert.rejects(new HytaleAuth(db,vault).session(owner),/bereits/);
  assert.equal(await start,"session\nidentity");
  assert.match(String(calls[3].body),/refresh_token=original/);
  assert.equal(calls[4].body,JSON.stringify({uuid}));
  assert.match(vault.readBytes("hytale-oauth",owner)!.toString(),/rotated/);
  assert.ok(!Buffer.from(db.prepare("SELECT cipher FROM secrets").get()!.cipher as Uint8Array).includes("rotated"));
  auth.manual(owner);
  assert.equal(auth.connected(owner),false);
});
