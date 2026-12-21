import Fastify from "fastify";
import cookie from "@fastify/cookie";
import { DatabaseSync } from "node:sqlite";
import { argon2Sync, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { z } from "zod";
import { parseTemplate } from "../../../packages/templates/index.ts";
import { paperArgs } from "../../../packages/templates/paper.ts";
import { latest, releases,revision, sha, termsUrl, type Release } from "../../../packages/sources/paper.ts";
import { capacity,command,compare,control,files,inspect,install,portFor,reconfigure,retire,state,telemetry,playerList,restoreComments,type Instance } from "../../../packages/docker/paper.ts";
import {fields} from "../../../packages/config/properties.ts";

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
const app = Fastify({bodyLimit:16384});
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

type Draft={release:Release;revision:string;heap:number;accepted:boolean;name:string};
const draft=()=>get<Draft>("draft");
const legacy=get<Instance>("instance");
if(!get("servers"))set("servers",legacy?[{...legacy,port:25565,name:"Paper"}]:[]);
const servers=()=>get<Instance[]>("servers")!;
if(get<string>("contact"))process.env.PAPER_CONTACT=get<string>("contact")!;
function find(id:unknown){
  const i=servers().find(i=>i.owner===id);
  if(!i)throw Error("Server nicht gefunden. Bitte neu laden.");
  return i;
}
const version=z.string().regex(/^\d+\.\d+(?:\.\d+)?$/);
const serverName=z.string().trim().min(1).max(48).regex(/^[^\x00-\x1f]+$/);
const selected=(req:{params:unknown})=>find(z.object({id:z.uuid()}).parse(req.params).id);
app.get("/api/:id/live",async req=>telemetry(selected(req)));
app.post("/api/:id/players",async req=>({names:await playerList(selected(req))}));
const comments=(raw:string)=>raw.split(/\r?\n/).filter(l=>/^\s*[#!]/.test(l)&&!/^#(Minecraft server properties|[A-Za-z]{3} [A-Za-z]{3} \d+ )/.test(l));
async function remember(i:Instance){
  const {raw}=await files(i);
  set("comments:"+i.owner,comments(raw));
}
app.get("/api/:id/files",async req=>{
  const {raw,...rest}=await files(selected(req));
  return {...rest,fields};
});
app.get("/api/versions",async()=>{
  const [groups,stable]=await Promise.all([releases(),latest()]);
  return [...new Set(Object.values(groups).flat())].filter(v=>version.safeParse(v).success&&compare(v,"1.20")>=0&&compare(v,stable.version)<=0)
    .sort((a,b)=>compare(b,a));
});
app.post("/api/contact",async req=>{
  const {contact}=z.strictObject({contact:z.string().trim().max(200).regex(/^[\x21-\x7e]+$/)
    .pipe(z.union([z.email(),z.url({protocol:/^https$/})]))}).parse(req.body);
  set("contact",contact);process.env.PAPER_CONTACT=contact;
  return {ok:true};
});
let step="";
app.get("/api/status",async()=>{
  const list=await Promise.all(servers().map(async i=>({...i,status:await state(i).catch(()=>"Docker nicht erreichbar")})));
  return {draft:draft(),step,heap:template.heapMiB,termsUrl,servers:list,contact:get("contact")||"",
    instance:list[0]??null,status:list[0]?.status??null};
});
app.post("/api/:id/manage",async req=>{
  const i=selected(req);
  const body=z.discriminatedUnion("action",[
    z.strictObject({action:z.literal("delete"),confirm:serverName}),
    z.strictObject({action:z.literal("player"),command:z.string(),player:z.string().default("")}),
    z.strictObject({action:z.literal("edit"),name:serverName,port:z.int().min(1024).max(65535),heap:z.int(),
      version,hash:z.string(),changes:z.record(z.string(),z.string()),start:z.boolean(),consent:z.string().optional()})
  ]).parse(req.body);
  if(step)throw Error("Ein Vorgang läuft bereits.");
  step="Server prüfen";
  try{
    if(body.action==="player"){
      await command(i,body.command,body.player);
      return {ok:true};
    }
    if(await inspect(i))throw Error("Server zuerst stoppen.");
    const remaining=servers().filter(s=>s.owner!==i.owner);
    if(body.action==="delete"){
      if(body.confirm!==i.name)throw Error("Servername stimmt nicht überein.");
      await retire(i,true);
      set("servers",remaining);
      set("comments:"+i.owner,null);
      return {ok:true};
    }
    if(compare(body.version,i.release.version)<0)throw Error("Downgrade gesperrt.");
    if(body.port!==i.port)await portFor(remaining,body.port);
    let release=i.release;
    if(body.version!==i.release.version){
      const rev=await revision();
      if(!db.prepare("SELECT 1 FROM consents WHERE revision=? AND url=?").get(rev,termsUrl)){
        if(body.consent!==rev)return {consent:rev};
        db.prepare("INSERT INTO consents VALUES(?,?,?,?)").run("admin",termsUrl,rev,new Date().toISOString());
      }
      release=await latest(body.version);
      step="Welt sichern und Upgrade vorbereiten";
    }else step="Einstellungen speichern";
    const updated=await reconfigure(template,i,{...i,name:body.name,heap:body.heap,port:body.port,release},body.changes,body.hash);
    set("servers",servers().map(s=>s.owner===i.owner?updated:s));
    if(i.container!==updated.container)await retire(i);
    if(body.start){await remember(updated);await control(updated,"start");}
    return {ok:true};
  }finally{step="";}
});
app.post("/api/action",async req=>{
  const {action,heap,revision:seen,id,name,version:requested}=z.strictObject({
    action:z.enum(["prepare","save","decline","accept","install","start","restart","stop"]),
    id:z.uuid().optional(),name:serverName.optional(),version:version.optional(),
    heap:z.int().optional(),revision:z.string().optional()
  }).parse(req.body);
  if(step) throw Error("Ein Vorgang läuft bereits. Bitte warten.");
  step="Voraussetzungen prüfen";
  try {
    if(action==="start" || action==="restart" || action==="stop"){
      let i=find(id);
      step=action==="start"?"Server starten":action==="stop"?"Server stoppen":"Server neu starten";
      if(action!=="start"){
        await control(i,"stop");
        await restoreComments(i,get<string[]>("comments:"+i.owner)??[]);
      }
      if(action!=="stop"&&!await inspect(i)){
        if(!i.console){
          const updated=await reconfigure(template,i,{...i},{});
          set("servers",servers().map(s=>s.owner===i.owner?updated:s));
          await retire(i);i=updated;
        }
        await remember(i).catch(()=>{});
        await control(i,"start");
      }
      return {ok:true};
    }
    if(action==="decline"){set("draft",null);return {ok:true};}
    if(action==="prepare"){
      const prev=draft();
      const [release,rev]=await Promise.all([prev?.release ?? latest(),revision()]);
      set("draft",{release,revision:rev,heap:prev?.heap??template.heapMiB!.default,name:prev?.name??`Paper ${servers().length+1}`,
        accepted:prev?.revision===rev && prev.accepted});
      return {ok:true};
    }
    const d=draft();
    if(!d) throw Error("Bitte Installation erneut öffnen.");
    if(name)d.name=name;
    if(requested&&requested!==d.release.version)d.release=await latest(requested);
    set("draft",d);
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
    const port=await portFor(servers());
    const created=await install(template,d.release,d.heap,s=>{step=s;},port,d.name);
    set("servers",[...servers(),created]);
    set("draft",null);
    step="Server starten";
    await control(created,"start");
    return {ok:true};
  } finally {step="";}
});
await app.listen({host:"127.0.0.1",port});
console.log(origin);
