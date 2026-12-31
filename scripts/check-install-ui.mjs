import {buildSync} from "esbuild";
import {createRequire} from "node:module";
import assert from "node:assert/strict";
const {chromium}=createRequire(import.meta.url)("playwright-core");
const files=buildSync({stdin:{resolveDir:process.cwd(),loader:"jsx",contents:`
import {createRoot} from "react-dom/client";
import {InstallFlow} from "./frontend/install.tsx";
const root=createRoot(document.querySelector("main"));
const games=[{id:"lab",name:"Lab",variants:["A","B"],fields:[],important:[],credentials:["token"]}];
const initial={game:"lab",variant:"A",name:"Test",cpu:2,memory:512,mode:"local",values:{token:"old-marker"},enabled:[]};
window.render=progress=>root.render(<InstallFlow games={games} initial={initial} en={document.documentElement.lang==="en"} progress={progress}
 save={async d=>{window.saved=d}}
 check={async (d,k)=>({revision:d.variant,checks:[{label:"RAM",ok:true,detail:"512 MiB"}],licenses:[{id:"fixture",label:"Test",text:"Fixture only",digest:"hash-"+d.variant}]})}
 start={async (rev,accepted,keys)=>{window.result=[rev,accepted,keys["requirement:token"]==="test-marker"]}}
 command={async cmd=>{window.command=cmd}}/>);
window.render();
`},bundle:true,jsx:"automatic",jsxImportSource:"react",write:false,outdir:"dist"}).outputFiles;
const browser=await chromium.launch({channel:"chrome"});
try{
 for(const lang of ["de","en"])for(const width of [320,1440]){
  const p=await browser.newPage({viewport:{width,height:820}});
  p.setDefaultTimeout(5000);
  await p.setContent(`<html lang="${lang}"><body><main></main></body></html>`);
  for(const file of files)if(file.path.endsWith(".css"))await p.addStyleTag({content:file.text});else await p.addScriptTag({content:file.text});
  const btn=(de,en)=>p.getByRole("button",{name:lang==="de"?de:en,exact:true});
  await p.locator("input[type=password]").fill("test-marker");
  await btn("Entwurf speichern","Save draft").click();
  assert(!JSON.stringify(await p.evaluate(()=>window.saved)).includes("marker"));
  const check=btn("Vorprüfung","Preflight"),start=btn("Installieren","Install");
  await check.click();
  assert(await start.isDisabled());
  await p.locator("input[type=checkbox]").check();
  await p.locator("select").nth(1).selectOption("B");
  await check.click();
  assert(await start.isDisabled());
  assert(await p.locator("section").evaluate(s=>s.scrollWidth<=s.clientWidth+1));
  await p.locator("input[type=checkbox]").check();
  await start.click();
  assert.deepEqual(await p.evaluate(()=>window.result),["B",{fixture:"hash-B"},true]);
  await p.evaluate(()=>window.render({phase:"running",bytes:1000,ready:true,network:null,joined:null}));
  await btn("Pause","Pause").click();
  assert.equal(await p.evaluate(()=>window.command),"pause");
  console.log("OK",lang,width);
  await p.close();
 }
}finally{await browser.close()}
