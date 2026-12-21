import {createCipheriv,createDecipheriv,randomBytes,createHash} from "node:crypto";
import {mkdirSync,readFileSync,writeFileSync,existsSync} from "node:fs";
import {dirname,join,resolve} from "node:path";
import {homedir} from "node:os";
import type {DatabaseSync} from "node:sqlite";
import type {Template} from "../templates/index.ts";
import {z} from "zod";

export const kinds=z.enum(["curseforge-api-key","steam-token","server-key","game-key"]);
type Kind=z.infer<typeof kinds>;
export const catalog={
  "curseforge-api-key":{title:"CurseForge-API-Key",description:"Zugang zur CurseForge-API.",purpose:"Suche und Download von Modpacks in Etappe 5b.",url:"https://console.curseforge.com/"},
  "steam-token":{title:"Steam-Server-Token (GSLT)",description:"Verknüpft einen Spielserver mit deinem Steam-Konto.",purpose:"Anmeldung eines CS2-Servers in Etappe 8. Pro Server ein Token.",url:"https://steamcommunity.com/dev/managegameservers"},
  "server-key":{title:"Serverschlüssel",description:"Individueller Schlüssel des Anbieters.",purpose:"Aktivierung dieses Spielservers.",url:""},
  "game-key":{title:"Spielschlüssel",description:"Lizenz des jeweiligen Spiels.",purpose:"Lizenznachweis für diesen Server.",url:""}
};
export const scopeFor=(kind:Kind,owner:string)=>kind==="curseforge-api-key"?"global":owner;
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
    for(const row of db.prepare("SELECT kind,scope FROM secrets").all())this.read(row.kind as Kind,String(row.scope));
  }
  save(kind:Kind,scope:string,value:string){
    if(!/^[\x21-\x7e]{8,4096}$/.test(value)||kind==="steam-token"&&!/^[a-f0-9]{32}$/i.test(value))
      throw Error("Ungültiges Format. Schlüssel ohne Leerzeichen prüfen.");
    if(!scope||scopeFor(kind,scope)!==scope||kind!=="curseforge-api-key"&&scope==="global")throw Error("Ungültige Zuordnung.");
    const iv=randomBytes(12);
    const c=createCipheriv("aes-256-gcm",this.#key,iv);
    c.setAAD(Buffer.from(JSON.stringify([kind,scope])));
    const bytes=Buffer.concat([c.update(value,"utf8"),c.final()]);
    this.db.prepare("INSERT OR REPLACE INTO secrets VALUES(?,?,?,?,?,NULL)").run(kind,scope,iv,c.getAuthTag(),bytes);
  }
  read(kind:Kind,scope:string){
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
    return {...catalog[kind],kind,scope,status:!row?"fehlt":row.verified?"geprüft":"gespeichert",verified:row?.verified??null};
  }
  requirements(t:Template,owner:string){
    return t.requirements.flatMap(r=>{
      if(r.type!=="secret")return [];
      const scope=scopeFor(r.validator,owner);
      return [{...this.status(r.validator,scope),title:r.label,purpose:r.purpose,url:r.url}];
    });
  }
  remove(kind:Kind,scope:string){this.db.prepare("DELETE FROM secrets WHERE kind=? AND scope=?").run(kind,scope);}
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
    const value=this.read(kind,scope);
    if(!value||kind!=="curseforge-api-key")throw Error("Prüfung erst bei der Serveranmeldung möglich.");
    const response=await request("https://api.curseforge.com/v1/games/432",{
      headers:{"x-api-key":value},redirect:"error",signal:AbortSignal.timeout(10000)
    }).catch(()=>null);
    if(!response)throw Error("CurseForge nicht erreichbar. Später erneut versuchen.");
    const body=await response.json().catch(()=>null) as {data?:{id:number}}|null;
    if(this.read(kind,scope)!==value)throw Error("Eintrag wurde inzwischen geändert.");
    const ok=response.ok&&body?.data?.id===432;
    this.db.prepare("UPDATE secrets SET verified=? WHERE kind=? AND scope=?").run(ok?new Date().toISOString():null,kind,scope);
    if(!ok)throw Error("CurseForge hat den Schlüssel nicht bestätigt. Zugang und Berechtigung prüfen.");
  }
}
