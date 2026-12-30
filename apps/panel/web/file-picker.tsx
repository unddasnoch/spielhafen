import {useRef,useState,type DragEvent} from "react";
import {english} from "./language.ts";

const sizeText=(bytes:number)=>bytes<1024?`${bytes} Byte`:bytes<1048576?`${(bytes/1024).toFixed(1)} KiB`:`${(bytes/1048576).toFixed(1)} MiB`;

/**
 * Moderne Dateiauswahl: klickbare, klar erkennbare Drop-Zone mit Dateityp-Hinweis,
 * Icon und sichtbarem Aktionsknopf. Unterstützt Klick, Tastatur und Drag & Drop.
 * Mit `file`-Prop kontrolliert, ohne `file`-Prop merkt sich die Komponente die Auswahl selbst.
 */
export function FilePicker({accept,disabled=false,title,hint,file,onSelect,compact=false}:{
  accept:string;disabled?:boolean;title?:string;hint?:string;file?:File|null;onSelect:(file:File)=>void;compact?:boolean;
}){
  const [internal,setInternal]=useState<File|null>(null);
  const [dragging,setDragging]=useState(false);
  const input=useRef<HTMLInputElement>(null);
  const controlled=file!==undefined;
  const selected=controlled?file:internal;
  function pick(next:File|null){
    if(!next||disabled)return;
    if(!controlled)setInternal(next);
    onSelect(next);
  }
  function drop(event:DragEvent<HTMLLabelElement>){
    event.preventDefault();setDragging(false);
    pick(event.dataTransfer?.files?.[0]??null);
  }
  const types=accept.split(",").map(value=>value.trim()).filter(Boolean).map(value=>/^\.[a-z0-9]+$/i.test(value)?value.toUpperCase():value).join(" · ");
  return <label className={`file-picker${disabled?" is-disabled":""}${dragging?" is-dragging":""}${selected?" has-file":""}${compact?" is-compact":""}`}
    onClick={event=>{if(disabled)event.preventDefault();}}
    onDragOver={event=>{if(disabled)return;event.preventDefault();setDragging(true);}}
    onDragLeave={()=>setDragging(false)}
    onDrop={drop}>
    <input ref={input} className="file-picker-input" type="file" accept={accept} disabled={disabled}
      onChange={event=>{const next=event.target.files?.[0]??null;event.target.value="";pick(next);}}/>
    <span className="file-picker-icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg>
    </span>
    <span className="file-picker-body">
      <strong translate={selected?"no":undefined}>{selected?selected.name:(title??(english?"Choose file":"Datei auswählen"))}</strong>
      <small>{selected?`${sizeText(selected.size)} · ${disabled?(english?"File locked":"Dateiwechsel gesperrt"):(english?"Click or drop a replacement here":"Klicken oder Datei hierher ziehen, um zu ersetzen")}`:(hint??(english?"Click or drop a file here":"Klicken oder Datei hierher ziehen"))}</small>
      {types&&!selected&&<span className="file-picker-types">{types}</span>}
    </span>
    <span className="file-picker-action" aria-hidden="true">{selected?(english?"Change file":"Andere Datei"):(english?"Choose file":"Datei auswählen")}</span>
  </label>;
}
