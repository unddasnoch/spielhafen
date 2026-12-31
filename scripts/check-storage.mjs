import {execFileSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import assert from "node:assert/strict";

const docker=(...args)=>execFileSync("docker",args,{timeout:30000,encoding:"utf8"}).trim();
const owner=randomUUID(),key="local.spielhafen.owner",volume="sh-test-"+owner;
const args=["--network","none","--label",`${key}=${owner}`,"--security-opt=no-new-privileges","--cap-drop=ALL"];
const ids=[];
function verifyVolume(){
  const v=JSON.parse(docker("volume","inspect",volume))[0];
  assert.equal(v.Name,volume);
  assert.equal(v.Labels[key],owner);
  assert.equal(v.Driver,"local");
  assert.equal(v.Options,null);
}
docker("volume","create","--label",`${key}=${owner}`,volume);
try{
  verifyVolume();
  docker("run","--rm",...args,"--cap-add=CHOWN","-v",`${volume}:/pool`,"debian:bookworm-slim","chown","1000:1000","/pool");
  const game=docker("create",...args,"-p","127.0.0.1:39451:39451/tcp","-p","127.0.0.1:39451:39451/udp","-v",`${volume}:/game`,"debian:bookworm-slim","true");
  ids.push(game);
  const gid=process.platform==="linux"?execFileSync("stat",["-c","%g","/var/run/docker.sock"],{encoding:"utf8"}).trim():"0";
  assert.match(gid,/^\d+$/);
  const panel=docker("run","-d",...args,"--user=1000:1000",`--group-add=${gid}`,"-v",`${volume}:/pool`,
    "-v","/var/run/docker.sock:/var/run/docker.sock:ro","debian:bookworm-slim","sleep","90");
  ids.push(panel);
  docker("cp",process.argv[2],`${panel}:/tmp/storage-test`);
  console.log(docker("exec","-e","SH_STORAGE_TEST=1","-e",`PANEL=${panel}`,"-e",`GAME=${game}`,
    "-e",`OWNER=${owner}`,"-e",`VOLUME=${volume}`,"-e","SH_STOPPED_PORTS=1",panel,"/tmp/storage-test","-test.v","-test.run=^(TestMountedVolume|TestStoppedPorts)$"));
}finally{
  for(const id of ids.reverse()){
    const c=JSON.parse(docker("inspect",id))[0];
    assert.equal(c.Id,id);
    assert.equal(c.Config.Labels[key],owner);
    assert(c.Mounts.some(m=>m.Name===volume));
    docker("rm","-f",id);
  }
  verifyVolume();
  docker("volume","rm",volume);
}
