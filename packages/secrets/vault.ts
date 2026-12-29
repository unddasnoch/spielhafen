import {createCipheriv,createDecipheriv,randomBytes,createHash} from "node:crypto";
import {mkdirSync,readFileSync,writeFileSync,existsSync} from "node:fs";
import {dirname,join,resolve} from "node:path";
import {homedir} from "node:os";
import type {DatabaseSync} from "node:sqlite";
import type {Template} from "../templates/index.ts";
import {z} from "zod";

export const kinds=z.enum(["curseforge-api-key","steam-token","cfx-registration-key","server-key","game-key","ea-token","playit-agent-secret","tailscale-auth-key","klei-token","hytale-session","hytale-identity","panel-totp"]);
type Kind=z.infer<typeof kinds>;
type StoredKind=Kind|"database-password"|"database-pending"|"sql-manager"|"sql-user"|"panel-member-totp"|"node-link"|"hytale-oauth"|"dune-account"|"github-read";
export const catalog={
  "panel-totp":{title:"Zwei-Faktor-Schlüssel",description:"Interner TOTP-Schlüssel des Admin-Kontos.",purpose:"Wird nur von der Anmeldung verwendet und nicht im Tresor angezeigt.",url:""},
  "klei-token":{title:"Klei-Cluster-Token",description:"Inhalt der Datei cluster_token.txt.",purpose:"Ein Token je Cluster.",url:"https://accounts.klei.com/account/game/servers?game=DontStarveTogether"},
  "hytale-session":{title:"Hytale Session-Token",description:"Server-Sitzung aus der Hytale-Serveranmeldung.",purpose:"Aktuellen Sitzungstoken verwenden.",url:"https://support.hytale.com/hc/en-us/articles/45328341414043"},
  "hytale-identity":{title:"Hytale Identity-Token",description:"Identität derselben Server-Sitzung.",purpose:"Beide Tokens zusammen erneuern.",url:"https://support.hytale.com/hc/en-us/articles/45328341414043"},
  "curseforge-api-key":{title:"CurseForge-API-Key",description:"Zugang zur Drittanbieter-API für Minecraft.",purpose:"„Prüfen“ testet die Modpack-Suche mit dem gespeicherten Key.",url:"https://support.curseforge.com/en/support/solutions/articles/9000208346-about-the-curseforge-api-and-how-to-apply-for-a-key"},
  "steam-token":{title:"Steam-Server-Token (GSLT)",description:"Verknüpft einen Spielserver mit deinem Steam-Konto.",purpose:"Für jeden Server einen eigenen Token erstellen.",url:"https://steamcommunity.com/dev/managegameservers"},
  "cfx-registration-key":{title:"Cfx-Registrierungsschlüssel",description:"Cfx-Schlüssel für FXServer.",purpose:"Wird beim FXServer-Start als sv_licenseKey verwendet und gilt panelweit für alle FiveM-Server. Das Panel kann ihn nicht separat beim Anbieter prüfen.",url:"https://portal.cfx.re/servers/registration-keys"},
  "server-key":{title:"Venice-Unleashed-Server-Key",description:"Individuelle Schlüsseldatei server.key aus dem VU-Konto.",purpose:"Wird beim Start schreibgeschützt in den VU-Server eingebunden und gilt nur für diesen Server.",url:"https://veniceunleashed.net/keys"},
  "game-key":{title:"Spielschlüssel",description:"Lizenz des jeweiligen Spiels.",purpose:"Lizenznachweis für diesen Server.",url:""},
  "ea-token":{title:"EA-Anmeldetoken (Battlefield 3)",description:"Temporärer EA-Anmeldetoken zur Aktivierung von Battlefield 3 für Venice Unleashed.",purpose:"Wird beim Serverstart zur EA-Aktivierung genutzt. Der Token läuft regelmäßig ab und kann hier ersetzt werden; er wird verschlüsselt gespeichert.",url:"https://docs.veniceunleashed.net/hosting/setup-win/#activating-the-game"},
  "playit-agent-secret":{title:"playit.gg Agent-Secret",description:"Verbindet den Relay-Agenten mit deinem playit.gg-Konto.",purpose:"Wird als Umgebungsvariable SECRET_KEY an den Relay-Agent-Container übergeben und verschlüsselt im Tresor gespeichert.",url:"https://playit.gg/account/agents"},
  "tailscale-auth-key":{title:"Tailscale Auth-Key",description:"Verbindet den Tailscale-Container mit deinem Tailnet.",purpose:"Wird als TS_AUTHKEY an den Tailscale-Container übergeben und verschlüsselt im Tresor gespeichert.",url:"https://login.tailscale.com/admin/settings/keys"}
};
const globalKinds=new Set<StoredKind>(["curseforge-api-key","cfx-registration-key","playit-agent-secret","tailscale-auth-key","panel-totp"]);
export const scopeFor=(kind:StoredKind,owner:string)=>globalKinds.has(kind)?"global":owner;
export function keyPath(data:string){
  return process.env.PANEL_KEY_FILE||join(homedir(),".spielhafen",createHash("sha256").update(resolve(data)).digest("hex")+".key");
}
export class Vault{
  private db:DatabaseSync;
  #key:Buffer;
  constructor(db:DatabaseSync,file:string){
    this.db=db;
    db.exec(`CREATE TABLE IF NOT EXISTS secrets(kind TEXT,scope TEXT,iv BLOB,tag BLOB,cipher BLOB,verified TEXT,PRIMARY KEY(kind,scope))`);
    if(!existsSync(file)){
      if(db.prepare("SELECT 1 FROM secrets LIMIT 1").get())throw Error("Schlüsseldatei fehlt. Originaldatei wiederherstellen.");
      mkdirSync(dirname(file),{recursive:true,mode:0o700});
      writeFileSync(file,randomBytes(32),{flag:"wx",mode:0o600});
    }
    this.#key=readFileSync(file);
    if(this.#key.length!==32)throw Error("Ungültige Schlüsseldatei.");
    for(const row of db.prepare("SELECT kind,scope FROM secrets").all())this.readBytes(row.kind as StoredKind,String(row.scope));
  }
  save(kind:Kind|"panel-member-totp"|"node-link",scope:string,value:string){
    if(kind==="klei-token"&&!/^pds-[\x21-\x7e]{12,1024}$/.test(value))throw Error("Klei-Token ungültig. Den vollständigen Inhalt von cluster_token.txt ohne Zeilenumbruch einfügen.");
    if(kind.startsWith("hytale-")){
      try{
        if(!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(value))throw Error();
        const payload=JSON.parse(Buffer.from(value.split(".")[1],"base64url").toString());
        if(!Number.isFinite(payload.exp)||payload.exp*1000<=Date.now())throw Error();
      }catch{throw Error("Hytale-Token ungültig oder abgelaufen. Einen aktuellen Server-Token einfügen.");}
    }
    const valid=kind==="steam-token"?/^[a-f0-9]{32}$/i.test(value)
      :kind==="ea-token"?/^[\x21-\x7e]{16,16384}$/.test(value)
      :/^[\x21-\x7e]{8,16384}$/.test(value);
    if(!valid)throw Error(kind==="ea-token"?"Ungültiges Format. EA-Token ohne Leerzeichen und mit mindestens 16 Zeichen prüfen.":"Ungültiges Format. Schlüssel ohne Leerzeichen prüfen.");
    this.store(kind,scope,Buffer.from(value,"utf8"));
  }
  saveBytes(kind:Kind,scope:string,value:Buffer){
    if(kind!=="server-key")throw Error("Nur Server-Key-Dateien können als Datei gespeichert werden.");
    if(!Buffer.isBuffer(value)||value.length<1||value.length>8192)throw Error("Server-Key-Datei muss zwischen 1 Byte und 8 KiB groß sein.");
    this.store(kind,scope,value);
  }
  databasePassword(owner:string,create=false){
    z.uuid().parse(owner);
    const saved=this.readBytes("database-password",owner);
    if(saved)return saved.toString("hex");
    if(!create)throw Error("Datenbankpasswort fehlt.");
    const key=randomBytes(32);
    this.store("database-password",owner,key);
    return key.toString("hex");
  }
  sqlKey(owner:string,login?:string,create=false){
    z.uuid().parse(owner);
    if(login!==undefined&&!/^[a-z][a-z0-9_]{1,23}$/.test(login))throw Error("Ungültiges Benutzerkonto.");
    const kind=login?"sql-user":"sql-manager",scope=login?`${owner}:${login}`:owner;
    const saved=this.readBytes(kind,scope);
    if(saved)return saved.toString("hex");
    if(!create)throw Error("SQL-Schlüssel fehlt.");
    const key=randomBytes(32);
    this.store(kind,scope,key);
    return key.toString("hex");
  }
  pendingDatabasePassword(owner:string,create=false){
    z.uuid().parse(owner);
    const saved=this.readBytes("database-pending",owner);
    if(saved)return saved.toString("hex");
    if(!create)return null;
    const next=randomBytes(32);
    this.store("database-pending",owner,next);
    return next.toString("hex");
  }
  commitDatabasePassword(owner:string){
    const next=this.readBytes("database-pending",owner);
    if(!next)throw Error("Kein Passwortwechsel vorbereitet.");
    this.store("database-password",owner,next);
    this.remove("database-pending",owner);
  }
  saveGithub(owner:string,value:string){
    this.store("github-read",z.uuid().parse(owner),Buffer.from(value));
  }
  saveDune(owner:string,value:string){
    this.store("dune-account",z.uuid().parse(owner),Buffer.from(value));
  }
  saveHytale(owner:string,state:object){
    this.store("hytale-oauth",z.uuid().parse(owner),Buffer.from(JSON.stringify(state)));
  }
  private store(kind:StoredKind,scope:string,plain:Buffer){
    const panelwide=globalKinds.has(kind);
    if(!scope||scopeFor(kind,scope)!==scope||!panelwide&&scope==="global")throw Error("Ungültige Zuordnung.");
    const iv=randomBytes(12);
    const c=createCipheriv("aes-256-gcm",this.#key,iv);
    c.setAAD(Buffer.from(JSON.stringify([kind,scope])));
    const bytes=Buffer.concat([c.update(plain),c.final()]);
    this.db.prepare("INSERT OR REPLACE INTO secrets VALUES(?,?,?,?,?,NULL)").run(kind,scope,iv,c.getAuthTag(),bytes);
  }
  readBytes(kind:StoredKind,scope:string){
    const row=this.db.prepare("SELECT * FROM secrets WHERE kind=? AND scope=?").get(kind,scope);
    if(!row)return null;
    try{
      const d=createDecipheriv("aes-256-gcm",this.#key,row.iv as Uint8Array);
      d.setAAD(Buffer.from(JSON.stringify([kind,scope])));
      d.setAuthTag(row.tag as Uint8Array);
      return Buffer.concat([d.update(row.cipher as Uint8Array),d.final()]);
    }catch{throw Error("Schlüsseldatei oder gespeicherter Eintrag ungültig. Sicherung prüfen.");}
  }
  read(kind:Kind|"panel-member-totp"|"node-link",scope:string){
    const row=this.db.prepare("SELECT * FROM secrets WHERE kind=? AND scope=?").get(kind,scope);
    if(!row)return null;
    try{
      const d=createDecipheriv("aes-256-gcm",this.#key,row.iv as Uint8Array);
      d.setAAD(Buffer.from(JSON.stringify([kind,scope])));
      d.setAuthTag(row.tag as Uint8Array);
      return Buffer.concat([d.update(row.cipher as Uint8Array),d.final()]).toString("utf8");
    }catch{throw Error("Schlüsseldatei oder gespeicherter Eintrag ungültig. Sicherung prüfen.");}
  }
  status(kind:Kind,scope:string){
    const row=this.db.prepare("SELECT verified FROM secrets WHERE kind=? AND scope=?").get(kind,scope);
    const stamp=String(row?.verified??"");
    const verified=kind==="curseforge-api-key"?(stamp.startsWith("search:")?stamp.slice(7):null):row?.verified??null;
    let expired=false;
    if(row&&kind.startsWith("hytale-")){
      const value=this.read(kind,scope)!;
      try{expired=!(JSON.parse(Buffer.from(value.split(".")[1],"base64url").toString()).exp*1000>Date.now());}catch{expired=true;}
    }
    return {...catalog[kind],kind,scope,status:!row?"fehlt":expired?"abgelaufen":verified?"geprüft":"gespeichert",verified};
  }
  requirements(t:Template,owner:string){
    return t.requirements.flatMap(r=>{
      if(r.type!=="secret")return [];
      const scope=scopeFor(r.validator,owner);
      return [{...this.status(r.validator,scope),title:r.label,purpose:r.purpose,url:r.url}];
    });
  }
  remove(kind:StoredKind,scope:string){this.db.prepare("DELETE FROM secrets WHERE kind=? AND scope=?").run(kind,scope);}
  forget(owner:string){if(owner!=="global")this.db.prepare("DELETE FROM secrets WHERE scope=?").run(owner);}
  bind(t:Template,from:string,to:string){
    for(const {kind,scope} of this.requirements(t,from)){
      if(scope==="global")continue;
      const value=this.read(kind,scope);
      if(value)this.save(kind,to,value);
    }
    this.forget(from);
  }
  async verify(kind:Kind,scope:string,request:typeof fetch=fetch){
    if(kind!=="curseforge-api-key"||scope!=="global")throw Error("Prüfung erst bei der Serveranmeldung möglich.");
    await this.searchPacks("",undefined,request);
  }
  async searchPacks(q:string,loader?:"forge"|"fabric"|"quilt"|"neoforge",request:typeof fetch=fetch){
    const kind="curseforge-api-key",scope="global",value=this.read(kind,scope);
    if(!value)throw Error("CurseForge-Key fehlt. Bitte unter „Tresor“ speichern.");
    const params=new URLSearchParams({gameId:"432",classId:"4471",pageSize:"12"});
    if(q)params.set("searchFilter",q);
    if(loader)params.set("modLoaderType",String({forge:1,fabric:4,quilt:5,neoforge:6}[loader]));
    let ok=false;
    try{
      const response=await request("https://api.curseforge.com/v1/mods/search?"+params,{
        headers:{"x-api-key":value,Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(12000)
      }).catch(()=>null);
      if(!response)throw Error("CurseForge nicht erreichbar. Verbindung prüfen und erneut versuchen.");
      const status=response.status;
      if(status===401)throw Error("CurseForge: Key fehlt oder ist ungültig (HTTP 401). Bitte unter „Tresor“ prüfen.");
      if(status===403)throw Error("CurseForge lehnt den Key für die Modpack-Suche ab (HTTP 403). Bitte Key und Freigabe für die Drittanbieter-API prüfen.");
      if(status===429)throw Error("CurseForge: Zu viele Anfragen (HTTP 429). Bitte später erneut versuchen.");
      if(status!==200)throw Error(`CurseForge: Modpack-Suche fehlgeschlagen (HTTP ${status}).`);
      const result=z.object({data:z.array(z.object({id:z.number(),downloadCount:z.number(),name:z.string(),summary:z.string(),slug:z.string(),logo:z.object({thumbnailUrl:z.string()}).nullish(),
        latestFiles:z.array(z.object({serverPackFileId:z.number().nullish(),gameVersions:z.array(z.string())}))}))}).safeParse(await response.json().catch(()=>null));
      if(!result.success)throw Error("CurseForge hat keine gültige Modpack-Liste geliefert (HTTP 200).");
      ok=true;
      return result.data.data;
    }finally{
      if(this.read(kind,scope)!==value)throw Error("Eintrag wurde inzwischen geändert.");
      this.db.prepare("UPDATE secrets SET verified=? WHERE kind=? AND scope=?").run(ok?"search:"+new Date().toISOString():null,kind,scope);
    }
  }
}
