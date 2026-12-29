import {memo, useEffect, type CSSProperties} from "react";
// Schneefall, Schneedecke und Schneemann aus data-load.me (snowflakes-comic.js, Stand v=16).
// Eigene Kopie unter vendor/, damit der Effekt ohne externe Anfragen und CSP-konform aus dem Bundle läuft.
// @ts-ignore -- gebündeltes Third-Party-Skript ohne Typdeklarationen
import "./vendor/snowflakes-comic.js";

type SnowEffect={
  destroy?:()=>void;
  show?:()=>void;
  hide?:()=>void;
};
type SnowEffectCtor=new (options:Record<string,unknown>)=>SnowEffect;

// Lichterkette oben: statisches, durchhängendes Kabel mit 12 Glühbirnen – keine Animation, keine laufenden Kosten.
const BULB_COLORS=["#ffd166","#ff5b52","#4fd67a","#fff1c1","#5cb8ff","#ffb347","#ff5b52","#4fd67a","#ffd166","#5cb8ff","#ffb347","#fff1c1"];
const WIRE_PATH=`M0 4 ${BULB_COLORS.map((_,index)=>`Q${index*100+50} 30 ${index*100+100} 4`).join(" ")}`;

export const ChristmasDecor=memo(function ChristmasDecor({reduced}:{reduced:boolean}){
  useEffect(()=>{
    if(reduced)return;
    const Ctor=(window as unknown as {Snowflakes?:SnowEffectCtor}).Snowflakes;
    if(!Ctor)return;
    let effect:SnowEffect|undefined;
    try{
      effect=new Ctor({
        color:"#ffffff",
        minSize:4,
        maxSize:5,
        zIndex:0,
        // Panel-Anpassungen: keine Foren-Plattformen/Deko-Elemente (spart DOM-Scans), keine Story-Einlagen
        // (Hund, Familie, Bierdosen … aus dem data-load.me-Forum) – Schneefall, Schneedecke und Schneemann bleiben.
        platforms:false,covers:false,clip:false,ceiling:false,overlays:false,story:false
      });
    }catch(error){console.warn("Schnee-Effekt konnte nicht gestartet werden.",error);}
    return ()=>{try{effect?.destroy?.();}catch{}};
  },[reduced]);
  return <div className="christmas-decor" aria-hidden="true">
    <div className="christmas-lights">
      <svg className="christmas-wire" viewBox="0 0 1200 40" preserveAspectRatio="none" focusable="false">
        <path d={WIRE_PATH} fill="none" stroke="#6b5048" strokeWidth="1.5" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>
      </svg>
      {BULB_COLORS.map((color,index)=><i key={index} className="christmas-bulb"
        style={{left:`${((index+.5)/BULB_COLORS.length*100).toFixed(3)}%`,"--bulb":color} as CSSProperties}/>)}
    </div>
  </div>;
});
