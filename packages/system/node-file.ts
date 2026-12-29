import {randomUUID} from "node:crypto";
import {z} from "zod";
import {managedFile,managedConfigSpecs,managedRunningState,readManagedConfig,writeManagedConfig,writeManagedFile,type ManagedServer} from "../docker/management.ts";

const paths=["motd.txt","rules.txt","welcome.txt","server/tshock/motd.txt","server/tshock/rules.txt"];
const allowedKeys=new Set(["motd","maxplayers","max-players","max_players","difficulty","view-distance","pvp","server-name","description"]);
export const documentText=z.string().max(8192).refine(value=>!value.includes("\0")&&Buffer.byteLength(value)<=8192);
export const documentFrame=z.strictObject({
  server:z.uuid(),grant:z.uuid(),expires:z.int().positive(),path:z.string().max(256),field:z.string().max(128).optional(),
  editable:z.boolean(),text:documentText
});
export type SharedDocument=z.infer<typeof documentFrame>&{hash:string};

export async function documentChoices(target:ManagedServer){
  if(await managedRunningState(target)!=="stopped")throw Error("Server zuerst stoppen.");
  const choices:{path:string;field?:string}[]=[];
  for(const path of paths){
    if(path.startsWith("server/tshock/")&&!(target.kind==="terraria"&&target.server.edition==="tshock"))continue;
    const file=await managedFile(target,path).catch(()=>null);
    if(file&&file.size<=8192)choices.push({path});
  }
  if(target.kind==="terraria"&&target.server.edition==="tshock")return choices;
  for(const spec of managedConfigSpecs(target.kind)){
    const config=await readManagedConfig(target,spec.path).catch(()=>null);
    if(!config?.exists)continue;
    for(const option of config.options){
      const field=option.key.join(".");
      if(option.type!=="password"&&allowedKeys.has(field)&&Object.hasOwn(config.values,field))
        choices.push({path:spec.path,field});
    }
  }
  return choices;
}

export async function prepareDocument(target:ManagedServer,path:string,field:string|undefined,editable:boolean):Promise<SharedDocument>{
  if(await managedRunningState(target)!=="stopped")throw Error("Server zuerst stoppen.");
  let text:string,hash:string;
  if(field!==undefined){
    if(!allowedKeys.has(field)||target.kind==="terraria"&&target.server.edition==="tshock")throw Error("Freigabe nicht möglich.");
    const config=await readManagedConfig(target,path);
    if(!config.exists||!config.options.some(o=>o.key.join(".")===field&&o.type!=="password")||!Object.hasOwn(config.values,field))
      throw Error("Freigabe nicht möglich.");
    text=(config.values as Record<string,string>)[field];
    hash=config.hash;
  }else{
    if(!paths.includes(path)||path.startsWith("server/tshock/")&&!(target.kind==="terraria"&&target.server.edition==="tshock"))
      throw Error("Freigabe nicht möglich.");
    const file=await managedFile(target,path);
    text=file.text;hash=file.hash;
    editable=editable&&file.editable;
  }
  if(!documentText.safeParse(text).success||/password|secret|token|private.key|:\/\/[^/\s]+@/i.test(text))throw Error("Freigabe nicht möglich.");
  return {server:target.server.owner,path,field,text,hash,editable,grant:randomUUID(),expires:Date.now()+600000};
}

export async function writeDocument(target:ManagedServer,document:SharedDocument,text:string){
  if(document.server!==target.server.owner||!document.editable||Date.now()>=document.expires)throw Error("Freigabe nicht möglich.");
  if(document.field){
    if(text.length>256||/[\r\n]/.test(text))throw Error("Ungültige Einstellung.");
    await writeManagedConfig(target,document.path,{[document.field]:text},document.hash);
  }else await writeManagedFile(target,document.path,text,document.hash);
}
