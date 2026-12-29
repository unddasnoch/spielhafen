import {chownSync,chmodSync,statSync} from "node:fs";
import {execve} from "node:process";

// Only the NAS Compose files use this entrypoint. Drop privileges before loading the panel.
const socket=statSync("/var/run/docker.sock");
if(!socket.isSocket())throw Error("Docker-Socket fehlt.");
for(const dir of ["/data","/keys"]){
  if(statSync(dir).uid!==1000)chownSync(dir,1000,1000);
  chmodSync(dir,0o700);
}
process.setgroups([socket.gid]);
process.setgid(1000);
process.setuid(1000);
execve(process.execPath,[process.execPath,"apps/panel/api/server.ts"],process.env);
