import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {readFileSync} from "node:fs";
import {parseTemplate,type Template} from "../templates/index.ts";
import {resolveRelease} from "../sources/minecraft.ts";
import type {Release} from "../sources/paper.ts";
import type {Instance} from "./paper.ts";
import {compareVersions,type UpdateCheck} from "./versions.ts";
import {GAME_IDS} from "./steam-games.ts";
import {terrariaRelease,tmodloaderRelease,tshockRelease,type TerrariaWorld} from "./terraria.ts";
import type {ManagedKind} from "./management.ts";

const exec=promisify(execFile);
export const STEAMCMD_IMAGE="spielhafen-steamcmd:1";
export const UPDATE_UNSUPPORTED_REASON="Für dieses Spiel ist keine automatische Update-Prüfung verfügbar (Version wird panelweit festgelegt oder es gibt keine öffentliche Versionsquelle).";

const steamTemplates:Partial<Record<ManagedKind,Template>>={};
for(const kind of [...GAME_IDS,"cs2","enshrouded"] as const)steamTemplates[kind]=parseTemplate(readFileSync(`templates/${kind}.yaml`,"utf8"));
export function steamInfo(kind:ManagedKind):{appId:number;name:string}|null{
  if(kind==="dayz"||kind==="arma-3")return null;
  const template=steamTemplates[kind];
  if(!template||template.source.kind!=="steamcmd")return null;
  return {appId:template.source.appId,name:template.name};
}

export function unsupportedUpdate(current:string,reason=UPDATE_UNSUPPORTED_REASON):UpdateCheck{
  return {available:null,current,canUpdate:false,error:reason};
}

export function formatSteamCheck(name:string,installedBuild:string|null,latestBuild:string|null,error?:string):UpdateCheck{
  const current=installedBuild?`Build ${installedBuild}`:"Build unbekannt";
  if(error)return {available:null,current,canUpdate:false,error};
  if(!latestBuild)return {available:null,current,canUpdate:false,error:`Steam hat für ${name} keine öffentliche Build-ID gemeldet.`};
  const latest=`Build ${latestBuild}`;
  if(!installedBuild)return {available:null,current,latest,canUpdate:false,detail:"Installierte Build-ID (appmanifest) nicht gefunden. Ein Update würde die neueste Version installieren; bitte Serverdateien prüfen."};
  const available=compareVersions(latestBuild,installedBuild)>0;
  return {available,current,latest,canUpdate:true,detail:available?`Steam-Build ${latestBuild} ist verfügbar (installiert ${installedBuild}). Konfiguration und Spielstände bleiben erhalten.`:`Steam-Build ${installedBuild} ist aktuell.`};
}

export function parseSteamAppInfo(output:string){
  const clean=output.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g,"").replace(/\r/g,"");
  const result:Record<number,string>={};
  const sectionRe=/AppID : (\d+), change number[^\n]*\n([\s\S]*?)(?=\nAppID : \d+, change number|$)/g;
  for(const match of clean.matchAll(sectionRe)){
    const id=Number(match[1]),body=match[2];
    const branches=/^\s*"branches"\s*$/m.exec(body);
    if(!branches)continue;
    const rest=body.slice(branches.index);
    const pub=/^\s*"public"\s*$/m.exec(rest);
    if(!pub)continue;
    const build=/^\s*"buildid"\s+"(\d+)"/m.exec(rest.slice(pub.index));
    if(build)result[id]=build[1];
  }
  return result;
}

async function ensureSteamcmdImage(){
  try{await exec("docker",["image","inspect",STEAMCMD_IMAGE],{timeout:30000,windowsHide:true});}
  catch{await exec("docker",["build","-q","-t",STEAMCMD_IMAGE,"images/steamcmd"],{timeout:600000,maxBuffer:4194304,windowsHide:true});}
}

/** Fragt für mehrere Steam-Apps gebündelt die neueste öffentliche Build-ID über SteamCMD ab (ohne Spieldownload). */
export async function fetchSteamBuilds(appIds:number[]):Promise<Record<number,string>>{
  const unique=[...new Set(appIds)];
  if(!unique.length)return {};
  await ensureSteamcmdImage();
  const {stdout,stderr}=await exec("docker",["run","--rm","--cap-drop","ALL","--security-opt","no-new-privileges",
    "--pids-limit","128","--memory","512m",STEAMCMD_IMAGE,"+login","anonymous","+app_info_update","1",
    ...unique.flatMap(id=>["+app_info_print",String(id)]),"+quit"],{timeout:180000,maxBuffer:33554432,windowsHide:true});
  const builds=parseSteamAppInfo(stdout+"\n"+stderr);
  if(!Object.keys(builds).length)throw Error("SteamCMD hat keine Build-Informationen geliefert. Steam-Erreichbarkeit prüfen.");
  return builds;
}

export type SteamManifestJob={key:string;volume:string;appId:number};
const MANIFEST_SCRIPT=`
const fs=require("node:fs"),path=require("node:path");
const jobs=JSON.parse(process.argv[1]),out={};
function find(dir,appId,depth){
  let entries;try{entries=fs.readdirSync(dir,{withFileTypes:true});}catch{return null;}
  const name="appmanifest_"+appId+".acf";
  for(const entry of entries){
    if(entry.isFile()&&entry.name===name){
      try{const match=/"buildid"\\s+"(\\d+)"/.exec(fs.readFileSync(path.join(dir,entry.name),"utf8"));if(match)return match[1];}catch{}
    }
  }
  if(depth<=0)return null;
  for(const entry of entries){
    if(entry.isDirectory()&&!entry.isSymbolicLink()){
      const found=find(path.join(dir,entry.name),appId,depth-1);if(found)return found;
    }
  }
  return null;
}
for(const job of jobs)out[job.key]=find(job.path,job.appId,4);
console.log(JSON.stringify(out));
`;
/** Liest installierte SteamCMD-Build-IDs (appmanifest) aus mehreren Servern in einem Hilfscontainer. */
export async function readSteamBuilds(jobs:SteamManifestJob[]):Promise<Record<string,string|null>>{
  if(!jobs.length)return {};
  const args=["run","--rm","--network","none","--read-only","--cap-drop","ALL","--security-opt","no-new-privileges","--pids-limit","64","--memory","256m"];
  for(const [index,job] of jobs.entries())args.push("-v",`${job.volume}:/m${index}:ro`);
  args.push("node:24-alpine","node","-e",MANIFEST_SCRIPT,JSON.stringify(jobs.map((job,index)=>({key:job.key,appId:job.appId,path:`/m${index}`}))));
  const {stdout}=await exec("docker",args,{timeout:60000,maxBuffer:1048576,windowsHide:true});
  return JSON.parse(stdout) as Record<string,string|null>;
}

const MINECRAFT_NAMES:Record<string,string>={paper:"Paper",purpur:"Purpur",vanilla:"Vanilla",fabric:"Fabric",quilt:"Quilt",forge:"Forge",neoforge:"NeoForge"};
/** Ermittelt, ob für eine Minecraft-Instanz ein neuer Build/Loader derselben Version oder eine neue Minecraft-Version verfügbar ist. */
export async function planMinecraftUpdate(i:Instance):Promise<{check:UpdateCheck;release?:Release}>{
  const kind=i.release.kind??"paper",name=MINECRAFT_NAMES[kind]??kind;
  const label=(release:Release)=>`${name} ${release.version}${release.build?` · Build ${release.build}`:""}${release.loader?` · Loader ${release.loader}`:""}`;
  const current=label(i.release);
  const newer=(candidate:Release)=>{
    const versionCompare=compareVersions(candidate.version,i.release.version);
    if(versionCompare!==0)return versionCompare>0;
    if(candidate.kind==="paper"||candidate.kind==="purpur")return (candidate.build??0)>(i.release.build??0);
    if(candidate.loader&&i.release.loader)return compareVersions(candidate.loader,i.release.loader)>0;
    return false;
  };
  const packPinned=!!i.release.pack;
  try{
    const same=await resolveRelease(kind,i.release.version);
    if(newer(same))return {release:same,check:{available:true,current,latest:label(same),canUpdate:true,
      detail:`Neuer Build bzw. Loader für Minecraft ${i.release.version} verfügbar. Konfiguration, Welten und Mods bleiben erhalten.`}};
    if(!packPinned){
      let newest:Release|undefined;
      try{newest=await resolveRelease(kind);}catch{newest=undefined;}
      if(newest&&compareVersions(newest.version,i.release.version)>0)
        return {release:newest,check:{available:true,current,latest:label(newest),canUpdate:true,
          detail:`Neue Minecraft-Version ${newest.version} verfügbar (installiert ${i.release.version}). Vor dem Update wird automatisch ein Backup erstellt; bei Startproblemen wird der vorherige Stand wiederhergestellt.`}};
    }
    return {check:{available:false,current,latest:current,canUpdate:true,
      detail:packPinned?"Modpack-Server: Die Minecraft-Version wird vom Modpack bestimmt; angeboten werden nur Build-Updates der gleichen Version.":`${name} ${i.release.version} ist aktuell.`}};
  }catch(e){
    return {check:{available:null,current,canUpdate:false,error:`Update-Prüfung fehlgeschlagen: ${e instanceof Error?e.message:String(e)}`}};
  }
}

export function terrariaUpdateBatch(fresh=false){
  let mods:ReturnType<typeof tmodloaderRelease>|undefined,shock:ReturnType<typeof tshockRelease>|undefined;
  return (w:TerrariaWorld)=>checkTerrariaUpdate(w,{
    mods:()=>mods??=tmodloaderRelease(fresh),
    shock:()=>shock??=tshockRelease(fresh)
  });
}
export async function checkTerrariaUpdate(w:TerrariaWorld,releases={mods:()=>tmodloaderRelease(),shock:()=>tshockRelease()}):Promise<UpdateCheck>{
  if(w.edition==="tmodloader"){
    const remote=await releases.mods();
    const newer=compareVersions(remote.version,w.version)>0;
    return {available:newer,current:w.version,latest:remote.version,canUpdate:true,
      detail:newer?`tModLoader ${remote.version} ist verfügbar. Konfiguration, Mods und Welten bleiben erhalten.`:"tModLoader ist aktuell."};
  }
  if(w.edition==="tshock"){
    const remote=await releases.shock();
    const newer=compareVersions(remote.version,w.version)>0;
    return {available:newer,current:w.version,latest:remote.version,canUpdate:true,
      detail:newer?`TShock ${remote.version} (Terraria ${remote.terrariaVersion}) ist verfügbar. Konfiguration, Welten, Rechte und Plugins unter ServerPlugins bleiben erhalten.`:"TShock ist aktuell."};
  }
  const remote=await terrariaRelease();
  const newer=compareVersions(remote.version,w.version)>0;
  return {available:newer,current:w.version,latest:remote.version,canUpdate:true,
    detail:newer?`Terraria ${remote.version} ist verfügbar. Konfiguration und Welten bleiben erhalten.`:"Terraria ist aktuell."};
}
