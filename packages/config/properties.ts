type Field={group:string;label:string;help:string;type:"boolean"|"int"|"choice"|"text";min?:number;max?:number;choices?:Record<string,string>};
export const fields:Record<string,Field>={};
function add(group:string,key:string,label:string,help:string,spec:true|string|[number,number]|Record<string,string>){
  fields[key]={group,label,help,...(spec===true?{type:"boolean" as const}:typeof spec==="string"?{type:"text" as const}:
    Array.isArray(spec)?{type:"int" as const,min:spec[0],max:spec[1]}:{type:"choice" as const,choices:spec})};
}
const a="Allgemein",g="Gameplay",w="Welt",n="Netzwerk",e="Erweitert";
add(a,"motd","Serverbeschreibung","Erscheint in der Serverliste des Clients.","text");
add(a,"max-players","Spielerlimit","Maximale gleichzeitige Verbindungen.",[1,1000]);
add(a,"white-list","Whitelist","Zutritt nur für zugelassene Spieler.",true);
add(a,"enforce-whitelist","Whitelist durchsetzen","Entfernte Spieler beim Neuladen trennen.",true);
add(a,"player-idle-timeout","Inaktivität (Minuten)","0 deaktiviert das automatische Trennen.",[0,1440]);
add(g,"gamemode","Spielmodus","Vorgabe für neue Spieler.",{survival:"Überleben",creative:"Kreativ",adventure:"Abenteuer",spectator:"Zuschauer"});
add(g,"difficulty","Schwierigkeit","Stärke der Gegner und Hungerregeln.",{peaceful:"Friedlich",easy:"Einfach",normal:"Normal",hard:"Schwer"});
add(g,"force-gamemode","Spielmodus erzwingen","Vorgabe bei jeder Anmeldung anwenden.",true);
add(g,"hardcore","Hardcore","Nach dem Tod nur noch zuschauen.",true);
add(g,"allow-flight","Fliegen erlauben","Fliegende Spieler nicht automatisch trennen.",true);
add(w,"level-seed","Welt-Seed","Nur für die Erzeugung einer neuen Welt.","text");
add(w,"view-distance","Sichtweite","Gesendete Chunks im Umkreis.",[2,32]);
add(w,"simulation-distance","Simulationsweite","Radius für aktive Tiere und Pflanzen in Chunks.",[3,32]);
add(w,"spawn-protection","Spawnschutz","Schutzradius in Blöcken. 0 schaltet ihn ab.",[0,1024]);
add(w,"generate-structures","Bauwerke erzeugen","Dörfer und andere Bauwerke in neuen Gebieten.",true);
add(w,"max-world-size","Weltgrenze","Maximaler Radius in Blöcken.",[1,29999984]);
add(n,"network-compression-threshold","Kompression ab (Bytes)","−1 deaktiviert die Kompression.",[-1,65536]);
add(n,"rate-limit","Paketlimit","Pakete pro Sekunde und Spieler. 0 bedeutet unbegrenzt.",[0,100000]);
add(n,"hide-online-players","Spieler verbergen","Namen in der öffentlichen Serverliste verbergen.",true);
add(n,"prevent-proxy-connections","Proxy-Prüfung","Kann Spieler mit VPN ausschließen.",true);
add(n,"accepts-transfers","Transfers erlauben","Spieler von anderen Servern übernehmen.",true);
add(e,"op-permission-level","Operatorstufe","Rechte neu ernannter Operatoren.",[1,4]);
add(e,"function-permission-level","Funktionsrechte","Berechtigungsstufe für Datenpakete.",[1,4]);
add(e,"max-tick-time","Zeitlimit pro Tick (ms)","Bei Überschreitung beendet der Watchdog den Server.",[1000,600000]);
add(e,"sync-chunk-writes","Synchron speichern","Chunks synchron auf den Datenträger schreiben.",true);
add(e,"broadcast-console-to-ops","Konsole an Operatoren","Operatoren über Konsolenbefehle informieren.",true);
add(e,"pause-when-empty-seconds","Pause ohne Spieler","Sekunden bis zur Pause. −1 deaktiviert sie.",[-1,86400]);

const decode=(s:string)=>s.replace(/\\(u[0-9a-f]{4}|.)/gi,(_,v:string)=>v.length===5?
  String.fromCharCode(parseInt(v.slice(1),16)):v==="n"?"\n":v==="t"?"\t":v==="r"?"\r":v);
function encode(s:string){
  return s.replace(/[\\\u007f-\uffff]|^ /g,c=>c==="\\"?"\\\\":"\\u"+c.charCodeAt(0).toString(16).padStart(4,"0"));
}
export function initialProperties(raw:string,changes:Record<string,string>){
  const existing=properties(raw).values;
  const add=Object.keys(changes).filter(key=>!Object.hasOwn(existing,key));
  if(add.some(key=>!Object.hasOwn(fields,key)))throw Error("Unbekannte Minecraft-Einstellung.");
  const base=add.length?raw+(raw&&!raw.endsWith("\n")?"\n":"")+add.map(k=>k+"=\n").join(""):raw;
  return properties(base,changes).text;
}
export function properties(raw:string,changes:Record<string,string>={}){
  const values:Record<string,string>=Object.create(null);
  for(const [k,v] of Object.entries(changes)){
    const f=Object.hasOwn(fields,k)?fields[k]:null;
    if(!f || /[\x00-\x1f]/.test(v)||v.length>256 ||
      f.type==="boolean"&&!["true","false"].includes(v) ||
      f.type==="int"&&(!/^-?\d+$/.test(v)||Number(v)<f.min!||Number(v)>f.max!) ||
      f.type==="choice"&&!Object.hasOwn(f.choices!,v)) throw Error("Ungültige Einstellung: "+k);
  }
  let continued=false;
  const text=raw.split(/(\r\n|\n|\r)/).map((line,i)=>{
    if(i%2 || (!continued&&/^\s*[#!]/.test(line)))return line;
    const skip=continued;
    continued=(line.match(/\\+$/)?.[0].length??0)%2===1;
    if(skip)return line;
    const m=/^(\s*([\w.-]+)(?:\s*[:=]\s*|\s+))(.*)$/.exec(line);
    if(!m||!Object.hasOwn(fields,m[2]))return line;
    const key=m[2];
    if(continued||Object.hasOwn(values,key))throw Error("Mehrdeutige Einstellung: "+key);
    values[key]=decode(m[3]);
    return Object.hasOwn(changes,key)?m[1]+encode(changes[key]):line;
  }).join("");
  if(Object.keys(changes).some(k=>!Object.hasOwn(values,k)))throw Error("Option in dieser Version nicht vorhanden.");
  return {values,text};
}
