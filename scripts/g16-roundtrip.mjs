import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";
export function roundtrip(volume,owner,variant,build,files){
 if(process.env.SH_G16!=="fixture")return;
 assert(["g14-"+owner,"sh14-"+owner].includes(volume));
 assert.equal(execFileSync("docker",["volume","inspect","-f",'{{index .Labels "spielhafen.g14"}}',volume],{encoding:"utf8"}).trim(),owner);
 assert(files.every(f=>/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(f)));
 execFileSync("docker",["run","--rm","--network","none","-v",volume+":/game","-e","SH_G16=fixture","-e","VARIANT="+variant,"-e","BUILD="+build,"spielhafen-v2:g16-test","bash","-ec",`
 cd /game
 mkdir -m700 /tmp/input /tmp/output
 for f in "$@"; do cp -a "$f" /tmp/input/; done
 /check -test.v -test.run '^TestGameArchiveLive$'
 diff -qr /tmp/input /tmp/output
 mkdir .g16-original
 for f in "$@"; do
   chown -R --reference="$f" "/tmp/output/$f"
   mv "$f" .g16-original/
   cp -a "/tmp/output/$f" .
   diff -qr ".g16-original/$f" "$f"
 done`,"test",...files],{stdio:"inherit",timeout:180000});
}
