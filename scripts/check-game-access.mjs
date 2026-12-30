import {build} from "esbuild";
import {createRequire} from "node:module";
import assert from "node:assert/strict";
import {MANAGED_KINDS,managedConfigSpecs} from "../packages/docker/management.ts";
import {creationChanges} from "../packages/config/creation.ts";
const {chromium}=createRequire(import.meta.url)("playwright-core");
const fixtures=Object.fromEntries(MANAGED_KINDS.map(kind=>[kind,managedConfigSpecs(kind).flatMap(s=>s.options).filter(o=>o.type==="password")]));
const bundle=await build({stdin:{resolveDir:process.cwd(),loader:"tsx",contents:`
  import {createRoot} from "react-dom/client";
  import {useCreation} from "./apps/panel/web/creation.tsx";
  function Demo({kind}){
    const creation=useCreation(kind);
    window.values=creation.values;
    return <fieldset className="setup-form" data-game={kind}>{creation.form}</fieldset>;
  }
  const root=createRoot(document.querySelector("main"));
  window.mount=kind=>root.render(<Demo key={kind} kind={kind}/>);
`},plugins:[{name:"fixture",setup(build){
  build.onResolve({filter:/\/main\.tsx$/},()=>({path:"api",namespace:"test"}));
  build.onLoad({filter:/.*/,namespace:"test"},()=>({contents:`export async function api(path){return {options:window.fixtures[path.split("/")[1]]}}`}));
}}],bundle:true,jsx:"automatic",write:false});
const browser=await chromium.launch({channel:"chrome"});
try{
  for(const lang of ["de","en"]){
    const page=await browser.newPage({viewport:{width:360,height:900},hasTouch:true,reducedMotion:"reduce"});
    page.setDefaultTimeout(3500);
    await page.setContent(`<html lang="${lang}"><body><main></main></body></html>`);
    await page.addStyleTag({path:"apps/panel/web/style.css"});
    await page.addStyleTag({path:"apps/panel/web/welcome.css"});
    await page.evaluate(f=>window.fixtures=f,fixtures);
    await page.addScriptTag({content:bundle.outputFiles[0].text});
    let count=0;
    for(const [kind,options] of Object.entries(fixtures)){
      if(!options.length)continue;
      await page.evaluate(k=>window.mount(k),kind);
      await page.locator(`[data-game="${kind}"] .setup-option`).first().waitFor();
      for(const [index,option] of options.entries()){
        const key=option.key.join("."),row=page.locator(".setup-option").nth(index);
        const toggle=row.locator('input[type="checkbox"]'),input=row.locator(".game-password input");
        if(kind==="valheim")assert.equal(await toggle.count(),0);
        else{
          assert.equal(await input.count(),0);
          await toggle.check();
        }
        if(/token/i.test(key))await input.fill("ExampleOnly123");
        else await row.locator(".game-password button").nth(1).tap();
        const values=await page.evaluate(()=>window.values);
        assert(values[key]?.length>=8);
        creationChanges(kind,managedConfigSpecs(kind),values);
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),kind);
        if(kind!=="valheim"){
          await toggle.uncheck();
          assert.equal(await input.count(),0);
          assert(!await page.evaluate(k=>Object.hasOwn(window.values,k),key));
        }
        count++;
      }
    }
    await page.evaluate(options=>{window.fixtures.terraria=options;window.mount("terraria");},managedConfigSpecs("terraria")[0].options);
    const extras=page.locator(".game-extras");
    await extras.locator("summary").first().waitFor();
    for(const width of [360,1280]){
      await page.setViewportSize({width,height:900});
      assert(await page.locator(".game-access>.setup-fields .check-option").first().isVisible());
      assert(await page.locator(".game-access>.game-options input").first().isVisible());
      assert(!await extras.locator("input").first().isVisible());
      await extras.locator("summary").first().click();
      const seed=extras.locator('input[type="text"]').first();
      await seed.fill("12345");
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await extras.locator("summary").first().click();
      assert.equal(await seed.inputValue(),"12345");
    }
    const all=Object.fromEntries(MANAGED_KINDS.map(kind=>[kind,managedConfigSpecs(kind).flatMap(s=>s.options)]));
    await page.evaluate(f=>window.fixtures=f,all);
    let layouts=0;
    for(const [kind,options] of Object.entries(all)){
      if(!options.length&&kind!=="minecraft")continue;
      await page.evaluate(k=>window.mount(k),kind);
      const root=page.locator(`[data-game="${kind}"]`);
      await root.locator(".setup-option").first().waitFor({state:"attached"});
      const advanced=root.locator(".game-extras");
      if(await advanced.count()){
        assert(!await advanced.evaluate(el=>el.open));
        await advanced.locator(":scope > summary").press("Enter");
        assert(await advanced.evaluate(el=>el.open));
        await advanced.locator("details").evaluateAll(nodes=>nodes.forEach(n=>n.open=true));
      }
      if(options.length){
        const shown=options.filter(o=>!["HeapMiB","HeapGiB","ServerDescription_Persistent.IsPasswordProtected"].includes(o.key.join(".")));
        assert.equal(await root.locator(".setup-option").count(),shown.length,kind);
      }
      for(const width of [360,390,768,1024,1366,1920,2560]){
        await page.setViewportSize({width,height:900});
        assert(await root.evaluate(el=>document.documentElement.scrollWidth<=innerWidth&&
          [...el.querySelectorAll(".setup-option")].every(field=>field.getBoundingClientRect().right<=innerWidth+1)),`${kind} ${lang} ${width}`);
        layouts++;
      }
    }
    console.log(lang,count,"access fields checked;",layouts,"shared form layouts OK");
    await page.close();
  }
}finally{await browser.close();}
