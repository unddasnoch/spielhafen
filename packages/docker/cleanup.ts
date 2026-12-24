import {execFile} from "node:child_process";
import {promisify} from "node:util";

const exec=promisify(execFile);
async function docker(...args:string[]){
  const {stdout}=await exec("docker",args,{timeout:300000,maxBuffer:8388608,windowsHide:true});
  return stdout.trim();
}
export function isOwnGameImage(repository:string,tag:string){
  return /^spielhafen-[a-z0-9-]+$/.test(repository)&&repository!=="spielhafen-panel"&&!!tag&&tag!=="<none>";
}
export type DockerCleanupResult={removedImages:string[];dangling:string;buildCache:string};
export type DockerCleanupOptions={forceUnusedImages?:boolean;maxImageAgeHours?:number;pruneAllBuildCache?:boolean;buildCacheUntil?:string};

export async function removeImageIfUnused(image:string){
  try{await docker("image","rm",image);return true;}catch{return false;}
}
async function usedImageIds(){
  const ids=(await docker("ps","-aq","--no-trunc")).split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
  if(!ids.length)return new Set<string>();
  const values=(await docker("inspect","--format","{{.Image}}",...ids)).split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
  return new Set(values);
}
export async function cleanupDocker(options:DockerCleanupOptions={}):Promise<DockerCleanupResult>{
  const result:DockerCleanupResult={removedImages:[],dangling:"",buildCache:""};
  const rows=(await docker("images","--no-trunc","--format","{{.ID}}|{{.Repository}}|{{.Tag}}")).split(/\r?\n/).filter(Boolean)
    .map(line=>{const [id,repository,tag]=line.split("|");return {id,repository,tag};})
    .filter(row=>row.id&&isOwnGameImage(row.repository,row.tag));
  const used=await usedImageIds();
  const maxAge=options.forceUnusedImages?0:(options.maxImageAgeHours??24*7)*3600000;
  const now=Date.now(),seen=new Set<string>();
  for(const row of rows){
    const name=`${row.repository}:${row.tag}`;
    if(seen.has(name)||used.has(row.id))continue;
    seen.add(name);
    if(maxAge>0){
      const raw=await docker("image","inspect","--format","{{.Created}}",row.id).catch(()=>"");
      const created=Date.parse(raw.replace(/(\.\d{3})\d+/,"$1"));
      if(!Number.isFinite(created)||now-created<maxAge)continue;
    }
    try{
      await docker("image","rm",name);
      result.removedImages.push(name);
    }catch{}
  }
  try{result.dangling=await docker("image","prune","-f");}catch{}
  try{
    let raw="";
    if(options.pruneAllBuildCache)raw=await docker("builder","prune","-f");
    else if(options.buildCacheUntil)raw=await docker("builder","prune","-f","--filter",`until=${options.buildCacheUntil}`);
    if(raw)result.buildCache=raw.split(/\r?\n/).filter(Boolean).at(-1)??raw;
  }catch{}
  return result;
}
