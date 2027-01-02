import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import assert from "node:assert/strict";

// Run the installer's selection and Docker arguments without a socket or host access.
const script=readFileSync("../spielhafen-site/install.sh","utf8").replaceAll("\r\n","\n");
const lan="192.168.1.50",vpn="10.8.0.2",second="10.20.30.40";
const links=`2: enp2s0    inet ${lan}/24 brd 192.168.1.255 scope global enp2s0
3: tun0    inet ${vpn} peer 10.8.0.1/32 scope global tun0
4: docker0    inet 172.17.0.1/16 scope global docker0
5: br-abc    inet 172.18.0.1/16 scope global br-abc`;
const multi=links+`\n6: wlan0    inet ${second}/24 scope global wlan0`;
const version=JSON.parse(readFileSync("deploy/platforms.json")).stable;
function check(addresses,requested,expected,wrongBinding=false,answers="",mode="lan",badVersion=false){
  const stub=`
    curl(){ echo "${version} sha256:${"a".repeat(64)}"; }
    ip(){ printf '%s\\n' "$LINKS"; }
    docker(){
      [ "$1" != --host ] || shift 2
      case "$1" in
        info|volume|ps|pull) return 0 ;;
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
  const test=stub+script.replace("[ -t 1 ]","true").replace("[ -S /var/run/docker.sock ]","true")
    .replace("</dev/tty","<&3").replace("$(stat -c %g /var/run/docker.sock)","1000").replace("i=0\nuntil","echo binding-ok; exit 0\ni=0\nuntil");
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
console.log("LAN, VPN, Docker, menu, VPS, multiple addresses and version/binding mismatch OK (simulated release, interfaces and CLI)");
