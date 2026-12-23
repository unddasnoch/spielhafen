export type SetupStage={title:string;details:string;state:"done"|"current"|"waiting"};
export function SetupGuide({steps}:{steps:SetupStage[]}){
  return <section className="setup-guide" aria-label="Installationsleitfaden">
    <h2>Einrichtung Schritt für Schritt</h2>
    <ol>{steps.map((step,index)=><li key={step.title} className={`setup-${step.state}`}>
      <span className="setup-number">{step.state==="done"?"✓":index+1}</span>
      <div><strong>{step.title}</strong><p>{step.details}</p></div>
      <small>{step.state==="done"?"Erledigt":step.state==="current"?"Jetzt":"Danach"}</small>
    </li>)}</ol>
  </section>;
}
