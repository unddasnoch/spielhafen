import {readFileSync} from "node:fs";
import {execFileSync,spawnSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import assert from "node:assert/strict";
import {parse} from "yaml";

// Run the installer's selection and Docker arguments without a socket or host access.
const script=readFileSync("../spielhafen-site/install.sh","utf8").replaceAll("\r\n","\n");
const lan="192.168.1.50",vpn="10.8.0.2",second="10.20.30.40";
const links=`2: enp2s0    inet ${lan}/24 brd 192.168.1.255 scope global enp2s0
3: tun0    inet ${vpn} peer 10.8.0.1/32 scope global tun0
4: docker0    inet 172.17.0.1/16 scope global docker0
5: br-abc    inet 172.18.0.1/16 scope global br-abc`;
const multi=links+`\n6: wlan0    inet ${second}/24 scope global wlan0`;
const version=JSON.parse(readFileSync("deploy/platforms.json")).stable;
const diagnostic=spawnSync("docker",["run","--rm","--network","none","-i","golang:1.27.5-bookworm","sh"],{
  input:`set -- --check
docker(){
  shift 2
  case "$*" in
    info) ;;
    "volume ls -q") printf '%s\\n' unrelated spielhafen-preview_data spielhafen-preview_keys ;;
    "ps -a --format "*) echo spielhafen-preview ;;
    "ps -aq --filter volume=spielhafen-preview_data") echo fixture ;;
    "ps -aq --filter volume=spielhafen-preview_keys") ;;
    *) exit 99 ;;
  esac
}
${script}`,encoding:"utf8",timeout:20000});
assert.equal(diagnostic.status,0,diagnostic.stderr);
assert.match(diagnostic.stderr,/spielhafen-preview_data .*attached/);
assert.match(diagnostic.stderr,/spielhafen-preview_keys .*detached/);
assert.match(diagnostic.stderr,/Docker-Container: spielhafen-preview/);
assert.doesNotMatch(diagnostic.stderr,/unrelated/);
assert.match(diagnostic.stdout,/No changes/);
const simulated=script.replace("token=$(openssl rand -hex 16)","token=fixturetoken")
  .replace('if [ "$casa" = no ]; then\n  : >docker-compose.yml','echo binding-ok; exit 0\nif [ "$casa" = no ]; then\n  : >docker-compose.yml')
  .replaceAll('\n  casa_helper\n','\n  :\n')
  .replace('         casa_helper\n','         :\n')
  .replace('$admin /usr/bin/python3 -I "$tmp/spielhafen" _fresh "$token"','echo fresh-ok >&2')
  .replace('$admin /usr/bin/python3 -I "$tmp/spielhafen" _resume "$token"','echo restore-ok >&2')
  .replace('  $admin /usr/bin/python3 -I "$tmp/spielhafen" _casa_paths "$token"','  :');
function check(addresses,requested,expected,wrongBinding=false,answers="",mode="lan",badVersion=false){
  const stub=`
    curl(){ echo "${version} sha256:${"a".repeat(64)}"; }
    ip(){ printf '%s\\n' "$LINKS"; }
    docker(){
      [ "$1" != --host ] || shift 2
      case "$1" in
        volume) if [ "$2" = inspect ]; then echo fixturetoken; fi ;;
        info|ps|pull) return 0 ;;
        image) echo "${badVersion?"1.25.0":version}" ;;
        run) echo "$@" >&2; echo fixture ;;
        port) echo "$BINDING" ;;
        *) exit 5 ;;
      esac
    }
    set -- ${mode} auto "$REQUESTED"
    printf '%s' "$ANSWERS" >/tmp/choices
    exec 3</tmp/choices
  `;
  const test=stub+simulated.replace("[ -t 1 ]","true").replace("[ -S /var/run/docker.sock ]","true")
    .replaceAll("</dev/tty","<&3").replace("$(stat -c %g /var/run/docker.sock)","1000").replace("i=0\nuntil","echo binding-ok; exit 0\ni=0\nuntil");
  const run=spawnSync("docker",["run","--rm","--network","none","-i","-e","LINKS="+addresses,
    "-e","ANSWERS="+answers,"-e","REQUESTED="+requested,"-e","BINDING="+(wrongBinding?vpn:expected)+":3443",
    "golang:1.27.5-bookworm","sh"],{input:test,encoding:"utf8",timeout:20000});
  assert(run.stdout.includes("Spielhafen "+version));
  assert.equal(run.status,expected&&!wrongBinding&&!badVersion?0:1,run.stderr);
  if(badVersion){assert.match(run.stderr,/Image version mismatch/);assert.doesNotMatch(run.stderr,/--name/);return}
  if(!expected){assert.doesNotMatch(run.stderr,/--name/);return}
  for(const arg of [`-p ${expected}:3443:3000`,`PANEL_ORIGIN=https://${expected}:3443`,`PANEL_PUBLIC_HOST=${expected}:3443`,`GAME_LAN_IP=${expected==="127.0.0.1"?"":expected}`]){
    assert(run.stderr.includes(arg),arg);
  }
  if(wrongBinding)assert.match(run.stderr,/Docker-Portbindung/);
  else assert.match(run.stdout,/binding-ok/);
}
check(links,"",lan);
check(multi,"",null);
check(multi,second,second);
check(links,vpn,null);
check(links,"172.17.0.1",null);
check(links,"192.168.1.99",null);
check(links,"",lan,true);
check(multi,"",second,false,"1\n2\n","choose");
check(links,"","127.0.0.1",false,"2\n","choose");
check(links,"","127.0.0.1",false,"3\n","choose");
check(links,"",lan,false,"1\n","choose",true);
for(const scenario of ["ok","existing","invalid","failed","wrong-image","timeout","local","vps","fresh","cancel","resume","detached"]){
  const access=["local","vps"].includes(scenario)?scenario:"lan";
  const stub=`
    curl(){ echo "${version} sha256:${"a".repeat(64)}"; }
    ip(){ echo '2: eth0 inet ${lan}/24 scope global eth0'; }
    sleep(){ :; }
    cat >/usr/local/bin/casaos-cli <<'CLI'
#!/bin/sh
echo "$@" >&2
case "$*" in
  "app-management list apps") if [ "$CASE" = existing ]; then echo "spielhafen-v2 stopped"; fi ;;
  "app-management install -d -f "*) [ "$CASE" != invalid ] ;;
  "app-management install -f "*) cat "$4"; [ "$CASE" != failed ] ;;
  "app-management show local spielhafen-v2 --yaml") touch /tmp/registered ;;
  *) exit 9 ;;
esac
CLI
    chmod +x /usr/local/bin/casaos-cli
    case "$CASE" in
      fresh|cancel|resume) mkdir -p /var/lib/spielhafen-cli; touch /var/lib/spielhafen-cli/installation.json /usr/local/bin/spielhafen ;;
    esac
    case "$CASE" in fresh|detached) echo 2 ;; cancel) echo 0 ;; resume) echo 1 ;; *) echo 0 ;; esac >/tmp/answer
    exec 3</tmp/answer
    docker(){
      [ "$1" != --host ] || shift 2
      case "$1" in
        volume) if [ "$2" = inspect ]; then echo fixturetoken; elif [ "$CASE" = detached ]; then echo spielhafen-v2_data; fi ;;
        info|pull) return 0 ;;
        ps) if [ "$2" = --no-trunc ] && [ "$CASE" != timeout ]; then echo ${"b".repeat(64)}; fi ;;
        image) if [ "$3" = -f ]; then echo expected; else echo ${version}; fi ;;
        inspect) test -f /tmp/registered || exit 6; if [ "$CASE" = wrong-image ]; then echo other; else echo expected; fi ;;
        run) echo docker-run >&2; echo fixture ;;
        port) echo "${access==="lan"?lan:"127.0.0.1"}:3443" ;;
        *) exit 5 ;;
      esac
    }
    set -- ${access} auto
  `;
  const test=stub+simulated.replaceAll("</dev/tty","<&3").replace("[ -t 1 ]","true").replace("[ -S /var/run/docker.sock ]","true")
    .replace("$(stat -c %g /var/run/docker.sock)","1000").replace("i=0\nuntil","exit 0\ni=0\nuntil");
  const run=spawnSync("docker",["run","--rm","--network","none","-i","-e","CASE="+scenario,
    "golang:1.27.5-bookworm","sh"],{input:test,encoding:"utf8",timeout:20000});
  assert.equal(run.status,["ok","local","vps","fresh","cancel","resume","detached"].includes(scenario)?0:1,scenario+run.stderr);
  if(["cancel","resume"].includes(scenario)){
    assert.doesNotMatch(run.stderr,/install -f|fresh-ok/);
    assert.equal(run.stderr.includes("restore-ok"),scenario==="resume");
    continue;
  }
  const fresh=["fresh","detached"].includes(scenario);
  assert.equal(run.stderr.includes("fresh-ok"),fresh);
  assert.equal(run.stderr.includes("docker-run"),false);
  if(scenario==="existing")assert.match(run.stderr,/CasaOS-App: spielhafen-v2/);
  if(["existing","invalid"].includes(scenario))assert.doesNotMatch(run.stderr,/install -f/);
  if(run.status===0){
    assert.match(run.stderr,/install -d -f[\s\S]*install -f/);
    const app=parse(run.stdout.slice(run.stdout.indexOf("name: spielhafen-v2")).split("binding-ok")[0]);
    const meta=app["x-casaos"],panel=app.services[meta.main];
    assert.equal(meta.title.de_de,"Spielhafen");
    assert.equal(`${meta.scheme}://${meta.hostname}:${meta.port_map}`,panel.environment.PANEL_ORIGIN);
    assert.deepEqual(panel.ports,[`${access==="lan"?lan:"127.0.0.1"}:3443:3000`]);
    assert.equal(panel.environment.GAME_LAN_IP,access==="lan"?lan:"");
    assert.equal(app.volumes,undefined);
    for(const key of ["data","keys"]){
      const mount=panel.volumes.find(v=>v.endsWith(":/"+key));
      // CasaOS-UI ComposeConfig.vue replaces every top-level volume key
      // with its YAML value, even when that value is a mapping.
      const displayed=Object.entries(app.volumes??{}).reduce((s,[key,value])=>s.replace(key,value||""),mount);
      assert.equal(displayed,`/var/lib/spielhafen-casa${fresh?"-fixturetoken":""}/${key}:/${key}`);
    }
    assert.equal(panel.image,"ghcr.io/unddasnoch/spielhafen@sha256:"+"a".repeat(64));
    assert.deepEqual(panel.group_add,["1000"]);
    assert.equal(panel.read_only,true);
    assert.deepEqual(panel.cap_drop,["ALL"]);
  }
}
console.log("LAN, VPN, Docker, menu, VPS, multiple addresses and version/binding mismatch OK (simulated release, interfaces and CLI)");

if(process.env.SH_CASA_COMPOSE==="1"){
  const docker=(...args)=>execFileSync("docker",args,{encoding:"utf8",timeout:60000}).trim();
  const name="sh-app-"+randomUUID(),socket="/var/run/docker.sock";
  const gid=docker("run","--rm","--network","none","-v",`${socket}:${socket}:ro`,"node:24-alpine","stat","-c","%g",socket);
  const pinned=JSON.parse(docker("image","inspect","ghcr.io/unddasnoch/spielhafen:"+version))[0].RepoDigests[0];
  const vars={ip:"127.0.0.1",name,pinned,url:"https://127.0.0.1:3443",gid,token:randomUUID(),lan_ip:"",storage:"/var/lib/spielhafen-casa"};
  const yaml=script.split("cat >docker-compose.yml <<EOF\n")[1].split("\nEOF")[0]
    .replace(/\$(\w+)/g,(_,n)=>vars[n]).replace("127.0.0.1:3443:3000","127.0.0.1::3000")
    .replaceAll("/var/lib/spielhafen-casa/",`/tmp/${name}/`);
  const compose=(...args)=>execFileSync("docker",["compose","-p",name,"-f","-",...args],{input:yaml,timeout:60000});
  try{
    docker("run","--rm","--network","none","-v",`/tmp/${name}:/test`,"node:24-alpine","sh","-c","mkdir -m 700 /test/data /test/keys && chown 1000:1000 /test/data /test/keys");
    compose("up","-d","--pull","never");
    const id=docker("ps","--no-trunc","-q","--filter","label=com.docker.compose.project="+name,"--filter","label=com.docker.compose.service=panel");
    assert.equal(id.length,64);
    assert.equal(docker("inspect","-f","{{.Image}}",id),docker("image","inspect","-f","{{.Id}}",pinned));
    const probe=()=>{
      const address=docker("port",id,"3000/tcp");
      assert.match(address,/^127\.0\.0\.1:\d+$/);
      const response=execFileSync("curl",["-ksSf","--retry","10","--retry-all-errors","--retry-delay","1",
        "-H","Origin: "+vars.url,"-H","Host: 127.0.0.1:3443","-H","Content-Type: application/json",
        "-d",'{"operation":"status"}',"https://"+address+"/api/v2/setup"],{encoding:"utf8",timeout:25000});
      assert.equal(JSON.parse(response).step,0);
    };
    probe();
    compose("restart");
    probe();
    console.log("Docker Compose: isolated volumes, image, HTTPS setup and restart OK");
  }finally{
    compose("down","-v");
    docker("run","--rm","--network","none","-v",`/tmp/${name}:/test`,"node:24-alpine","sh","-c","rm -rf /test/data /test/keys");
  }
}
