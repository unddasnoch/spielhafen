// Run only inside the isolated 1.24.0 image. No host socket or panel volumes.
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {directFile} from '../packages/docker/direct-storage.ts';
import {copyPool} from '../packages/docker/storage-pool.ts';
assert(process.env.BASELINE_SANDBOX==='1'&&!fs.existsSync('/var/run/docker.sock')&&process.getuid()===1000);
const root=fs.mkdtempSync('/tmp/base-'),key=randomUUID();
process.env.PANEL_STORAGE_ROOT=root;
process.env.PATH=root+':'+process.env.PATH;
fs.writeFileSync(root+'/docker',`#!/bin/sh
echo "$1" >> ${root}/calls
for id; do :; done
case "$1" in
inspect) printf '{"Id":"%s","Config":{"Labels":{"local.gameserverpanel.owner":"%s"}},"Mounts":[{"Name":"panel-%s","Destination":"/game"}],"State":{"Running":false}}' "$id" "$id" "$id";;
volume) case "$id" in backup-*) dir=backups;; *) dir=servers;; esac
printf '{"key":"${key}","opts":{"type":"none","o":"bind","device":"${root}/%s/%s"}}' "$dir" "$id";;
*) exit 1;;
esac`,{mode:0o700});
function pool(name){
  const dir=root+(name.startsWith('backup-')?'/backups/':'/servers/');
  fs.mkdirSync(dir+name,{recursive:true});
  fs.writeFileSync(dir+'.'+name+'.owner',key);
  return dir+name;
}
const src=pool('panel-'+key);
fs.writeFileSync(src+'/world',Buffer.alloc(1048576,42));
const ms=async fn=>{const start=performance.now();await fn();return +(performance.now()-start).toFixed(2)};
for(const n of [0,1,5,20])for(let run=1;run<=3;run++){
  const data=fs.mkdtempSync(root+'/db-'),base='http://127.0.0.1:39101';
  fs.writeFileSync(root+'/calls','');
  const start=performance.now();
  const child=spawn(process.execPath,['apps/panel/api/server.ts'],{stdio:['ignore','ignore','inherit'],env:{...process.env,PANEL_DATA:data,PANEL_HOST:'127.0.0.1',PANEL_PORT:'39101',PANEL_KEY_FILE:data+'/key',PANEL_SKIP_NET_CHECKS:'1',PANEL_SKIP_NETWORK_METRICS:'1'}});
  try{
    while(!await fetch(base+'/api/auth').then(r=>r.ok).catch(()=>false)){
      assert(performance.now()-start<15000&&child.exitCode===null,'startup');
      await delay(15);
    }
    const boot=Math.round(performance.now()-start);
    const code=fs.readFileSync(data+'/SETUP-CODE.txt','utf8').match(/^Einrichtungscode: (\w+)/m)[1];
    const res=await fetch(base+'/api/setup/account',{method:'POST',headers:{origin:base,'content-type':'application/json'},body:JSON.stringify({code,password:randomUUID()+'Aa1!',language:'de'})});
    assert.equal(res.status,200);
    const cookie=res.headers.get('set-cookie').split(';')[0];
    const db=new DatabaseSync(data+'/panel.db');
    db.exec("DELETE FROM settings WHERE k='setupPending'");
    const servers=Array.from({length:n},(_,i)=>{const owner=randomUUID();return {owner,container:owner,port:26000+i,name:'sample'+i,heap:2048,release:{kind:'paper',version:'test',java:21}}});
    db.prepare('INSERT OR REPLACE INTO settings VALUES(?,?)').run('servers',JSON.stringify(servers));
    db.close();
    const usage=()=>fs.readFileSync('/sys/fs/cgroup/cpu.stat','utf8').match(/usage_usec (\d+)/)[1];
    const u=usage(),idleStart=performance.now();
    await delay(2000);
    const cpu=+((usage()-u)/(performance.now()-idleStart)/10).toFixed(3);
    const rssKiB=+fs.readFileSync(`/proc/${child.pid}/status`,'utf8').match(/VmRSS:\s*(\d+)/)[1];
    const requests=[];
    for(let i=0;i<20;i++)requests.push(await ms(async()=>{
      const r=await fetch(base+'/api/status',{headers:{cookie}});
      assert.equal(r.status,200);
      const v=await r.json();assert.equal(v.servers.length,n);
      assert(v.servers.every(s=>s.status==='Gestoppt'));
    }));
    const calls=fs.readFileSync(root+'/calls','utf8').split('\n').filter(Boolean).length;
    const file=await ms(()=>directFile(src,['config-write',`file-${n}-${run}.ini`,''],'name=Test'));
    const target='backup-'+randomUUID();pool(target);
    const backup=await ms(async()=>assert(await copyPool('panel-'+key,target)));
    const sorted=requests.toSorted((a,b)=>a-b);
    console.log(JSON.stringify({n,run,boot,rssKiB,cpu,calls,file,backup,p50:sorted[9],p95:sorted[18],requests}));
  }finally{if(child.exitCode===null){child.kill();await once(child,'exit')}}
}
