import {useEffect,useId,useRef,useState,type CSSProperties,type ReactNode} from "react";
import {english,locale} from "./language.ts";

export type ResourceChoice={cpuCores:number|null;memoryMiB:number|null};
export type HostResources={cpuCores:number;cpuThreads:number;cpuModel:string;memoryMiB:number};
type ResourceInfo={defaults:Record<string,ResourceChoice>;host?:HostResources};
type ResourceKind="cpu"|"memory";
type Mode="slider"|"custom"|"unlimited";

const FALLBACK:ResourceChoice={cpuCores:2,memoryMiB:4096};
export const MIN_CPU_CORES=0.1,MAX_CPU_CORES=256,MIN_MEMORY_MIB=128,MAX_MEMORY_MIB=1048576;
const CPU_SLIDER_MIN=0.5,CPU_SLIDER_STEP=0.25;
const RAM_SLIDER_MIN_GIB=0.5,RAM_SLIDER_STEP_GIB=0.25;
const MIN_HEAP_MIB=1024,MAX_HEAP_MIB=65536;
const HEAP_SLIDER_MIN_GIB=1,HEAP_SLIDER_STEP_GIB=0.25;
let cache:Promise<ResourceInfo>|undefined;
let cachedHost:HostResources|undefined;

function sanitizeHost(raw:unknown):HostResources|undefined{
  if(!raw||typeof raw!=="object")return undefined;
  const value=raw as Partial<HostResources>;
  const threads=Math.round(Number(value.cpuThreads));
  if(!Number.isFinite(threads)||threads<1)return undefined;
  const rawCores=Math.round(Number(value.cpuCores));
  const cores=Number.isFinite(rawCores)?Math.max(1,Math.min(threads,rawCores)):threads;
  const memory=Math.round(Number(value.memoryMiB));
  return {cpuCores:cores,cpuThreads:threads,cpuModel:typeof value.cpuModel==="string"?value.cpuModel.trim():"",memoryMiB:Number.isFinite(memory)&&memory>0?memory:0};
}

// Bewusst ohne api(): Die Abfrage läuft auch auf der Anmeldeseite an (App-Hook). Ein 401 darf dort
// nicht den Reload-Mechanismus von api() auslösen; die Komponenten zeigen stattdessen ihren Fehlerhinweis.
function loadResources(){
  cache??=fetch("/api/resources").then(response=>{
    if(!response.ok)throw Error(response.status===401?"Bitte anmelden.":"Empfohlene Ressourcenwerte konnten nicht geladen werden.");
    return response.json() as Promise<{defaults?:Record<string,ResourceChoice>;host?:HostResources}>;
  }).then(data=>{
    cachedHost=sanitizeHost(data.host);
    return {defaults:data.defaults??{},...(cachedHost?{host:cachedHost}:{})};
  }).catch(error=>{cache=undefined;throw error;});
  return cache;
}
/** Lädt die empfohlenen CPU-/RAM-Startwerte je Spielart und die Host-CPU-/RAM-Eckdaten (einmalig, danach gecacht). */
export function useResourceDefaults(kind:string,enabled=true){
  const [state,setState]=useState<{defaults?:ResourceChoice;host?:HostResources;error?:string}>({});
  useEffect(()=>{
    if(!enabled)return;
    let active=true;
    loadResources().then(data=>{if(active)setState({defaults:data.defaults[kind]??FALLBACK,host:data.host});})
      .catch(error=>{if(active)setState({error:error instanceof Error?error.message:"Empfohlene Ressourcenwerte konnten nicht geladen werden."});});
    return ()=>{active=false;};
  },[kind,enabled]);
  return state;
}
export function useResourceHost(){
  const [host,setHost]=useState<HostResources|undefined>(cachedHost);
  useEffect(()=>{
    if(cachedHost){setHost(cachedHost);return;}
    let active=true;
    loadResources().then(data=>{if(active)setHost(data.host);}).catch(()=>{});
    return ()=>{active=false;};
  },[]);
  return host;
}
export function validResourceChoice(value:ResourceChoice|undefined):value is ResourceChoice{
  if(!value)return false;
  const cpu=value.cpuCores===null||(Number.isFinite(value.cpuCores)&&value.cpuCores>=MIN_CPU_CORES&&value.cpuCores<=MAX_CPU_CORES);
  const mem=value.memoryMiB===null||(Number.isInteger(value.memoryMiB)&&value.memoryMiB>=MIN_MEMORY_MIB&&value.memoryMiB<=MAX_MEMORY_MIB);
  return cpu&&mem;
}

export const formatGiB=(mib:number)=>`${(mib/1024).toLocaleString(locale,{maximumFractionDigits:2})} GiB`;
const formatNumber=(value:number,digits=2)=>value.toLocaleString(locale,{maximumFractionDigits:digits});
function cpuTerms(host?:HostResources){
  const useThreads=!!host&&host.cpuThreads>host.cpuCores;
  return {
    useThreads,
    one:english?(useThreads?"thread":"core"):(useThreads?"Thread":"Kern"),
    many:english?(useThreads?"threads":"cores"):(useThreads?"Threads":"Kerne"),
    title:english?(useThreads?"Threads":"Cores"):(useThreads?"Threads":"Kerne")
  };
}
function cpuLabel(value:number,host?:HostResources){
  const terms=cpuTerms(host);
  return `${formatNumber(value)} ${value===1?terms.one:terms.many}`;
}
function memoryLabel(mib:number){
  return mib>=1024?`${formatNumber(mib/1024)} GiB`:`${mib.toLocaleString(locale)} MiB`;
}
export function formatCpuLimit(value:number|null,host?:HostResources){
  return value===null?(english?"Unlimited":"Unbegrenzt"):cpuLabel(value,host);
}
export function formatMemoryLimit(value:number|null){
  return value===null?(english?"Unlimited":"Unbegrenzt"):memoryLabel(value);
}
function formatCustomInput(kind:ResourceKind,value:number){
  if(kind==="cpu")return String(Math.round(value*100)/100);
  return String(Math.round((value/1024)*1000)/1000);
}
function parseCustomInput(kind:ResourceKind,raw:string):number|null{
  const text=raw.trim().replace(",",".");
  if(!text)return null;
  const parsed=Number(text);
  if(!Number.isFinite(parsed))return null;
  if(kind==="cpu"){
    if(parsed<MIN_CPU_CORES||parsed>MAX_CPU_CORES)return null;
    return Math.round(parsed*100)/100;
  }
  const mib=Math.round(parsed*1024);
  if(mib<MIN_MEMORY_MIB||mib>MAX_MEMORY_MIB)return null;
  return mib;
}

/** Java-Heap-Karte für Minecraft: Regler/Eigen in GiB, Umrechnung in MiB; kein „Unbegrenzt“ für den JVM-Heap. */
export function HeapField({value,onChange,disabled=false,host,recommendedMiB}:{value:number;onChange:(mib:number)=>void;disabled?:boolean;host?:HostResources;recommendedMiB?:number}){
  const headingId=useId();
  const hostUsableGiB=host&&host.memoryMiB>0?Math.max(2,Math.floor(host.memoryMiB/1024)-1):30;
  const roundedValue=Math.ceil((Math.max(MIN_HEAP_MIB,value)/1024)/HEAP_SLIDER_STEP_GIB)*HEAP_SLIDER_STEP_GIB;
  const sliderMax=Math.min(MAX_HEAP_MIB/1024,Math.max(HEAP_SLIDER_MIN_GIB+HEAP_SLIDER_STEP_GIB,hostUsableGiB,roundedValue));
  const sliderValue=Math.min(sliderMax,Math.max(HEAP_SLIDER_MIN_GIB,value/1024));
  const fill=sliderMax>HEAP_SLIDER_MIN_GIB?Math.max(0,Math.min(100,((sliderValue-HEAP_SLIDER_MIN_GIB)/(sliderMax-HEAP_SLIDER_MIN_GIB))*100)):100;
  const [mode,setMode]=useState<"slider"|"custom">("slider");
  const parseHeap=(raw:string)=>{
    const text=raw.trim().replace(",",".");
    if(!text)return null;
    const gib=Number(text);
    if(!Number.isFinite(gib))return null;
    const mib=Math.round(gib*1024);
    return mib>=MIN_HEAP_MIB&&mib<=MAX_HEAP_MIB?mib:null;
  };
  const [draft,setDraft]=useState(()=>formatCustomInput("memory",value));
  const parsedDraft=parseHeap(draft);
  const draftInvalid=draft.trim()!==""&&parsedDraft===null;
  useEffect(()=>{
    if(mode!=="custom")return;
    if(parsedDraft!==value)setDraft(formatCustomInput("memory",value));
  },[value,mode]);
  function choose(next:"slider"|"custom"){
    if(disabled||next===mode)return;
    if(next==="slider"){
      const gib=Math.max(HEAP_SLIDER_MIN_GIB,Math.min(sliderMax,value/1024));
      const snapped=Math.max(MIN_HEAP_MIB,Math.min(MAX_HEAP_MIB,Math.round((Math.round((gib-HEAP_SLIDER_MIN_GIB)/HEAP_SLIDER_STEP_GIB)*HEAP_SLIDER_STEP_GIB+HEAP_SLIDER_MIN_GIB)*1024)));
      if(snapped!==value)onChange(snapped);
      setMode("slider");
    }else{
      setDraft(formatCustomInput("memory",value));
      setMode("custom");
    }
  }
  function handleSlider(raw:string){
    const gib=Number(raw);
    if(!Number.isFinite(gib))return;
    const next=Math.max(HEAP_SLIDER_MIN_GIB,Math.min(sliderMax,gib));
    onChange(Math.max(MIN_HEAP_MIB,Math.min(MAX_HEAP_MIB,Math.round(next*1024))));
  }
  function handleDraft(raw:string){
    setDraft(raw);
    const next=parseHeap(raw);
    if(next!==null&&next!==value)onChange(next);
  }
  function blurDraft(){
    const next=parseHeap(draft);
    setDraft(formatCustomInput("memory",next??value));
  }
  const title=english?"Java heap (game memory)":"Java-Heap (Spielspeicher)";
  const badge=typeof recommendedMiB==="number"?(english?`Recommended: ${formatMemoryLimit(recommendedMiB)}`:`Empfohlen: ${formatMemoryLimit(recommendedMiB)}`):(english?"Game memory":"Spielspeicher");
  const error=english?`Allowed: ${formatNumber(MIN_HEAP_MIB/1024)} to ${formatNumber(MAX_HEAP_MIB/1024)} GiB`:`Erlaubt: ${formatNumber(MIN_HEAP_MIB/1024)} bis ${formatNumber(MAX_HEAP_MIB/1024)} GiB`;
  const note=english?"Java heap (-Xmx) for the game. Docker automatically adds 1024 MiB JVM overhead.":"Java-Heap (-Xmx) für das Spiel. Docker ergänzt automatisch 1024 MiB JVM-Puffer.";
  return <section className={`resource-card${disabled?" is-disabled":""}`} aria-labelledby={headingId}>
    <header className="resource-head">
      <h4 id={headingId}>{title}</h4>
      <span className="resource-recommended">{badge}</span>
    </header>
    <div className="resource-value-row">
      <strong className="resource-value">{memoryLabel(value)}</strong>
      <span className="resource-value-detail">{value.toLocaleString(locale)} MiB</span>
    </div>
    <div className="resource-modes" role="group" aria-label={english?"Input mode":"Eingabeart"}>
      <button type="button" className={`resource-mode${mode==="slider"?" is-active":""}`} aria-pressed={mode==="slider"} disabled={disabled} onClick={()=>choose("slider")}>{english?"Slider":"Regler"}</button>
      <button type="button" className={`resource-mode${mode==="custom"?" is-active":""}`} aria-pressed={mode==="custom"} disabled={disabled} onClick={()=>choose("custom")}>{english?"Custom":"Eigen"}</button>
    </div>
    {mode==="slider"&&<div className="resource-slider-wrap">
      <input type="range" className="resource-slider" min={HEAP_SLIDER_MIN_GIB} max={sliderMax} step={HEAP_SLIDER_STEP_GIB} value={sliderValue} disabled={disabled}
        style={{"--fill":`${fill}%`} as CSSProperties} onChange={event=>handleSlider(event.target.value)} aria-label={english?"Java heap (GiB)":"Java-Heap (GiB)"}/>
      <div className="resource-range"><span>{formatNumber(HEAP_SLIDER_MIN_GIB)} GiB</span><span>{formatNumber(sliderMax)} GiB</span></div>
    </div>}
    {mode==="custom"&&<div className="resource-custom">
      <label>
        <span>{english?"Custom value":"Eigener Wert"}</span>
        <span className="resource-custom-box">
          <input type="text" inputMode="decimal" autoComplete="off" spellCheck={false} value={draft} disabled={disabled}
            aria-label={english?"Custom Java heap value in GiB":"Eigener Java-Heap-Wert in GiB"} aria-invalid={draftInvalid||undefined}
            onChange={event=>handleDraft(event.target.value)}
            onBlur={blurDraft}
            onKeyDown={event=>{if(event.key==="Enter"){event.preventDefault();event.currentTarget.blur();}}}/>
          <span>GiB</span>
        </span>
      </label>
      {draftInvalid&&<p className="resource-custom-error" role="status">{error}</p>}
    </div>}
    <div className="heap-container-preview">
      <div><span>{english?"Docker container limit":"Docker-Container-Limit"}</span><strong>{memoryLabel(value+1024)}</strong></div>
      <small>{english?`Automatic: ${memoryLabel(value)} Java heap + ${memoryLabel(1024)} JVM overhead (extra buffer).`:`Automatisch: ${memoryLabel(value)} Java-Heap + ${memoryLabel(1024)} Extra-Puffer für die JVM.`}</small>
    </div>
    <div className="resource-host"><p className="resource-note">{note}</p></div>
  </section>;
}

/** CPU-/RAM-Karten mit Regler, eigenem Wert und „Unbegrenzt“; Einheit passt sich an SMT/Threads des Hosts an. */
export function ResourceFields({defaults,value,onChange,disabled=false,cpuOnly=false,leading}:{defaults:ResourceChoice;value:ResourceChoice;onChange:(value:ResourceChoice)=>void;disabled?:boolean;cpuOnly?:boolean;leading?:ReactNode|((host?:HostResources)=>ReactNode)}){
  const host=useResourceHost();
  return <div className="resource-fields">
    {typeof leading==="function"?leading(host):leading}
    <ResourceCard kind="cpu" value={value.cpuCores} recommended={defaults.cpuCores} host={host} disabled={disabled}
      onChange={cpuCores=>onChange({...value,cpuCores})}/>
    {!cpuOnly&&<ResourceCard kind="memory" value={value.memoryMiB} recommended={defaults.memoryMiB} host={host} disabled={disabled}
      onChange={memoryMiB=>onChange({...value,memoryMiB})}/>}
  </div>;
}

function ResourceCard({kind,value,recommended,host,disabled,onChange}:{kind:ResourceKind;value:number|null;recommended:number|null;host?:HostResources;disabled:boolean;onChange:(value:number|null)=>void}){
  const isCpu=kind==="cpu";
  const headingId=useId();
  const terms=cpuTerms(host);
  const hostUnits=isCpu?(terms.useThreads?(host?.cpuThreads??0):(host?.cpuCores??0)):0;
  const hostMemoryMiB=host?.memoryMiB??0;
  const hostMemoryGiB=hostMemoryMiB>0?Math.floor(hostMemoryMiB/1024):0;
  const defaultFinite=isCpu
    ?(hostUnits>0?Math.min(2,hostUnits):2)
    :(hostMemoryMiB>0?Math.min(4096,Math.max(256,Math.floor(hostMemoryMiB/256)*256)):4096);
  const [mode,setMode]=useState<Mode>(()=>value===null?"unlimited":"slider");
  const lastFinite=useRef<number>(value??recommended??defaultFinite);
  const previousValue=useRef<number|null>(value);
  useEffect(()=>{if(value!==null)lastFinite.current=value;},[value]);
  useEffect(()=>{
    if(value===null)setMode("unlimited");
    else if(previousValue.current===null&&mode==="unlimited")setMode("slider");
    previousValue.current=value;
  },[value]);
  const finite=value??lastFinite.current;
  const safeFinite=finite>0?finite:(recommended??defaultFinite);
  let sliderMin:number,sliderMax:number,sliderStep:number;
  if(isCpu){
    sliderMin=CPU_SLIDER_MIN;sliderStep=CPU_SLIDER_STEP;
    const rawMax=Math.max(hostUnits||16,safeFinite,recommended??0,sliderMin+sliderStep);
    sliderMax=Math.min(MAX_CPU_CORES,rawMax);
    if(sliderMax<=sliderMin)sliderMax=Math.min(MAX_CPU_CORES,sliderMin+sliderStep);
  }else{
    sliderMin=RAM_SLIDER_MIN_GIB;sliderStep=RAM_SLIDER_STEP_GIB;
    const ceilQuarter=(mib:number)=>Math.ceil((mib/1024)/RAM_SLIDER_STEP_GIB)*RAM_SLIDER_STEP_GIB;
    const rawMax=Math.max(hostMemoryGiB||16,ceilQuarter(safeFinite),ceilQuarter(recommended??0),sliderMin+sliderStep);
    sliderMax=Math.min(MAX_MEMORY_MIB/1024,rawMax);
    if(sliderMax<=sliderMin)sliderMax=Math.min(MAX_MEMORY_MIB/1024,sliderMin+sliderStep);
  }
  const sliderValue=isCpu
    ?Math.min(sliderMax,Math.max(sliderMin,safeFinite))
    :Math.min(sliderMax,Math.max(sliderMin,safeFinite/1024));
  const fill=sliderMax>sliderMin?Math.max(0,Math.min(100,((sliderValue-sliderMin)/(sliderMax-sliderMin))*100)):100;
  const [draft,setDraft]=useState(()=>formatCustomInput(kind,safeFinite));
  const parsedDraft=parseCustomInput(kind,draft);
  const draftInvalid=draft.trim()!==""&&parsedDraft===null;
  useEffect(()=>{
    if(mode!=="custom")return;
    if(value===null){setDraft(formatCustomInput(kind,lastFinite.current??safeFinite));return;}
    if(parsedDraft!==value)setDraft(formatCustomInput(kind,value));
  },[value,mode]);
  function choose(next:Mode){
    if(disabled||next===mode)return;
    if(next==="unlimited"){
      if(value!==null)onChange(null);
      setMode("unlimited");
      return;
    }
    const restore=lastFinite.current>0?lastFinite.current:(recommended??defaultFinite);
    let target=value??restore;
    if(next==="slider"){
      if(isCpu){
        const clamped=Math.max(sliderMin,Math.min(sliderMax,target));
        target=Math.round(Math.round((clamped-sliderMin)/sliderStep)*sliderStep+sliderMin);
        target=Math.round(Math.max(sliderMin,Math.min(sliderMax,target))*100)/100;
      }else{
        const gib=Math.max(sliderMin,Math.min(sliderMax,target/1024));
        const snapped=Math.round((gib-sliderMin)/sliderStep)*sliderStep+sliderMin;
        target=Math.max(MIN_MEMORY_MIB,Math.min(MAX_MEMORY_MIB,Math.round(snapped*1024)));
      }
      if(value===null||target!==value)onChange(target);
    }else if(value===null){
      onChange(restore);
    }
    if(next==="custom")setDraft(formatCustomInput(kind,value===null?restore:target));
    setMode(next);
  }
  function handleSlider(raw:string){
    const numeric=Number(raw);
    if(!Number.isFinite(numeric))return;
    if(isCpu){
      const next=Math.max(sliderMin,Math.min(sliderMax,numeric));
      onChange(Math.round(next*100)/100);
    }else{
      const gib=Math.max(sliderMin,Math.min(sliderMax,numeric));
      onChange(Math.max(MIN_MEMORY_MIB,Math.min(MAX_MEMORY_MIB,Math.round(gib*1024))));
    }
  }
  function handleDraft(raw:string){
    setDraft(raw);
    const parsed=parseCustomInput(kind,raw);
    if(parsed!==null&&parsed!==value)onChange(parsed);
  }
  function blurDraft(){
    const parsed=parseCustomInput(kind,draft);
    setDraft(formatCustomInput(kind,parsed??safeFinite));
  }
  const title=isCpu?"CPU":(english?"Memory":"Arbeitsspeicher");
  const valueText=value===null?(english?"Unlimited":"Unbegrenzt"):isCpu?cpuLabel(value,host):memoryLabel(value);
  const valueDetail=!isCpu&&value!==null&&value>=1024?`${value.toLocaleString(locale)} MiB`:undefined;
  const recommendedText=recommended===null?(english?"Unlimited":"Unbegrenzt"):isCpu?cpuLabel(recommended,host):memoryLabel(recommended);
  const hostLine=isCpu
    ?host&&host.cpuThreads>0
      ?terms.useThreads
        ?(english?`This PC: ${host.cpuCores} cores · ${host.cpuThreads} threads`:`Dieser PC: ${host.cpuCores} Kerne · ${host.cpuThreads} Threads`)
        :(english?`This PC: ${host.cpuThreads} cores (no extra threads)`:`Dieser PC: ${host.cpuThreads} Kerne (ohne zusätzliche Threads)`)
      :null
    :host&&host.memoryMiB>0
      ?(english?`This PC: ${formatGiB(host.memoryMiB)} RAM`:`Dieser PC: ${formatGiB(host.memoryMiB)} RAM`)
      :null;
  const explanation=isCpu
    ?terms.useThreads
      ?(english?"Docker limits total CPU time (--cpus); 1 thread = 1 logical processor.":"Docker begrenzt die gesamte CPU-Zeit (--cpus); 1 Thread = 1 logischer Prozessor.")
      :(english?"Docker limits total CPU time (--cpus); the slider counts physical cores.":"Docker begrenzt die gesamte CPU-Zeit (--cpus); der Regler zählt Kerne.")
    :(english?"Docker limits the container's memory (--memory); 1 GiB = 1024 MiB.":"Docker begrenzt den Arbeitsspeicher des Containers (--memory); 1 GiB = 1024 MiB.");
  const unlimitedText=isCpu
    ?(english?"No CPU limit – the container may use the PC's full CPU time.":"Kein CPU-Limit – der Container darf die gesamte CPU-Zeit des PCs nutzen.")
    :(english?"No RAM limit – the container may use all of the PC's memory.":"Kein RAM-Limit – der Container darf den gesamten Arbeitsspeicher des PCs nutzen.");
  const unit=isCpu?terms.title:"GiB";
  const customError=isCpu
    ?(english?`Allowed: ${formatNumber(MIN_CPU_CORES)} to ${MAX_CPU_CORES} ${terms.many}`:`Erlaubt: ${formatNumber(MIN_CPU_CORES)} bis ${MAX_CPU_CORES} ${terms.many}`)
    :(english?`Allowed: ${formatNumber(MIN_MEMORY_MIB/1024,3)} to ${formatNumber(MAX_MEMORY_MIB/1024)} GiB`:`Erlaubt: ${formatNumber(MIN_MEMORY_MIB/1024,3)} bis ${formatNumber(MAX_MEMORY_MIB/1024)} GiB`);
  const sliderStart=isCpu?cpuLabel(sliderMin,host):memoryLabel(Math.round(sliderMin*1024));
  const sliderEnd=isCpu?cpuLabel(sliderMax,host):`${formatNumber(sliderMax)} GiB`;
  const sliderLabel=isCpu
    ?(english?`CPU limit (${terms.many})`:`CPU-Limit (${terms.many})`)
    :(english?"RAM limit (GiB)":"RAM-Limit (GiB)");
  return <section className={`resource-card${disabled?" is-disabled":""}`} aria-labelledby={headingId}>
    <header className="resource-head">
      <h4 id={headingId}>{title}</h4>
      <span className="resource-recommended">{english?"Recommended":"Empfohlen"}: {recommendedText}</span>
    </header>
    <div className="resource-value-row">
      <strong className="resource-value">{valueText}</strong>
      {valueDetail&&<span className="resource-value-detail">{valueDetail}</span>}
    </div>
    <div className="resource-modes" role="group" aria-label={english?"Input mode":"Eingabeart"}>
      <button type="button" className={`resource-mode${mode==="slider"?" is-active":""}`} aria-pressed={mode==="slider"} disabled={disabled} onClick={()=>choose("slider")}>{english?"Slider":"Regler"}</button>
      <button type="button" className={`resource-mode${mode==="custom"?" is-active":""}`} aria-pressed={mode==="custom"} disabled={disabled} onClick={()=>choose("custom")}>{english?"Custom":"Eigen"}</button>
      <button type="button" className={`resource-mode${mode==="unlimited"?" is-active":""}`} aria-pressed={mode==="unlimited"} disabled={disabled} onClick={()=>choose("unlimited")}><span aria-hidden="true">∞</span> {english?"Unlimited":"Unbegrenzt"}</button>
    </div>
    {mode==="slider"&&<div className="resource-slider-wrap">
      <input type="range" className="resource-slider" min={sliderMin} max={sliderMax} step={sliderStep} value={sliderValue} disabled={disabled}
        style={{"--fill":`${fill}%`} as CSSProperties} onChange={event=>handleSlider(event.target.value)} aria-label={sliderLabel}/>
      <div className="resource-range"><span>{sliderStart}</span><span>{sliderEnd}</span></div>
    </div>}
    {mode==="custom"&&<div className="resource-custom">
      <label>
        <span>{english?"Custom value":"Eigener Wert"}</span>
        <span className="resource-custom-box">
          <input type="text" inputMode="decimal" autoComplete="off" spellCheck={false} value={draft} disabled={disabled}
            aria-label={english?`Custom ${title} value in ${unit}`:`Eigener ${title}-Wert in ${unit}`} aria-invalid={draftInvalid||undefined}
            onChange={event=>handleDraft(event.target.value)}
            onBlur={blurDraft}
            onKeyDown={event=>{if(event.key==="Enter"){event.preventDefault();event.currentTarget.blur();}}}/>
          <span>{unit}</span>
        </span>
      </label>
      {draftInvalid&&<p className="resource-custom-error" role="status">{customError}</p>}
    </div>}
    {mode==="unlimited"&&<p className="resource-unlimited"><span aria-hidden="true">∞</span>{unlimitedText}</p>}
    <div className="resource-host">
      {hostLine&&<strong title={isCpu&&host?.cpuModel?host.cpuModel:undefined}>{hostLine}</strong>}
      <p className="resource-note">{explanation}</p>
    </div>
  </section>;
}
