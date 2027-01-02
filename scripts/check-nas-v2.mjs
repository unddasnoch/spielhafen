import {execFileSync} from "node:child_process";
import {createRequire} from "node:module";
import {pathToFileURL} from "node:url";
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {parse} from "yaml";
const {chromium}=createRequire(import.meta.url)("playwright-core");
const {previewImage}=JSON.parse(readFileSync("deploy/platforms.json"));
const docker=(...args)=>execFileSync("docker",args,{encoding:"utf8",timeout:60000}).trim();
const socket="/var/run/docker.sock";
const gid=docker("run","--rm","--network","none","-v",`${socket}:${socket}:ro`,"node:24-alpine","stat","-c","%g",socket);
assert.match(gid,/^\d+$/);
const ip="192.168.10.15",port="3791",origin=`https://${ip}:${port}`;
const flags=["--user=1000:1000","--cap-drop=ALL","--read-only","--security-opt=no-new-privileges:true",`--group-add=${gid}`,"--pull=missing"];
const env={PANEL_ORIGIN:origin,PANEL_PUBLIC_HOST:`${ip}:${port}`,PANEL_PREVIEW:"1",GAME_LAN_IP:ip};
const browser=await chromium.launch({channel:"chrome"});
function checkRuntime(label,options,variables){
  assert.deepEqual(options,flags);
  assert.deepEqual(variables,env);
  // Substitute anonymous volumes and isolate all ports on this Docker Desktop host.
  const id=docker("run","-d","--network","none",...options,
    ...Object.entries(variables).flatMap(([k,v])=>["-e",`${k}=${v}`]),
    "-v","/data","-v","/keys","-v",`${socket}:${socket}`,previewImage);
  try{
    const probe=()=>docker("run","--rm","--network",`container:${id}`,"node:24-alpine","node","-e",`
      const https=require("node:https");
      const check=()=>https.get("https://127.0.0.1:3000/api/v2/status",{
        headers:{Host:"${ip}:${port}"},rejectUnauthorized:false
      },r=>{
        const cert=r.socket.getPeerCertificate();
        if(r.statusCode!==200||cert.subjectaltname!=="IP Address:${ip}")process.exit(1);
        clearTimeout(deadline);
        console.log(cert.fingerprint256);r.destroy()
      }).on("error",()=>setTimeout(check,150));
      const deadline=setTimeout(()=>process.exit(2),10000);check()`);
    const first=probe();
    assert.match(first,/^[0-9A-F:]{95}$/);
    docker("restart",id);
    assert.equal(probe(),first);
    console.log("OK",label,"HTTPS, private IP, restart, certificate");
  }finally{docker("rm","-fv",id)}
}
try{
  for(const kind of ["xml","manual","casaos"]){
    const p=await browser.newPage({locale:"de",reducedMotion:"reduce",viewport:{width:390,height:844}});
    p.setDefaultTimeout(5000);
    await p.goto(pathToFileURL("../spielhafen-site/install.html").href);
    await p.click(`[data-os=${kind==="casaos"?"casaos":"unraid"}]`);
    if(kind==="casaos"){
    await p.click("#guide > details > summary");
    await p.fill("#ip",ip);await p.fill("#gid",gid);await p.fill("#port","80");
    assert(await p.isDisabled("#next"));
    await p.fill("#port",port);await p.click("#next");
      const y=parse(await p.locator("#instruction pre").first().textContent());
      const s=y.services.panel;
      assert.equal(s.image,previewImage);assert.equal(s.command,undefined);
      assert.deepEqual(s.ports,[`${ip}:${port}:3000`]);
      assert.deepEqual(s.volumes,["/DATA/AppData/spielhafen-v2/data:/data","/DATA/AppData/spielhafen-v2/keys:/keys",`${socket}:${socket}`]);
      assert.equal(y["x-casaos"].port_map,port);
      assert.equal(y["x-casaos"].hostname,ip);
      assert.equal(y["x-casaos"].title.en_us,"Spielhafen");
      assert.equal(y["x-casaos"].icon,"https://unddasnoch.github.io/spielhafen-site/mark.svg");
      checkRuntime(kind,[`--user=${s.user}`,`--cap-drop=${s.cap_drop}`,s.read_only&&"--read-only",`--security-opt=${s.security_opt}`,`--group-add=${s.group_add}`,`--pull=${s.pull_policy}`],s.environment);
    await p.click("#next");
    assert.equal(await p.locator("#instruction a.btn").getAttribute("href"),origin);
    }else{
      let config;
      if(kind==="xml"){
        const download=p.waitForEvent("download");
        await p.click("#xml");
        const file=await download;
        assert.equal(file.suggestedFilename(),"my-Spielhafen-v2.xml");
        for(const template of ["../spielhafen-site/my-Spielhafen-v2.xml","templates/Spielhafen.xml"]){
          assert.equal(readFileSync(await file.path(),"utf8").replaceAll("\r\n","\n"),readFileSync(template,"utf8").replaceAll("\r\n","\n"));
        }
        config=await p.evaluate(raw=>{
          const doc=new DOMParser().parseFromString(raw,"application/xml");
          const get=k=>doc.querySelector(k).textContent;
          return [get("Repository"),get("ExtraParams"),get("Privileged"),get("WebUI"),Object.fromEntries([...doc.querySelectorAll("Config")].map(c=>[c.getAttribute("Target"),c.textContent])),get("Network")];
        },readFileSync(await file.path(),"utf8"));
      }else{
        await p.locator("#instruction summary").first().click();
        config=await p.evaluate(()=>{
          const entries=Object.fromEntries([...document.querySelectorAll("#instruction details pre")].map(pre=>{
            const label=pre.parentElement.previousElementSibling.textContent.trim();
            return [label.split(" · ")[2]?.split(" ")[0]??label,pre.textContent];
          }));
          return [entries.Repository,entries["Extra Parameters"],entries.Privileged,entries.WebUI,entries,entries["Network Type"]];
        });
      }
      const [image,extra,privileged,web,fields]=config;
      assert.equal(image,previewImage);assert(["false","OFF"].includes(privileged));
      assert.equal(web,"https://[IP]:3443/");assert.equal(config[5],"host");
      assert.equal(fields.PANEL_UNRAID,"1");assert.equal(fields.PANEL_PORT,"3443");
      for(const path of ["/data","/keys"])assert.equal(fields[path],"/mnt/user/appdata/spielhafen-v2"+path);
      assert.equal(fields[socket],socket);
      const options=extra.split(" ");
      assert.deepEqual(options,["--user=0:0","--cap-drop=ALL","--cap-add=CHOWN","--cap-add=FOWNER","--cap-add=SETUID","--cap-add=SETGID","--read-only","--security-opt=no-new-privileges:true"]);
      // Private Docker bridge emulates a NAS with a default route. No host ports.
      const id=docker("run","-d",...options,"-e","PANEL_UNRAID=1","-e","PANEL_PORT=3443",
        "-v","/data","-v","/keys","-v",`${socket}:${socket}`,image);
      try{
        const probe=()=>docker("run","--rm","--network","container:"+id,"node:24-alpine","node","-e",`
          const ip=require("os").networkInterfaces().eth0.find(a=>a.family==="IPv4").address;
          const origin="https://"+ip+":3443";
          const deadline=setTimeout(()=>process.exit(2),10000);
          function check(){const req=require("https").request(origin+"/api/v2/setup",{method:"POST",rejectUnauthorized:false,
            headers:{"Content-Type":"application/json",Origin:origin}},r=>{
            if(r.statusCode!==200||r.socket.getPeerCertificate().subjectaltname!=="IP Address:"+ip)process.exit(1);
            clearTimeout(deadline);console.log(r.socket.getPeerCertificate().fingerprint256);r.destroy();
          });req.on("error",()=>setTimeout(check,150));req.end(JSON.stringify({operation:"status"}))}check()`);
        const first=probe();
        assert.match(docker("top",id,"-eo","pid,uid,comm"),/1000\s+panel/);
        docker("restart",id);
        assert.equal(probe(),first);
        console.log("OK",kind,"automatic address, setup, UID, restart");
      }catch(err){docker("logs",id);throw err}finally{docker("rm","-fv",id)}
    }
    assert.match(await p.locator("#instruction").innerText(),/data\/setup-code\.txt/);
    await p.close();
  }
}finally{await browser.close()}
