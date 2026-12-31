import {buildSync} from "esbuild";
import {createRequire} from "node:module";
import assert from "node:assert/strict";
const {chromium}=createRequire(import.meta.url)("playwright-core");
const files=buildSync({stdin:{resolveDir:process.cwd(),loader:"jsx",contents:`
import {createRoot} from "react-dom/client";
import {RouterDialog} from "./frontend/router.tsx";
import {RouteChoice} from "./frontend/routes.tsx";
const en=document.documentElement.lang==="en";
const request={fingerprint:"lab",game:"Minecraft",server:"Test",host:"192.168.97.2",network:"LAN",
 method:"PCP",seconds:600,renew:true,owner:true,supported:true,active:false,canVerify:true,
 ports:[{protocol:"TCP",host:25565,internal:25565,external:25565,role:"game",state:"unchecked",source:"Lab"}]};
const root=createRoot(document.querySelector("main"));
window.render=opts=>root.render(<RouterDialog en={en} request={{...request,...opts}} submit={async value=>{window.result=value}}/>);
window.render({});
window.routes=panel=>root.render(<RouteChoice en={en} target="Lab" panel={panel} options={[
 {id:"1",way:"wireguard",network:"Friends"},{id:"2",way:"playit",network:"Lab",issue:"credential_expired"},{id:"3",way:"vps",network:"Lab"}
]} review={id=>window.choice=id}/>);
`},bundle:true,jsx:"automatic",jsxImportSource:"react",write:false,outdir:"dist"}).outputFiles;
const browser=await chromium.launch({channel:"chrome"});
try{
 for(const lang of ["de","en"])for(const width of [320,1440]){
  const p=await browser.newPage({viewport:{width,height:800}});
  p.setDefaultTimeout(4000);
  await p.setContent(`<html lang="${lang}"><body><main></main></body></html>`);
  for(const file of files)if(file.path.endsWith(".css"))await p.addStyleTag({content:file.text});else await p.addScriptTag({content:file.text});
  const dialog=p.locator("dialog"),grant=p.getByRole("button",{name:lang==="de"?"Freigeben":"Forward ports",exact:true});
  await dialog.waitFor();
  assert(await grant.isDisabled());
  assert(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1));
  await p.locator("input").first().check();
  await grant.click();
  assert.deepEqual(await p.evaluate(()=>window.result),{fingerprint:"lab",action:"grant",externalCheck:false,firewall:false});
  await p.evaluate(()=>window.render({fingerprint:"changed",supported:false}));
  await dialog.waitFor();
  assert(await grant.isDisabled());
  await p.locator("summary").click();
  assert(!(await dialog.innerText()).includes("192.168.97.2:25565"));
  await p.evaluate(()=>window.render({fingerprint:"changed",supported:false,verifiedLAN:true}));
  await p.getByText("192.168.97.2:25565",{exact:false}).waitFor();
  assert(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1));
  await p.locator("button").first().click();
  assert.equal(await p.evaluate(()=>window.result.action),"decline");
  await p.evaluate(()=>window.render({fingerprint:"active",active:true}));
  await p.getByRole("button",{name:lang==="de"?"Widerrufen":"Revoke"}).click();
  assert.equal(await p.evaluate(()=>window.result.action),"revoke");
  await p.evaluate(()=>window.routes(true));
  await p.getByText(/WireGuard/).waitFor();
  assert.equal(await p.locator("select").count(),0);
  assert.equal(await p.getByText(/Playit/).count(),0);
  await p.evaluate(()=>window.routes(false));
  await p.locator("select").selectOption("open");
  await p.getByText(/Playit/).click();
  assert(await p.locator("button").isDisabled());
  await p.getByText(/VPS/).click();
  await p.locator("button").click();
  assert.equal(await p.evaluate(()=>window.choice),"3");
  assert(await p.locator("section.router-dialog").evaluate(d=>d.scrollWidth<=d.clientWidth+1));
  console.log("OK",lang,width);
  await p.close();
 }
}finally{await browser.close()}
