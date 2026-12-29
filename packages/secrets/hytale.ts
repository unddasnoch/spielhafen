import type {DatabaseSync} from "node:sqlite";
import type {Vault} from "./vault.ts";
import {z} from "zod";

const oauth="https://oauth.accounts.hytale.com/oauth2/";
const verificationPages=new Set([oauth+"device/verify","https://accounts.hytale.com/device"]);
export function verificationUrl(value:unknown,code:string){
  const url=new URL(z.string().parse(value));
  if(!verificationPages.has(url.origin+url.pathname)||url.username||url.password||
    url.searchParams.get("user_code")!==code||url.searchParams.size!==1||url.hash)throw Error("Invalid Hytale verification URL");
  return url.href;
}
const login="Bitte Hytale im Tresor erneut verbinden.";
const token=z.string().regex(/^[!-~]{1,32768}$/);
const profile=z.object({uuid:z.uuid(),username:z.string()});
type Account={access:string;refresh:string;expires:number;uuid?:string};
type Flow={url?:string;code?:string;error?:string;profiles?:z.infer<typeof profile>[];until:number};

async function request(url:string,init:RequestInit){
  const res=await fetch(url,{...init,redirect:"error",signal:AbortSignal.timeout(12000)});
  const data=await res.json() as Record<string,unknown>;
  if(!res.ok&&!data.error)throw Error(login);
  return data;
}
const form=(path:string,fields:Record<string,string>)=>request(oauth+path,{
  method:"POST",body:new URLSearchParams({client_id:"hytale-server",...fields})
});

export class HytaleAuth{
  private flows=new Map<string,Flow>();
  private db:DatabaseSync;
  private vault:Vault;
  constructor(db:DatabaseSync,vault:Vault){
    this.db=db;this.vault=vault;
    db.exec("CREATE TABLE IF NOT EXISTS hytale_refresh(owner TEXT PRIMARY KEY, until_ms INTEGER)");
  }
  private read(owner:string):Account|undefined{
    const bytes=this.vault.readBytes("hytale-oauth",owner);
    return bytes&&JSON.parse(bytes.toString())||undefined;
  }
  connected(owner:string){return !!this.read(owner)?.uuid;}
  cancel(owner:string){this.flows.delete(owner);}
  manual(owner:string){
    this.cancel(owner);
    this.vault.remove("hytale-oauth",owner);
  }
  status(owner:string){
    const flow=this.flows.get(owner);
    if(flow&&flow.until<=Date.now()){this.cancel(owner);return {error:login};}
    return flow??{connected:this.connected(owner)};
  }
  private save(owner:string,data:Record<string,unknown>,uuid?:string){
    const account={access:token.parse(data.access_token),refresh:token.parse(data.refresh_token),
      expires:Date.now()+1000*(Number(data.expires_in)||3600),uuid};
    this.vault.saveHytale(owner,account);
    return account;
  }
  select(owner:string,uuid:string){
    const flow=this.flows.get(owner),account=this.read(owner);
    if(!account||!flow||flow.until<=Date.now()||!flow.profiles?.some(p=>p.uuid===uuid))throw Error(login);
    this.vault.saveHytale(owner,{...account,uuid});
    this.vault.remove("hytale-session",owner);
    this.vault.remove("hytale-identity",owner);
    this.cancel(owner);
  }
  async begin(owner:string){
    const flow:Flow={until:Date.now()+900000};
    this.flows.set(owner,flow);
    try{
      const d=await form("device/auth",{scope:"openid offline auth:server"});
      const code=token.parse(d.user_code);
      const url=verificationUrl(d.verification_uri_complete,code);
      const device=token.parse(d.device_code);
      flow.code=code;flow.url=url;
      flow.until=Date.now()+Math.min(900,Number(d.expires_in)||900)*1000;
      let delay=Math.max(5,Number(d.interval)||5)*1000;
      const active=()=>this.flows.get(owner)===flow&&Date.now()<flow.until;
      const poll=async()=>{
        if(!active())return;
        try{
          const result=await form("token",{grant_type:"urn:ietf:params:oauth:grant-type:device_code",device_code:device});
          if(!active())return;
          if(result.error==="slow_down")delay+=5000;
          if(result.error==="slow_down"||result.error==="authorization_pending"){
            setTimeout(poll,delay).unref();return;
          }
          if(result.error)throw Error();
          const account=this.save(owner,result);
          const data=await request("https://account-data.hytale.com/my-account/get-profiles",
            {headers:{Authorization:`Bearer ${account.access}`}});
          if(!active())return;
          flow.profiles=z.array(profile).min(1).parse(data.profiles);
          delete flow.url;delete flow.code;
          if(flow.profiles.length===1)this.select(owner,flow.profiles[0].uuid);
        }catch{flow.error=login;delete flow.url;delete flow.code;}
      };
      setTimeout(poll,delay).unref();
    }catch{flow.error="device";}
  }
  async session(owner:string,refreshOnly=false){
    const until=Date.now()+60000;
    const lock=this.db.prepare(`INSERT INTO hytale_refresh VALUES(?,?) ON CONFLICT(owner)
      DO UPDATE SET until_ms=excluded.until_ms WHERE until_ms<?`).run(owner,until,Date.now());
    if(!lock.changes)throw Error("Hytale-Anmeldung läuft bereits.");
    try{
      let account=this.read(owner);
      if(!account?.uuid)throw Error();
      if(account.expires<Date.now()+60000){
        const next=await form("token",{grant_type:"refresh_token",refresh_token:account.refresh});
        if(this.read(owner)?.refresh!==account.refresh)throw Error();
        account=this.save(owner,next,account.uuid);
      }
      if(refreshOnly)return "";
      const data=await request("https://sessions.hytale.com/game-session/new",{method:"POST",
        headers:{Authorization:`Bearer ${account.access}`,"Content-Type":"application/json"},
        body:JSON.stringify({uuid:account.uuid})});
      return token.parse(data.sessionToken)+"\n"+token.parse(data.identityToken);
    }catch{throw Error(login);}
    finally{this.db.prepare("DELETE FROM hytale_refresh WHERE owner=? AND until_ms=?").run(owner,until);}
  }
}
