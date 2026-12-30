import {build} from "esbuild";
import {createRequire} from "node:module";
import assert from "node:assert/strict";

// Optional browser test: playwright-core and installed Chrome, no live panel.
const {chromium}=createRequire(import.meta.url)("playwright-core");
const bundle=await build({stdin:{resolveDir:process.cwd(),loader:"tsx",contents:`
  import {createRoot} from "react-dom/client";
  import {useState} from "react";
  import {OptionField,Switch,StatusBox,SetupFlow} from "./apps/panel/web/ui.tsx";
  function Demo(){
    const [v,set]=useState({});
    return <SetupFlow><section className="setup-block"><div className="setup-fields game-options">
      {["boolean","boolean","text","number","choice"].map((type,i)=><OptionField key={i}
        label={i===2?"LangeFeldbezeichnung".repeat(5):"Option "+i} type={type}
        choices={i===4?["first","second"]:undefined} initial={i===1?"true":undefined}
        value={v[i]} onChange={value=>set({...v,[i]:value})}/>)}
      <label><Switch help={["Sichtbarer Hinweis","Visible help"]}/>Test</label>
      <label><Switch disabled help={["Gesperrt","Locked"]}/>Disabled</label>
    </div>
    {["good","bad","warning","neutral"].map(tone=><StatusBox key={tone} tone={tone} title={tone}>Test</StatusBox>)}
    </section></SetupFlow>;
  }
  createRoot(document.querySelector("main")).render(<Demo/>);
`},bundle:true,jsx:"automatic",write:false});
const browser=await chromium.launch({channel:"chrome"});
try{
  for(const lang of ["de","en"])for(const width of [360,390,768,1024,1366,1920,2560]){
    const page=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce",hasTouch:width<768});
    page.setDefaultTimeout(4000);
    await page.setContent(`<html lang="${lang}"><body><main class="wizard"></main></body></html>`);
    await page.addStyleTag({path:"apps/panel/web/style.css"});
    await page.addScriptTag({content:bundle.outputFiles[0].text});
    const unknown=page.getByRole("combobox").first(),flag=page.getByRole("switch").first();
    assert.equal(await unknown.inputValue(),"");
    await unknown.selectOption("false");
    assert.equal(await unknown.inputValue(),"false");
    await page.locator(".field-reset").first().click();
    assert.equal(await unknown.inputValue(),"");
    assert(await flag.isChecked());
    await flag.focus();
    await page.keyboard.press("Space");
    assert(!await flag.isChecked());
    const box=await flag.boundingBox();
    assert.equal(box.width,46);assert.equal(box.height,26);
    const label=page.getByText(lang==="en"?"Visible help":"Sichtbarer Hinweis");
    assert(await label.isVisible());
    if(width<768)await label.tap();else await label.click();
    assert(await page.getByRole("switch").nth(1).isChecked());
    await page.getByRole("spinbutton").fill("42");
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&
      [...document.querySelectorAll(".option-field")].every(el=>el.scrollWidth<=el.clientWidth+1)),`${width} ${lang}`);
    await page.close();
  }
  console.log("OK Chrome: 14 DE/EN layouts, switches, touch, keyboard, defaults and reset");
}finally{await browser.close();}
