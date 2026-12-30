import {useEffect,useState} from "react";
import {api} from "./main.tsx";
import {english} from "./language.ts";
import type {CreationDraft} from "../../../packages/config/creation-draft.ts";
import {ActionBar} from "./ui.tsx";

const t=(de:string,en:string)=>english?en:de;
type DraftInput=Omit<CreationDraft,"enabled"|"values">&Partial<Pick<CreationDraft,"enabled"|"values">>;
export function useGameDraft(kind:string,variant:string,input:DraftInput,restore:(data:CreationDraft)=>void){
  const [saved,set]=useState<CreationDraft|null>(null),[busy,wait]=useState(false),[message,note]=useState("");
  useEffect(()=>{
    let active=true;
    set(null);note("");
    if(kind){
      wait(true);
      api("creation-draft",{kind,variant}).then(result=>{if(active)set(result.draft);})
        .catch(()=>{if(active)note(t("Entwurf konnte nicht geladen werden.","Could not load draft."));})
        .finally(()=>{if(active)wait(false);});
    }
    return ()=>{active=false;};
  },[kind,variant]);
  async function write(draft:DraftInput|null){
    wait(true);
    try{
      const result=await api("creation-draft",{kind,variant,draft});
      set(result.draft);note(draft?t("Gespeichert.","Saved."):t("Gelöscht.","Deleted."));
    }catch{note(t("Entwurf konnte nicht geändert werden. Eingaben prüfen.","Draft could not be changed. Check your entries."));}
    finally{wait(false);}
  }
  const form=kind?<div className="setup-block game-draft" translate="no">
    <h3>{t("Einstellungsentwurf","Settings draft")}</h3>
    <p>{t("Speichere die aktuellen Einstellungen für später. Passwörter, Schlüssel, Dateien und Zustimmungen musst du erneut angeben.","Save current settings for later. Re-enter passwords and keys, select files and confirm licenses again.")}</p>
    {saved&&<p>{t("Gespeichert","Saved")}: {saved.name} · {t("Laden ersetzt aktuelle Eingaben.","Loading replaces current entries.")}</p>}
    <ActionBar>
      <button type="button" className="quiet" disabled={busy} onClick={()=>void write(input)}>{saved?t("Entwurf aktualisieren","Update draft"):t("Entwurf speichern","Save draft")}</button>
      {saved&&<><button type="button" className="quiet" disabled={busy} onClick={()=>{restore(saved);note(t("Geladen. Zugangsdaten erneut eingeben.","Loaded. Re-enter credentials."));}}>{t("Entwurf laden","Load draft")}</button>
        <button type="button" className="quiet" disabled={busy} onClick={()=>void write(null)}>{t("Gespeicherten Entwurf löschen","Delete saved draft")}</button></>}
    </ActionBar>
    <span role="status">{busy?t("Bitte warten …","Please wait…"):message}</span>
  </div>:null;
  return {form,clear:()=>saved?write(null):Promise.resolve()};
}

export function GamePassword({label,value,update,maxLength,required=false,token=false,name}:{
  label:string;value:string;update:(value:string)=>void;maxLength:number;required?:boolean;token?:boolean;name?:string;
}){
  const [visible,show]=useState(false),[message,note]=useState("");
  function generate(){
    const alphabet="ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
    let result="";
    while(result.length<Math.min(24,maxLength)){
      const byte=crypto.getRandomValues(new Uint8Array(1))[0];
      if(byte<256-256%alphabet.length)result+=alphabet[byte%alphabet.length];
    }
    update(result);note(t("Erzeugt. Vor der Installation sicher verwahren.","Generated. Store securely before installation."));
  }
  async function copy(){
    try{await navigator.clipboard.writeText(value);note(t("Kopiert.","Copied."));}
    catch{note(t("Anzeigen und manuell kopieren.","Show and copy manually."));}
  }
  return <div className="game-password" translate="no">
    <input name={name} aria-label={label} type={visible?"text":"password"} autoComplete="new-password" autoCapitalize="none" spellCheck={false}
      required={required} maxLength={maxLength} value={value} onChange={e=>{update(e.target.value);note("");}}/>
    <ActionBar>
      <button type="button" className="quiet" aria-pressed={visible} onClick={()=>show(!visible)}>{visible?t("Verbergen","Hide"):t("Anzeigen","Show")}</button>
      {!token&&<button type="button" className="quiet" onClick={generate}>{t("Erzeugen","Generate")}</button>}
      <button type="button" className="quiet" disabled={!value} onClick={()=>void copy()}>{t("Kopieren","Copy")}</button>
    </ActionBar>
    <small role="status">{message}</small>
  </div>;
}
