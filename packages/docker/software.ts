import {execFile} from "node:child_process";
import {randomUUID} from "node:crypto";
import {setTimeout as delay} from "node:timers/promises";
import {z} from "zod";
import {portFree} from "./network.ts";

const profiles={
  node:["node:24-bookworm-slim","if test -f package-lock.json; then npm ci; else npm install; fi; npm run build --if-present","exec npm start"],
  python:["python:3.13-slim-bookworm","if test -f requirements.txt; then pip install --user -r requirements.txt; fi","exec python main.py"],
  java:["eclipse-temurin:25-jre","test -s app.jar","exec java -jar app.jar"],
  dotnet:["mcr.microsoft.com/dotnet/sdk:10.0","dotnet publish -c Release -o /tmp/publish -p:UseAppHost=false","set -- /tmp/publish/*.runtimeconfig.json; test \"$#\" = 1; exec dotnet \"${1%.runtimeconfig.json}.dll\""],
  ruby:["ruby:3.4-bookworm","bundle config set --local path /tmp/gems; bundle install","if test -f bin/rails; then exec bundle exec rails server -b 0.0.0.0 -p 8080; else exec bundle exec ruby app.rb; fi"]
};
export const softwareConfig=z.strictObject({
  name:z.string().trim().min(1).max(48).regex(/^[\p{L}\d _.-]+$/u),
  runtime:z.enum(["node","python","java","dotnet","ruby"]),
  repo:z.string().trim().transform(v=>v.replace(/^https:\/\/github\.com\//i,"").replace(/\.git$/,"")).pipe(z.string().regex(/^[\w-]{1,39}\/[\w-][\w.-]{0,99}$/)),
  branch:z.string().trim().regex(/^[\w-][\w./-]{0,99}$/).refine(v=>!v.includes("..")&&!v.includes("//")&&!v.endsWith("/")),
  port:z.int().min(1024).max(65535),auto:z.boolean()
});
export type AppConfig=z.infer<typeof softwareConfig>;
export type Software=AppConfig&{id:string;sha:string;container:string;failed?:boolean};
const label="local.gameserverpanel.software";
const limit=64*1024*1024;
export async function revision(config:AppConfig,token?:string){
  const headers:Record<string,string>={"User-Agent":"Spielhafen","Accept":"application/vnd.github+json"};
  if(token)headers.Authorization=`Bearer ${token}`;
  const url=`https://api.github.com/repos/${config.repo}/commits/${encodeURIComponent(config.branch)}`;
  const res=await fetch(url,{headers,redirect:"error",signal:AbortSignal.timeout(20000)});
  if(!res.ok)throw Error("GitHub: Repository, Branch, Leserechte und API-Limit prüfen.");
  return z.hash("sha1").parse((await res.json() as {sha:string}).sha);
}
export async function archive(config:AppConfig,sha:string,token?:string){
  const response=await fetch(`https://api.github.com/repos/${config.repo}/tarball/${sha}`,{
    headers:{"User-Agent":"Spielhafen",...(token?{Authorization:`Bearer ${token}`}:{})},redirect:"manual",signal:AbortSignal.timeout(20000)});
  const location=response.headers.get("location");
  if(response.status!==302||!location||new URL(location).origin!=="https://codeload.github.com")throw Error("GitHub-Download nicht verfügbar.");
  const file=await fetch(location,{redirect:"error",signal:AbortSignal.timeout(90000)});
  if(!file.ok||!file.body)throw Error("GitHub-Download fehlgeschlagen.");
  const chunks:Buffer[]=[];
  let bytes=0;
  const reader=file.body.getReader();
  for(;;){
    const {value,done}=await reader.read();
    if(done)break;
    bytes+=value.length;
    if(bytes>limit){await reader.cancel();throw Error("GitHub-Archiv größer als 64 MiB.");}
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}
function docker(args:string[],input?:Buffer,timeout=60000){
  return new Promise<string>((resolve,reject)=>{
    const child=execFile("docker",args,{timeout,windowsHide:true,maxBuffer:1024*1024},(err,out)=>{
      if(err)reject(Error("Docker-Vorgang fehlgeschlagen. Image, Port und Projektformat prüfen."));
      else resolve(out.trim());
    });
    child.stdin?.on("error",()=>{}).end(input);
  });
}
export function appArgs(config:AppConfig,id:string){
  const [image,build,start]=profiles[config.runtime];
  return ["create","--init","--label",`${label}=${id}`,"--name",`software-${randomUUID()}`,
    "--cap-drop","ALL","--security-opt","no-new-privileges","--user","1000:1000","--memory","2g","--cpus","2","--pids-limit","256",
    "--log-opt","max-size=5m","--log-opt","max-file=2","-p",`127.0.0.1:${config.port}:8080/tcp`,
    "-e","HOME=/tmp/home","-e","PORT=8080","-e","ASPNETCORE_URLS=http://0.0.0.0:8080",
    "--entrypoint","/bin/sh",image,"-ec",
    `mkdir -p /tmp/home /tmp/project; cd /tmp/project
     if ! test -f /tmp/built; then
       for n in $(seq 1 120); do test ! -f /tmp/upload || break; sleep 1; done
       test -f /tmp/upload
       ${build}
       touch /tmp/built
     fi
     ${start}`];
}
export async function appState(app:Software){
  const value=await docker(["inspect","--type","container","--format",`{{index .Config.Labels "${label}"}} {{.Id}} {{.State.Status}}`,app.container]);
  const [owner,id,state]=value.split(" ");
  if(owner!==app.id||id!==app.container)throw Error("Fremder Container.");
  return state;
}
export async function appControl(app:Software,action:"stop"|"start"|"delete"){
  const state=await appState(app);
  if(action==="delete"&&!["exited","created"].includes(state))throw Error("Anwendung zuerst stoppen.");
  await docker([action==="delete"?"rm":action,app.container]);
}
export async function deploy(config:AppConfig,id:string,sha:string,file:Buffer,old?:Software){
  if(!old&&!await portFree(config.port,"tcp"))throw Error("Port belegt.");
  const args=appArgs(config,id);
  const image=profiles[config.runtime][0];
  await docker(["image","inspect","--format","{{.Id}}",image]).catch(()=>docker(["pull","-q",image],undefined,600000));
  const container=await docker(args);
  const next={...config,id,sha,container,failed:false};
  let stopped=false;
  try{
    if(old&&await appState(old)==="running"){await appControl(old,"stop");stopped=true;}
    await docker(["start",container]);
    await docker(["exec","-i",container,"sh","-ec","mkdir -p /tmp/project; tar -xzf - --strip-components=1 --no-same-owner -C /tmp/project; touch /tmp/upload"],file,120000);
    for(let i=0;i<180;i++){
      if(await appState(next)!=="running")break;
      const ready=await docker(["exec",container,"bash","-c","test -f /tmp/built && exec 3<>/dev/tcp/127.0.0.1/8080 && echo ready"]).catch(()=>"");
      if(ready==="ready")return next;
      await delay(2000);
    }
    throw Error("Anwendung startet nicht. Startdatei, Abhängigkeiten und Port 8080 prüfen.");
  }catch(e){
    await docker(["rm","-f",container]).catch(()=>{});
    if(old&&stopped)await appControl(old,"start");
    throw e;
  }
}
