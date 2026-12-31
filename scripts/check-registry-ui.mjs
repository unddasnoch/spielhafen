import {buildSync} from "esbuild";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
const {chromium}=createRequire(import.meta.url)("playwright-core");
const vectors=JSON.parse(readFileSync(process.env.SH_REGISTRY_VECTORS,"utf8"));
const bundle=buildSync({stdin:{resolveDir:process.cwd(),loader:"jsx",contents:`
import {createRoot} from "react-dom/client";
import {flushSync} from "react-dom";
import {ConfigEditor} from "./frontend/config-editor.tsx";
import catalog from "./backend/internal/registry/catalog.json";
const root=createRoot(document.querySelector("main"));
window.testFields=rows=>{
  for(const [index,{game,changes}] of rows.entries()){
    const [key]=Object.keys(changes),expected=changes[key];
    const field=catalog.games.find(g=>g.id===game).options.find(o=>o.id===key);
    let result=null;
    flushSync(()=>root.render(<ConfigEditor key={index} game={game} field={field} missing={field.secret} en={document.documentElement.lang==="en"} onEdit={v=>result=v}/>));
    const el=document.querySelector("select,input:not([type=checkbox])");
    if(field.secret&&el.type!=="password")throw Error("unmasked");
    if(field.secret&&expected==="")document.querySelector("input[type=checkbox]").click();
    else{
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),"value").set.call(el,expected);
      el.dispatchEvent(new Event(el.tagName==="SELECT"?"change":"input",{bubbles:true}));
    }
    if(result!==expected)throw Error(game+"/"+key+" "+index);
  }
  return rows.length;
}`},bundle:true,jsx:"automatic",jsxImportSource:"react",write:false}).outputFiles[0].text;
const browser=await chromium.launch({channel:"chrome"});
try{
  for(const [lang,width] of [["de",320],["en",1440]]){
    const p=await browser.newPage({viewport:{width,height:800}});
    await p.setContent(`<html lang="${lang}"><body><main></main></body></html>`);
    await p.addScriptTag({content:bundle});
    console.log(lang,width,await p.evaluate(rows=>window.testFields(rows),vectors));
    await p.close();
  }
}finally{await browser.close()}
