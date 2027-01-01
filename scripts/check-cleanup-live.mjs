import {execFileSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import assert from "node:assert/strict";

const owner=randomUUID(),tag="spielhafen-g17:"+owner,label="local.spielhafen.owner="+owner;
const dir=mkdtempSync(join(tmpdir(),"g17-"));
const docker=(...args)=>execFileSync("docker",args,{encoding:"utf8",timeout:180000}).trim();
const containers=new Set();
let image;
try{
 writeFileSync(join(dir,"Dockerfile"),`FROM node:24-alpine
LABEL ${label}
RUN echo ${owner} >/fixture
CMD ["node","-e","setInterval(()=>{},1000)"]
`);
 docker("build","-q","-t",tag,dir);
 image=docker("image","inspect","-f","{{.Id}}",tag);
 const create=()=>{
  const id=docker("create","--network","none","--label",label,tag);
  containers.add(id);return id;
 };
 const check=remove=>console.log(docker("run","--rm","--network","none","-v",`${process.cwd()}/backend:/src:ro`,
  "-v","/var/run/docker.sock:/var/run/docker.sock","-e","SH_G17_ID="+image,"-e","SH_G17_OWNER="+owner,
  "-e","SH_G17_REMOVE="+(remove?"yes":"no"),"spielhafen-v2:g17-build","go","test","-count=1","-run","^TestCleanupLive$","-v","./internal/engine"));
 const live=create(),stopped=create();
 docker("start",live,stopped);
 docker("stop","-t","1",stopped);
 assert.equal(docker("inspect","-f","{{.State.Status}}",stopped),"exited");
 check(false);
 docker("rm","-f",live);containers.delete(live);
 check(false);
 docker("rm",stopped);containers.delete(stopped);
 check(true);
 image=undefined;
}finally{
 for(const id of containers)if(docker("inspect","-f",'{{index .Config.Labels "local.spielhafen.owner"}}',id)===owner)docker("rm","-f",id);
 if(image&&docker("image","ls","-q",tag)&&docker("image","inspect","-f","{{.Id}}",tag)===image)docker("image","rm","--no-prune",tag);
 rmSync(dir,{recursive:true,force:true});
}
