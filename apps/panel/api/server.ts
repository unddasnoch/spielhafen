import Fastify from "fastify";
import cookie from "@fastify/cookie";
import { DatabaseSync } from "node:sqlite";
import { argon2Sync, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { z } from "zod";
import { parseTemplate } from "../../../packages/templates/index.ts";
import { paperArgs } from "../../../packages/templates/paper.ts";
import { latest, revision, sha, termsUrl, type Release } from "../../../packages/sources/paper.ts";
import { capacity, control, install, state, type Instance } from "../../../packages/docker/paper.ts";

const template = parseTemplate(readFileSync("templates/paper.yaml","utf8"));
const data = process.env.PANEL_DATA || "data";
mkdirSync(data,{recursive:true,mode:0o700});
const db = new DatabaseSync(`${data}/panel.db`);
db.exec(`CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS consents(user TEXT, url TEXT, revision TEXT, at TEXT)`);
function get<T>(key:string): T | null {
  const row = db.prepare("SELECT v FROM settings WHERE k=?").get(key);
  return row ? JSON.parse(String(row.v)) : null;
}
function set(key:string,value:unknown) {
  db.prepare("INSERT OR REPLACE INTO settings VALUES(?,?)").run(key,JSON.stringify(value));
}
const token = () => randomBytes(24).toString("hex");
let code = token().slice(0,16);
const expires = Date.now()+900000;
if (!get("admin")) console.log(`Einrichtungscode (15 Minuten): ${code}`);
const hash = (message:string,salt:string) => argon2Sync("argon2id",
  {message,nonce:salt,memory:65536,passes:3,parallelism:1,tagLength:32});
let attempts:number[] = [];
const app = Fastify({bodyLimit:4096});
await app.register(cookie);
const port = Number(process.env.PANEL_PORT || 3000);
const host = `127.0.0.1:${port}`;
const origin = `http://${host}`;
const publicPaths = ["/","/app.js","/app.css","/api/auth","/api/login"];
function authenticated(session?:string) {
  const saved = get<{hash:string;expires:number}>("session");
  return Boolean(session && saved && saved.expires>Date.now() && saved.hash===sha(session));
}
app.addHook("onRequest",async(req,reply)=>{
  reply.header("Cache-Control","no-store").header("Content-Security-Policy",
    "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  if(req.headers.host!==host || (req.method==="POST" && req.headers.origin!==origin))
    return reply.code(403).send({error:"Ungültige Herkunft."});
  if(!publicPaths.includes(req.url) && !authenticated(req.cookies.sid))
    return reply.code(401).send({error:"Bitte erneut anmelden."});
});
app.setErrorHandler((e:Error,req,reply)=>{
  const message = e instanceof z.ZodError ? "Eingaben oder Anbieterantwort ungültig. Bitte überprüfen." :
    e.message.startsWith("Command failed") ? "Docker-Befehl fehlgeschlagen. Docker Desktop, Port 25565 und freien Speicher prüfen." :
    e.message.includes("fetch") || e.name==="TimeoutError" ? "Anbieter nicht erreichbar. Internetverbindung prüfen." :
    /^[A-ZÄÖÜ]/.test(e.message) && e.message.length<180 ? e.message : "Vorgang fehlgeschlagen. Einstellungen und Verbindung prüfen.";
  reply.code(400).send({error:message});
});
app.get("/",async(_,reply)=>reply.type("text/html").send(`<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Spielhafen</title><link rel="stylesheet" href="/app.css"><div id="root"></div><script src="/app.js"></script></html>`));
for(const ext of ["js","css"]) app.get(`/app.${ext}`,async(_,reply)=>
  reply.type(ext==="js"?"application/javascript":"text/css").send(readFileSync(`dist/app.${ext}`)));
app.get("/api/auth",async req=>({setup:!get("admin"),authenticated:authenticated(req.cookies.sid)}));
app.post("/api/login",async(req,reply)=>{
  attempts=attempts.filter(x=>Date.now()-x<60000);
  if(attempts.length>=6) return reply.code(429).send({error:"Zu viele Versuche. Eine Minute warten."});
  attempts.push(Date.now());
  const body=z.strictObject({password:z.string().min(12).max(256),code:z.string().optional()}).parse(req.body);
  const admin=get<{salt:string;digest:string}>("admin");
  if(!admin){
    if(Date.now()>expires || body.code!==code) throw Error("Einrichtungscode falsch oder abgelaufen. Bei Bedarf Panel neu starten.");
    const salt=token();
    set("admin",{salt,digest:hash(body.password,salt).toString("hex")});
    code="";
  } else if(!timingSafeEqual(hash(body.password,admin.salt),Buffer.from(admin.digest,"hex")))
    throw Error("Passwort falsch. Bitte erneut versuchen.");
  attempts=[];
  const sid=token();
  set("session",{hash:sha(sid),expires:Date.now()+43200000});
  reply.setCookie("sid",sid,{path:"/",httpOnly:true,sameSite:"strict",maxAge:43200});
  return {ok:true};
});
app.post("/api/logout",async(_,reply)=>{
  set("session",null);
  reply.clearCookie("sid",{path:"/"});
  return {ok:true};
});

type Draft={release:Release;revision:string;heap:number;accepted:boolean};
const draft=()=>get<Draft>("draft");
const instance=()=>get<Instance>("instance");
let step="";
app.get("/api/status",async()=>{
  const i=instance();
  return {draft:draft(),step,heap:template.heapMiB,termsUrl,instance:i,
    status:i && !step ? await state(i).catch(()=>"Docker nicht erreichbar") : null};
});
app.post("/api/action",async req=>{
  const {action,heap,revision:seen}=z.strictObject({
    action:z.enum(["prepare","save","decline","accept","install","start","restart","stop"]),
    heap:z.int().optional(),revision:z.string().optional()
  }).parse(req.body);
  if(step) throw Error("Ein Vorgang läuft bereits. Bitte warten.");
  step="Voraussetzungen prüfen";
  try {
    const i=instance();
    if(action==="start" || action==="restart" || action==="stop"){
      if(!i) throw Error("Bitte zuerst installieren.");
      step=action==="start"?"Server starten":action==="stop"?"Server stoppen":"Server neu starten";
      await control(i,action);
      return {ok:true};
    }
    if(i) throw Error("Paper ist bereits installiert.");
    if(action==="decline"){set("draft",null);return {ok:true};}
    if(action==="prepare"){
      const prev=draft();
      const [release,rev]=await Promise.all([prev?.release ?? latest(),revision()]);
      set("draft",{release,revision:rev,heap:prev?.heap??template.heapMiB!.default,
        accepted:prev?.revision===rev && prev.accepted});
      return {ok:true};
    }
    const d=draft();
    if(!d) throw Error("Bitte Installation erneut öffnen.");
    if(heap!==undefined){paperArgs(template,heap);d.heap=heap;set("draft",d);}
    if(action==="save") return {ok:true};
    const rev=await revision();
    if(rev!==d.revision || rev!==seen){
      set("draft",{...d,revision:rev,accepted:false});
      throw Error("Lizenzstand geändert. Bitte erneut lesen und entscheiden.");
    }
    if(action==="accept"){
      db.prepare("INSERT INTO consents VALUES(?,?,?,?)").run("admin",termsUrl,rev,new Date().toISOString());
      set("draft",{...d,accepted:true});
      return {ok:true};
    }
    if(!d.accepted) throw Error("Die Lizenzentscheidung fehlt.");
    await capacity();
    const created=await install(template,d.release,d.heap,s=>{step=s;});
    set("instance",created);
    set("draft",null);
    step="Server starten";
    await control(created,"start");
    return {ok:true};
  } finally {step="";}
});
await app.listen({host:"127.0.0.1",port});
console.log(origin);
