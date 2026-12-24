import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {parse} from "yaml";
import {z} from "zod";
import {latest,releases,sha,download,type Release} from "./paper.ts";
import {paperJava} from "../templates/paper.ts";
import {timeoutSignal} from "../docker/cancellation.ts";

export const kindSchema=z.enum(["paper","purpur","vanilla","fabric","quilt","forge","neoforge"]);
export type Kind=z.infer<typeof kindSchema>;
const profile=z.strictObject({id:kindSchema,label:z.string(),content:z.enum(["none","plugins","mods"]),provider:z.string()});
export const profiles=z.strictObject({schema:z.literal(1),profiles:z.array(profile).length(7)})
  .parse(parse(readFileSync("templates/minecraft.yaml","utf8"))).profiles;
if(new Set(profiles.map(p=>p.id)).size!==7)throw Error("Doppelte Serverart.");
const numeric=/^\d+\.\d+(?:\.\d+){0,2}$/;
const newest=(a:string,b:string)=>b.localeCompare(a,"en",{numeric:true});
const simple=z.string().regex(numeric);
const noVersion=()=>{throw Error("Keine passende stabile Version verfügbar. Andere Minecraft-Version wählen.");};
async function get(url:string){
  const res=await fetch(url,{signal:timeoutSignal(60000),redirect:"error",headers:{"User-Agent":"Spielhafen/0.5"}});
  if(!res.ok)throw Error(`Download von ${new URL(url).hostname} fehlgeschlagen (HTTP ${res.status}). Später erneut versuchen.`);
  return res;
}
const json=async(url:string)=> (await get(url)).json() as Promise<any>;
const manifest="https://piston-meta.mojang.com/mc/game/version_manifest_v2.json";
const purpur="https://api.purpurmc.org/v2/purpur";
const neo="https://maven.neoforged.net/releases/net/neoforged/neoforge";
const meta={quilt:"https://meta.quiltmc.org/v3/versions",fabric:"https://meta.fabricmc.net/v2/versions"};
const promos="https://files.minecraftforge.net/net/minecraftforge/forge/promotions_slim.json";
const forgeMeta="https://maven.minecraftforge.net/net/minecraftforge/forge/maven-metadata.xml";
const forgeMin="1.7.10";
const forgeLoader=/^\d+(?:\.\d+){1,3}(?:-\d+(?:\.\d+){1,3})?$/;
const forgeLoaderSchema=z.string().regex(forgeLoader);
export function parseForgeVersions(promo:any,xml:string){
  const recommended=new Map<string,string>();
  for(const [key,value] of Object.entries(promo?.promos??{}))
    if(key.endsWith("-recommended")&&typeof value==="string"&&simple.safeParse(value).success)
      recommended.set(key.slice(0,-"-recommended".length),value);
  const latest=new Map<string,string>(),available=new Map<string,Set<string>>();
  for(const match of xml.matchAll(/<version>([^<]+)<\/version>/g)){
    const parts=/^(\d+\.\d+(?:\.\d+)?)-(.+)$/.exec(match[1]);
    if(!parts||!numeric.test(parts[1])||newest(parts[1],forgeMin)>0||!forgeLoader.test(parts[2]))continue;
    const current=latest.get(parts[1]);
    if(!current||newest(current,parts[2])>0)latest.set(parts[1],parts[2]);
    if(!available.has(parts[1]))available.set(parts[1],new Set());
    available.get(parts[1])!.add(parts[2]);
  }
  return new Map([...latest].map(([mc,loader])=>{
    const promoted=recommended.get(mc);
    return [mc,promoted&&available.get(mc)?.has(promoted)?promoted:loader];
  }));
}
async function forgeChoices(){
  const [promo,xml]=await Promise.all([json(promos),get(forgeMeta).then(r=>r.text())]);
  return parseForgeVersions(promo,xml);
}
type Game={id:string;type:string;url:string;sha1:string};
async function games(min="1.2.5"):Promise<Game[]>{
  return (await json(manifest)).versions.filter((v:Game)=>v.type==="release"&&numeric.test(v.id)&&newest(v.id,min)<=0);
}
export function runtimeJava(major:number){
  if(!Number.isInteger(major)||major<8)throw Error("Keine unterstützte Java-Laufzeit für diese Minecraft-Version.");
  if(major<=8)return 8;
  if(major<=17)return 17;
  if(major<=21)return 21;
  return 25;
}
export function minecraftJava(version:string,major?:number){
  if(typeof major==="number"&&major>=8)return runtimeJava(major);
  const match=/^(\d+)\.(\d+)(?:\.(\d+))?$/.exec(version);
  if(!match)throw Error("Keine unterstützte Java-Laufzeit für diese Minecraft-Version.");
  const [,a,b,c]=match.map(Number),gameMajor=a,minor=b,patch=c||0;
  if(gameMajor===26)return 25;
  if(gameMajor!==1)throw Error("Keine unterstützte Java-Laufzeit für diese Minecraft-Version.");
  if(minor>=21||minor===20&&patch>=5)return 21;
  if(minor>=17)return 17;
  return 8;
}
export const kindMin:{[K in Kind]:string}={paper:"1.7.10",purpur:"1.14.1",vanilla:"1.2.5",fabric:"1.14",quilt:"1.14.4",forge:"1.7.10",neoforge:"1.20.1"};
export function neoGame(loader:string){
  const [major,minor,patch]=loader.split(".").map(Number);
  return major>=26?`${major}.${minor}${patch?"."+patch:""}`:`1.${major}${minor?"."+minor:""}`;
}
async function choices(kind:Exclude<Kind,"paper">,all:Game[]){
  const options=new Map<string,string>();
  const put=(mc:string,loader="")=>{if(!options.has(mc))options.set(mc,loader);};
  if(kind==="vanilla")all.forEach(g=>put(g.id));
  if(kind==="purpur"){
    const data=await json(purpur);
    for(const v of data.versions)if(newest(v,data.metadata.current)>=0)put(v);
  }
  if(kind==="fabric"||kind==="quilt"){
    for(const v of await json(`${meta[kind]}/game`))if(v.stable)put(v.version);
  }
  if(kind==="forge"){
    for(const [mc,loader] of await forgeChoices())put(mc,loader);
  }
  if(kind==="neoforge"){
    const [xml,legacyXml]=await Promise.all([
      get(`${neo}/maven-metadata.xml`).then(r=>r.text()),
      get("https://maven.neoforged.net/releases/net/neoforged/forge/maven-metadata.xml").then(r=>r.text())
    ]);
    const versions=[...xml.matchAll(/<version>([\d.]+)<\/version>/g)].map(m=>m[1]).filter(v=>numeric.test(v)).sort(newest);
    for(const v of versions)put(neoGame(v),v);
    const legacy=[...legacyXml.matchAll(/<version>(1\.20\.1-47\.1\.\d+)<\/version>/g)].map(m=>m[1]).sort(newest)[0];
    if(legacy)put("1.20.1",legacy);
  }
  return all.filter(g=>options.has(g.id)).map(g=>({...g,loader:options.get(g.id)!}));
}
export async function versionList(kind:Kind){
  if(kind!=="paper")return (await choices(kind,await games(kindMin[kind]))).map(x=>x.id);
  const [groups,stable]=await Promise.all([releases(),latest()]);
  return [...new Set(Object.values(groups).flat())].filter(v=>numeric.test(v)&&newest(v,stable.version)>=0).sort(newest);
}
export async function resolveRelease(kind:Kind,requested?:string,pin?:string):Promise<Release>{
  if(pin)(kind==="forge"?forgeLoaderSchema:simple).parse(pin);
  if(kind==="paper")return {...await latest(requested),kind};
  const all=await games(kindMin[kind]);
  const game=pin&&(kind==="forge"||kind==="neoforge")?all.map(g=>({...g,loader:pin})).find(g=>g.id===requested):
    (await choices(kind,all)).find(g=>!requested||g.id===requested);
  if(!game)return noVersion();
  if(!/^https:\/\/piston-meta\.mojang\.com\/v1\/packages\/[a-f0-9]{40}\//.test(game.url))return noVersion();
  const metadata=await (await get(game.url)).text();
  if(createHash("sha1").update(metadata).digest("hex")!==game.sha1)throw Error("Versionsdaten beschädigt.");
  const data=JSON.parse(metadata),version=game.id;
  const r:Release={version,kind,java:minecraftJava(version,data.javaVersion?.majorVersion),
    build:0,url:"",size:0,checksums:{sha256:""}};
  if(kind==="vanilla"){
    const server=data.downloads.server;
    r.url=z.string().regex(/^https:\/\/(?:piston-data|launcher)\.mojang\.com\/v1\/objects\/[a-f0-9]{40}\/server\.jar$/).parse(server.url);
    r.size=server.size;r.digest={algorithm:"sha1",value:server.sha1};
  }else if(kind==="purpur"){
    const b=await json(`${purpur}/${version}/latest`);
    if(b.result!=="SUCCESS")return noVersion();
    r.build=z.coerce.number().int().positive().parse(b.build);
    r.url=`${purpur}/${version}/${r.build}/download`;
    r.digest={algorithm:"md5",value:b.md5};
    r.java=paperJava(version);
  }else if(kind==="fabric"||kind==="quilt"){
    const [loaders,installers]=await Promise.all([json(`${meta[kind]}/loader/${version}`),json(`${meta[kind]}/installer`)]);
    const stable=(x:{version:string;stable?:boolean})=>numeric.test(x.version)&&x.stable!==false;
    const loader=loaders.filter((l:any)=>pin?l.loader.version===pin:stable(l.loader)).sort((a:any,b:any)=>newest(a.loader.version,b.loader.version))[0];
    const installer=installers.filter(stable).sort((a:any,b:any)=>newest(a.version,b.version))[0];
    if(!loader||!installer)return noVersion();
    r.loader=simple.parse(loader.loader.version);r.installer=simple.parse(installer.version);
    if((loader.launcherMeta?.min_java_version??0)>r.java)return noVersion();
    if(kind==="fabric")r.url=`${meta.fabric}/loader/${version}/${r.loader}/${r.installer}/server/jar`;
    else{
      r.url=`https://maven.quiltmc.org/repository/release/org/quiltmc/quilt-installer/${r.installer}/quilt-installer-${r.installer}.jar`;
      r.checksums.sha256=z.hash("sha256").parse(installer.hashes.sha256);
    }
  }else{
    const forge=kind==="forge",neoLegacy=!forge&&game.loader.includes("-");
    r.loader=(forge||neoLegacy?forgeLoaderSchema:simple).parse(game.loader);
    if(!forge&&!neoLegacy&&neoGame(r.loader)!==version)return noVersion();
    const id=forge?`${version}-${r.loader}`:r.loader;
    r.url=forge?`https://maven.minecraftforge.net/net/minecraftforge/forge/${id}/forge-${id}-installer.jar`:
      neoLegacy?`https://maven.neoforged.net/releases/net/neoforged/forge/${id}/forge-${id}-installer.jar`:
      `${neo}/${id}/neoforge-${id}-installer.jar`;
    const algorithm=forge||neoLegacy?"sha1":"sha256";
    r.digest={algorithm,value:(await (await get(`${r.url}.${algorithm}`)).text()).trim().split(/\s+/)[0]};
  }
  return r;
}
export async function artifact(r:Release){
  if(!r.kind||r.kind==="paper")return download(r);
  const response=await get(r.url);
  const bytes=Buffer.from(await response.arrayBuffer());
  if(bytes.length>200_000_000||bytes.length<1024||bytes[0]!==80||bytes[1]!==75||
    r.size&&r.size!==bytes.length||r.checksums.sha256&&sha(bytes)!==r.checksums.sha256||
    r.digest&&createHash(r.digest.algorithm).update(bytes).digest("hex")!==r.digest.value)
    throw Error("Serverdatei konnte nicht verifiziert werden. Download wiederholen.");
  r.checksums.sha256=sha(bytes);r.size=bytes.length;
  return bytes;
}
