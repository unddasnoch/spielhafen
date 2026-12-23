import {test} from "node:test";
import assert from "node:assert/strict";
import {fivemAgreements,validFivemContainer,type FiveM} from "../packages/docker/fivem.ts";
import {sha} from "../packages/sources/paper.ts";

test("FiveM-Lizenz: genau das offizielle PDF hashen, keine HTML-Ersatzseite akzeptieren",async()=>{
  const bytes=Buffer.concat([Buffer.from("%PDF-1.7\n"),Buffer.alloc(12000,0x41)]);
  const result=await fivemAgreements(async(url,init)=>{
    assert.equal(String(url),"https://runtime.fivem.net/platform-license-agreement-12-sept-2023.pdf");
    assert.equal(init?.redirect,"error");
    return new Response(bytes,{headers:{"content-type":"application/pdf"}});
  });
  assert.equal(result.revision,sha(bytes));
  await assert.rejects(fivemAgreements(async()=>new Response("<html>blocked</html>")),/nicht eindeutig abrufbar/);
});

test("FiveM-Container wird über Namen, Eigentümerlabel und eigenes Volume geprüft, nicht über Docker-ID",()=>{
  const server:FiveM={owner:"a1b2c3d4",container:"fivem-a1b2c3d4",name:"Test",port:30120,edition:"legacy",build:"38435"};
  const container={Name:"/fivem-a1b2c3d4",Id:"9b20738c947b",Config:{Labels:{"local.gameserverpanel.fivem":"a1b2c3d4"}},
    Mounts:[{Name:"fivem-a1b2c3d4",Destination:"/data"}]};
  assert.equal(validFivemContainer(container,server),true);
  assert.equal(validFivemContainer({...container,Config:{Labels:{"local.gameserverpanel.fivem":"other"}}},server),false);
  assert.equal(validFivemContainer({...container,Mounts:[]},server),false);
});
