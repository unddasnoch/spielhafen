import {execFileSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import {resolve} from "node:path";

process.chdir(resolve(import.meta.dirname,".."));
const url="http://127.0.0.1:3001";
const run=(file,args,live=false)=>execFileSync(file,args,{
  encoding:"utf8",stdio:live?"inherit":["ignore","pipe","inherit"],windowsHide:true
})?.trim();
const docker=(...args)=>run("docker",args);
const ps=command=>run("powershell.exe",["-NoProfile","-NonInteractive","-Command",command]);
const compose=(project,...args)=>run("docker",["compose","-f","docker-compose.yml","-p",project,...args],true);
const project="spielhafen-test-"+randomUUID().slice(0,12);
const ids=docker("ps","-aq").split(/\s+/).filter(Boolean);
const containers=ids.length?JSON.parse(docker("inspect",...ids)):[];
const label=(c,key)=>c.Config.Labels?.[key];
const panels=containers.filter(c=>/^spielhafen-test-[a-z0-9-]+$/.test(label(c,"com.docker.compose.project"))&&
  label(c,"com.docker.compose.service")==="panel"&&c.Config.Image==="spielhafen-panel:local"&&
  label(c,"com.docker.compose.project.working_dir")?.toLowerCase()===process.cwd().toLowerCase());
if(panels.length>1)throw Error("Mehrere Testinstallationen gefunden.");
const panel=panels[0],remove=[],images=new Set();
if(panel){
  const old=label(panel,"com.docker.compose.project");
  if(!panel.Mounts.some(m=>m.Name===old+"_panel-data"&&m.Destination==="/data"))throw Error("Unbekanntes Datenvolume.");
  const owned=JSON.parse(docker("exec",panel.Id,"node","--no-warnings","-e",`
    const db=new (require('node:sqlite').DatabaseSync)('/data/panel.db',{readOnly:true});
    const result=[];
    function scan(v){
      if(!v||typeof v!=='object')return;
      if(v.owner&&v.container)result.push([v.owner,v.container]);
      Object.values(v).forEach(scan);
    }
    for(const {k,v} of db.prepare("SELECT k,v FROM settings").all()){
      if(k==='setupRelayStarted')result.push(['relay',JSON.parse(v)]);
      else scan(JSON.parse(v));
    }
    console.log(JSON.stringify(result));`));
  for(const c of containers){
    const relay=c.Name==="/spielhafen-playit"&&label(c,"local.spielhafen.service")==="spielhafen-playit"&&
      owned.some(([key,id])=>key==="relay"&&id===c.Id);
    const game=owned.some(([owner,name])=>(name===c.Id||"/"+name===c.Name)&&Object.entries(c.Config.Labels??{}).some(
      ([k,v])=>k.startsWith("local.gameserverpanel.")&&v===owner));
    if(game||relay)remove.push(c.Id);
  }
  for(const c of containers.filter(c=>remove.includes(c.Id))){
    if(!containers.some(other=>other.Image===c.Image&&!remove.includes(other.Id))&&
      docker("image","inspect","--format","{{.Id}}",c.Config.Image)===c.Image)images.add(c.Config.Image);
  }
  images.add(panel.Config.Image);
}
if(containers.some(c=>c!==panel&&!remove.includes(c.Id)&&
  (c.Config.Image==="spielhafen-panel:local"||c.Name==="/spielhafen-playit"||c.NetworkSettings.Ports?.["3000/tcp"]?.some(p=>p.HostPort==="3001"))))
  throw Error("Fremde oder nicht eindeutig zugeordnete Installation. Abbruch.");
const ip=ps(`Get-NetIPConfiguration | Where-Object IPv4DefaultGateway | ForEach-Object {$_.IPv4Address.IPAddress} | Where-Object {$_ -match '^(192\\.168\\.|10\\.|172\\.(1[6-9]|2[0-9]|3[01])\\.)'} | Select-Object -First 1`);
Object.assign(process.env,{PANEL_BIND:"127.0.0.1",PANEL_PORT:"3001",DOCKER_GID:"0",GAME_LAN_IP:ip});
if(panel)compose(label(panel,"com.docker.compose.project"),"down","--timeout","25");
if(remove.length){
  docker("stop","-t","90",...remove);
  docker("rm",...remove);
}
if(images.size)docker("image","rm",...images);
compose(project,"up","-d","--build","--wait","--wait-timeout","120");
const response=await fetch(url+"/api/auth",{redirect:"error",signal:AbortSignal.timeout(5000)});
const auth=await response.json();
if(!response.ok||auth.setup!==true||auth.authenticated!==false||auth.onboarded!==false)
  throw Error("Frische Ersteinrichtung nicht bestätigt.");
console.log("Bereit:",url);
ps(`Start-Process '${url}/'`);
