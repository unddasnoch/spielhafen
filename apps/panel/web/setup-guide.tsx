import {useState} from "react";
export type SetupStage={title:string;details:string;state:"done"|"current"|"waiting"};
export function SetupGuide({steps}:{steps:SetupStage[]}){
  const [preview,setPreview]=useState<{index:number;current:number}>();
  const active=steps.findIndex(s=>s.state==="current");
  const current=active<0?Math.max(0,steps.findIndex(s=>s.state==="waiting")):active;
  const shown=preview?.current===current&&steps[preview.index]?preview.index:current;
  return <section className="setup-guide" aria-label="Installationsleitfaden">
    <ol>{steps.map((step,index)=><li key={step.title}>
      <button type="button" className={`setup-${step.state}`} aria-current={index===active?"step":undefined}
        aria-pressed={shown===index} onClick={()=>setPreview(index===shown?undefined:{index,current})}>
        <span className="setup-number">{step.state==="done"?"✓":index+1}</span>
        <span className="stage-title">{step.title}</span>
      </button>
    </li>)}</ol>
    <p aria-live="polite"><b>{shown===current?"Schritt":"Vorschau"} {shown+1}/{steps.length}</b><span className="stage-mobile">{steps[shown]?.title}</span> {steps[shown]?.details}</p>
  </section>;
}
