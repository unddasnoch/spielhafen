import type {Template} from "../templates/index.ts";

export type ConfigSpec = Template["configs"][number];
export type ConfigOption = ConfigSpec["options"][number];
export const optionId = (o: ConfigOption) => o.key.join(".");
function booleanValue(value:string){
  if(/^(1|true)$/i.test(value))return "true";
  if(/^(0|false)$/i.test(value))return "false";
  return value;
}

export function worldConflict(kind:string,values:Record<string,string>){
  return kind==="seven-days-to-die"&&values.GameWorld!=="RWG"&&
    (Object.hasOwn(values,"WorldGenSize")||Object.hasOwn(values,"WorldGenSeed"));
}
export function palworldConflict(v:Record<string,string>){
  if((v.RandomizerSeed||v.bIsRandomizerPalLevelRandom==="true")&&!["Region","All"].includes(v.RandomizerType))
    return ["Für zufällige Pals zuerst Region oder All wählen.","Select Region or All before configuring random Pal spawns."];
  if(v.bEnableFastTravelOnlyBaseCamp==="true"&&v.bEnableFastTravel==="false")
    return ["Schnellreise aktivieren oder die Beschränkung auf Basen ausschalten.","Enable fast travel or turn off the base restriction."];
  if(v.bCharacterRecreateInHardcore==="true"&&v.bHardcore!=="true")
    return ["Neue Figuren nach dem Tod betreffen nur den Hardcore-Modus.","Character recreation after death requires hardcore mode."];
  if(Number(v.VoiceChatMaxVolumeDistance)>Number(v.VoiceChatZeroVolumeDistance))
    return ["Die Stummschaltung darf erst ab der Distanz für volle Lautstärke beginnen.","The silent distance must be at least the full volume distance."];
}

export function validateOptionValue(o: ConfigOption, value: string) {
  if (typeof value !== "string") throw Error("Ungültiger Wert.");
  if(optionId(o)==="level-name"&&(!value.trim()||/[\\/:*?"<>|]|[. ]$/.test(value)||/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(value)))
    throw Error("Weltname muss ein gültiger einzelner Ordnername sein.");
  if (o.type === "boolean") {
    if (value !== "true" && value !== "false") throw Error(`Ungültiger Wahrheitswert für ${o.label.de}.`);
    return;
  }
  if (o.type === "integer") {
    if (!/^-?\d+$/.test(value) || Number(value) < o.min || Number(value) > o.max)
      throw Error(`${o.label.de}: Zahl zwischen ${o.min} und ${o.max} erforderlich.`);
    return;
  }
  if (o.type === "number") {
    if (!/^-?\d+(?:\.\d+)?$/.test(value) || !Number.isFinite(Number(value)) ||
      (o.min !== undefined && Number(value) < o.min) || (o.max !== undefined && Number(value) > o.max))
      throw Error(`${o.label.de}: Ungültige Zahl.`);
    return;
  }
  if (o.type === "choice") {
    if (!o.values.includes(value)) throw Error(`${o.label.de}: Ungültige Auswahl.`);
    return;
  }
  if (value.length > o.maxLength || /[\x00-\x1f\x7f]/.test(value))
    throw Error(`${o.label.de}: höchstens ${o.maxLength} Zeichen ohne Steuerzeichen erforderlich.`);
}

function getPath(obj: unknown, key: string[]): unknown {
  let cur: unknown = obj;
  for (const part of key) {
    if (Array.isArray(cur)) {
      const [selector, expected] = part.split("=", 2);
      if (!expected || !cur.every(item => item && typeof item === "object")) return undefined;
      cur = cur.find(item => String((item as Record<string, unknown>)[selector]) === expected);
      if (cur === undefined) return undefined;
      continue;
    }
    if (cur === null || typeof cur !== "object" || !Object.hasOwn(cur, part)) return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}
function setPath(obj: Record<string, unknown>, key: string[], value: unknown) {
  let cur = obj;
  for (const part of key.slice(0, -1)) {
    if (Array.isArray(cur)) {
      const [selector, expected] = part.split("=", 2);
      const item = cur.find(entry => entry && typeof entry === "object" &&
        String((entry as Record<string, unknown>)[selector]) === expected);
      if (!item || typeof item !== "object" || Array.isArray(item)) throw Error(`Konfigurationsgruppe ${part} fehlt.`);
      cur = item as Record<string, unknown>;
      continue;
    }
    if (!Object.hasOwn(cur, part) || cur[part] === null || typeof cur[part] !== "object")
      cur[part] = {};
    cur = cur[part] as Record<string, unknown>;
  }
  if (Array.isArray(cur)) {
    const [selector, expected] = key.at(-1)!.split("=", 2);
    if (!expected) throw Error(`Konfigurationsgruppe ${key.at(-1)} fehlt.`);
    const item = cur.find(entry => entry && typeof entry === "object" &&
      String((entry as Record<string, unknown>)[selector]) === expected);
    if (!item || typeof item !== "object" || Array.isArray(item)) throw Error(`Konfigurationsgruppe ${key.at(-1)} fehlt.`);
    (item as Record<string, unknown>)[key.at(-1)!] = value;
    return;
  }
  cur[key.at(-1)!] = value;
}
function displayValue(value: unknown) {
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") return String(value);
  if (typeof value === "string") return value;
  return undefined;
}
function jsonValue(o: ConfigOption, value: string): unknown {
  if(optionId(o)==="allow_commands"&&value!=="admins-only")return value==="true";
  if (o.type === "boolean") return value === "true";
  if (o.type === "integer" || o.type === "number") return Number(value);
  return value;
}

function parseSourceLine(line: string): { key: string; value: string } | undefined {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("//")) return undefined;
  const m = /^([A-Za-z0-9_]+)\s+(.*)$/.exec(trimmed);
  if (!m) return undefined;
  const key = m[1];
  let rest = m[2].trim();
  if (rest.startsWith('"')) {
    let out = "", closed = false;
    for (let i = 1; i < rest.length; i++) {
      const c = rest[i];
      if (c === "\\" && i + 1 < rest.length) { out += rest[++i]; continue; }
      if (c === '"') { closed = true; break; }
      out += c;
    }
    if (!closed) return undefined;
    return { key, value: out };
  }
  const comment = rest.indexOf("//");
  if (comment >= 0) rest = rest.slice(0, comment).trim();
  return { key, value: rest };
}
function readSource(raw: string, options: ConfigOption[]) {
  const byKey = new Map(options.map(o => [o.key[0], o]));
  const values: Record<string, string> = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("//")) continue;
    const m = /^([A-Za-z0-9_]+)\s+/.exec(trimmed);
    if (!m || !byKey.has(m[1])) continue;
    const parsed = parseSourceLine(line);
    if (!parsed) throw Error(`Einstellung ${m[1]} ist nicht eindeutig lesbar.`);
    const option = byKey.get(m[1])!, id = optionId(option);
    if (Object.hasOwn(values, id)) throw Error(`Mehrdeutige Einstellung: ${m[1]}`);
    values[id] = option.type === "boolean" ? booleanValue(parsed.value) : parsed.value;
  }
  return values;
}
function formatSourceValue(o: ConfigOption, value: string) {
  if (o.type === "boolean") return value === "true" ? "1" : "0";
  if (o.type === "integer") return String(Number(value));
  if (o.type === "text" || o.type === "password") return '"' + value.replaceAll("\\", "\\\\").replaceAll('"', '\\"') + '"';
  return value;
}
function applySource(raw: string, options: ConfigOption[], changes: Record<string, string>) {
  const byKey = new Map(options.map(o => [o.key[0], o]));
  const seen = new Set<string>();
  const lines = raw ? raw.split(/\r?\n/) : [];
  if (lines.length && lines.at(-1) === "") lines.pop();
  const out = lines.map(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("//")) return line;
    const m = /^([A-Za-z0-9_]+)\s+/.exec(trimmed);
    if (!m || !byKey.has(m[1])) return line;
    const o = byKey.get(m[1])!, id = optionId(o);
    if (seen.has(id)) throw Error(`Mehrdeutige Einstellung: ${m[1]}`);
    seen.add(id);
    if (!Object.hasOwn(changes, id)) return line;
    return `${o.key[0]} ${formatSourceValue(o, changes[id])}`;
  });
  for (const [id, value] of Object.entries(changes)) {
    const o = options.find(x => optionId(x) === id)!;
    if (!seen.has(id)) out.push(`${o.key[0]} ${formatSourceValue(o, value)}`);
  }
  return out.join("\n") + "\n";
}

function readKeyValues(raw: string, options: ConfigOption[], ini: boolean) {
  const values = new Map<string, string>();
  let section = "";
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || /^[#;!]/.test(trimmed)) continue;
    const header = ini && /^\[([^\]]+)\]/.exec(trimmed);
    if (header) { section = header[1].trim(); continue; }
    const m = /^([\w.-]+)\s*[=:]\s*(.*?)\s*$/.exec(trimmed);
    if (!m) continue;
    const key = ini && section ? `${section}.${m[1]}` : m[1];
    let value = m[2];
    if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1).replace(/\\(["\\])/g, "$1");
    values.set(key, value);
  }
  const result: Record<string, string> = {};
  for (const o of options) {
    const key = o.key.join(".");
    const value = values.get(key);
    if (value === undefined) continue;
    result[optionId(o)] = o.type === "boolean" ? booleanValue(value) : value;
  }
  return result;
}
function applyKeyValues(raw: string, options: ConfigOption[], changes: Record<string, string>, ini: boolean) {
  const byId = new Map(options.map(o => [optionId(o), o]));
  const seen = new Set<string>();
  let section = "";
  const lines = raw ? raw.split(/\r?\n/) : [];
  if (lines.length && lines.at(-1) === "") lines.pop();
  const encode = (o: ConfigOption, value: string) => o.type === "boolean" ? (value === "true" ? "true" : "false") : value;
  const out = lines.map(line => {
    const trimmed = line.trim();
    if (!trimmed || /^[#;!]/.test(trimmed)) return line;
    const header = ini && /^\[([^\]]+)\]/.exec(trimmed);
    if (header) { section = header[1].trim(); return line; }
    const m = /^(\s*)([\w.-]+)(\s*[=:]\s*)(.*?)(\s*)$/.exec(line);
    if (!m) return line;
    const id = ini && section ? `${section}.${m[2]}` : m[2];
    if (!byId.has(id) || !Object.hasOwn(changes, id)) return line;
    seen.add(id);
    return `${m[1]}${m[2]}${m[3]}${encode(byId.get(id)!, changes[id])}${m[5]}`;
  });
  const extra: {section:string;lines:string[]}[] = [];
  for (const [id, value] of Object.entries(changes)) {
    if (seen.has(id)) continue;
    const o = byId.get(id)!, targetSection = ini && o.key.length === 2 ? o.key[0] : "";
    const key = ini && o.key.length === 2 ? o.key[1] : o.key[0];
    let bucket = extra.find(item => item.section === targetSection);
    if (!bucket) { bucket = {section: targetSection, lines: []}; extra.push(bucket); }
    bucket.lines.push(`${key}=${encode(o, value)}`);
  }
  for (const bucket of extra) {
    if(ini){
      let end=bucket.section?-1:out.length;
      let current="";
      for(let i=0;i<out.length;i++){
        const header=/^\s*\[([^\]]+)\]/.exec(out[i]);
        if(!header)continue;
        if(current===bucket.section)end=i;
        current=header[1].trim();
      }
      if(current===bucket.section)end=out.length;
      if(end>=0){out.splice(end,0,...bucket.lines);continue;}
      out.push(`[${bucket.section}]`);
    }
    out.push(...bucket.lines);
  }
  return out.join("\n") + "\n";
}
const xmlDecode=(value:string)=>value.replaceAll("&quot;",'"').replaceAll("&apos;","'").replaceAll("&lt;","<").replaceAll("&gt;",">").replaceAll("&amp;","&");
const xmlEncode=(value:string)=>value.replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;").replaceAll(">","&gt;");
function xmlValue(o: ConfigOption, value: string) {
  return o.type === "boolean" ? (value === "true" ? "true" : "false") : value;
}
function readPropertyXml(raw: string, options: ConfigOption[]) {
  const values = new Map<string, string>();
  const tag = /<property\s+name="([^"]+)"\s+value="([^"]*)"\s*\/?\s*>/g;
  let match: RegExpExecArray | null;
  while ((match = tag.exec(raw))) values.set(xmlDecode(match[1]), xmlDecode(match[2]));
  const result: Record<string, string> = {};
  for (const o of options) {
    const value = values.get(o.key[0]);
    if (value === undefined) continue;
    result[optionId(o)] = o.type === "boolean" ? booleanValue(value) : value;
  }
  return result;
}
function applyPropertyXml(raw: string, options: ConfigOption[], changes: Record<string, string>) {
  let out = raw;
  for (const [id, value] of Object.entries(changes)) {
    const o = options.find(x => optionId(x) === id)!;
    const encoded = xmlEncode(xmlValue(o, value));
    const pattern = new RegExp(`(<property\\s+name="${o.key[0]}"\\s+value=")[^"]*("\\s*\\/?\\s*>)`);
    if (!pattern.test(out)) throw Error(`Eigenschaft ${o.key[0]} fehlt in der XML-Datei und wird nicht automatisch erfunden.`);
    out = out.replace(pattern, (_match,prefix,suffix)=>prefix+encoded+suffix);
  }
  return out;
}
function readLines(raw: string, options: ConfigOption[]) {
  const byKey = new Map(options.map(o => [o.key[0], o]));
  const result: Record<string, string> = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || /^(\/\/|#)/.test(trimmed)) continue;
    const m = /^([^\s]+)(?:\s+(.*))?$/.exec(trimmed);
    if (!m || !byKey.has(m[1])) continue;
    const o = byKey.get(m[1])!;
    result[optionId(o)] = o.type === "boolean" ? booleanValue((m[2]??"").trim()) : (m[2] ?? "").trim();
  }
  return result;
}
function applyLines(raw: string, options: ConfigOption[], changes: Record<string, string>) {
  const byKey = new Map(options.map(o => [o.key[0], o]));
  const seen = new Set<string>();
  const lines = raw ? raw.split(/\r?\n/) : [];
  if (lines.length && lines.at(-1) === "") lines.pop();
  const out = lines.map(line => {
    const trimmed = line.trim();
    if (!trimmed || /^(\/\/|#)/.test(trimmed)) return line;
    const m = /^([^\s]+)\s*(.*)$/.exec(trimmed);
    if (!m || !byKey.has(m[1]) || !Object.hasOwn(changes, m[1])) return line;
    seen.add(m[1]);
    return `${m[1]} ${changes[m[1]]}`;
  });
  for (const [key, value] of Object.entries(changes)) if (!seen.has(key)) out.push(`${key} ${value}`);
  return out.join("\n") + "\n";
}

function applyTerraria(raw: string, options: ConfigOption[], changes: Record<string, string>) {
  const byId = new Map(options.map(o => [optionId(o), o]));
  const seen = new Set<string>();
  const lines = raw ? raw.split(/\r?\n/) : [];
  if (lines.length && lines.at(-1) === "") lines.pop();
  const encode = (o: ConfigOption, value: string) => o.type === "boolean" ? (value === "true" ? "1" : "0") : value;
  const out = lines.map(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return line;
    const m = /^([\w.-]+)\s*=/.exec(line);
    if (!m || !byId.has(m[1]) || !Object.hasOwn(changes, m[1])) return line;
    if (seen.has(m[1])) throw Error(`Mehrdeutige Einstellung: ${m[1]}`);
    seen.add(m[1]);
    return `${m[1]}=${encode(byId.get(m[1])!, changes[m[1]])}`;
  });
  for (const [id, value] of Object.entries(changes)) {
    if (seen.has(id)) continue;
    out.push(`${id}=${encode(byId.get(id)!, value)}`);
  }
  return out.join("\n") + "\n";
}
function parseVuValue(raw: string) {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith('"')) {
    let out = "", closed = false;
    for (let i = 1; i < trimmed.length; i++) {
      const c = trimmed[i];
      if (c === "\\" && i + 1 < trimmed.length) { out += trimmed[++i]; continue; }
      if (c === '"') {
        closed = true;
        const rest = trimmed.slice(i + 1).trim();
        if (rest && !rest.startsWith("#")) throw Error("Ungültiger Wert in der VU-Konfiguration.");
        break;
      }
      out += c;
    }
    if (!closed) throw Error("Nicht geschlossene Anführungszeichen in der VU-Konfiguration.");
    return out;
  }
  const comment = trimmed.indexOf("#");
  return (comment >= 0 ? trimmed.slice(0, comment) : trimmed).trim();
}
function readVu(raw: string, options: ConfigOption[]) {
  const byKey = new Map(options.map(o => [o.key[0], o]));
  const values: Record<string, string> = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const m = /^([A-Za-z0-9_.]+)(?:\s+(.*))?$/.exec(trimmed);
    if (!m || !byKey.has(m[1])) continue;
    const o = byKey.get(m[1])!, id = optionId(o);
    if (Object.hasOwn(values, id)) throw Error(`Mehrdeutige Einstellung: ${m[1]}`);
    const parsed = parseVuValue(m[2] ?? "");
    values[id] = o.type === "boolean" ? booleanValue(parsed) : parsed;
  }
  return values;
}
function formatVuValue(o: ConfigOption, value: string) {
  if (o.type === "boolean") return value === "true" ? "true" : "false";
  if (o.type === "integer") return String(Number(value));
  if (o.type === "choice") return value;
  return '"' + value.replaceAll("\\", "\\\\").replaceAll('"', '\\"') + '"';
}
function applyVu(raw: string, options: ConfigOption[], changes: Record<string, string>) {
  const byKey = new Map(options.map(o => [o.key[0], o]));
  const seen = new Set<string>();
  const lines = raw ? raw.split(/\r?\n/) : [];
  if (lines.length && lines.at(-1) === "") lines.pop();
  const out = lines.map(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return line;
    const m = /^([A-Za-z0-9_.]+)(?:\s+|$)/.exec(trimmed);
    if (!m || !byKey.has(m[1])) return line;
    const o = byKey.get(m[1])!, id = optionId(o);
    if (!Object.hasOwn(changes, id)) return line;
    if (seen.has(id)) throw Error(`Mehrdeutige Einstellung: ${m[1]}`);
    seen.add(id);
    return `${m[1]} ${formatVuValue(o, changes[id])}`;
  });
  for (const [id, value] of Object.entries(changes)) {
    if (seen.has(id)) continue;
    const o = options.find(x => optionId(x) === id)!;
    out.push(`${o.key[0]} ${formatVuValue(o, value)}`);
  }
  return out.join("\n") + "\n";
}

function parseCodValue(raw: string) {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith('"')) {
    let out = "", closed = false;
    for (let i = 1; i < trimmed.length; i++) {
      const c = trimmed[i];
      if (c === "\\" && i + 1 < trimmed.length) { out += trimmed[++i]; continue; }
      if (c === '"') {
        closed = true;
        const rest = trimmed.slice(i + 1).trim();
        if (rest && !rest.startsWith("//")) throw Error("Ungültiger Wert in der Call-of-Duty-Konfiguration.");
        break;
      }
      out += c;
    }
    if (!closed) throw Error("Nicht geschlossene Anführungszeichen in der Call-of-Duty-Konfiguration.");
    return out;
  }
  const comment = trimmed.indexOf("//");
  return (comment >= 0 ? trimmed.slice(0, comment) : trimmed).trim();
}
function readCod(raw: string, options: ConfigOption[]) {
  const byKey = new Map(options.map(o => [o.key[0].toLowerCase(), o]));
  const values: Record<string, string> = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("//")) continue;
    const match = /^seta?\s+([A-Za-z0-9_]+)(?:\s+(.*))?$/i.exec(trimmed);
    if (!match || !byKey.has(match[1].toLowerCase())) continue;
    const option = byKey.get(match[1].toLowerCase())!, id = optionId(option);
    if (Object.hasOwn(values, id)) throw Error(`Mehrdeutige Einstellung: ${match[1]}`);
    const parsed = parseCodValue(match[2] ?? "");
    values[id] = option.type === "boolean" ? booleanValue(parsed) : parsed;
  }
  return values;
}
function formatCodValue(o: ConfigOption, value: string) {
  if (o.type === "boolean") return value === "true" ? "1" : "0";
  if (o.type === "integer") return String(Number(value));
  if (o.type === "choice") return value;
  return '"' + value.replaceAll("\\", "\\\\").replaceAll('"', '\\"') + '"';
}
function applyCod(raw: string, options: ConfigOption[], changes: Record<string, string>) {
  const byKey = new Map(options.map(o => [o.key[0].toLowerCase(), o]));
  const seen = new Set<string>();
  const lines = raw ? raw.split(/\r?\n/) : [];
  if (lines.length && lines.at(-1) === "") lines.pop();
  const out = lines.map(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("//")) return line;
    const match = /^(\s*)(seta?)\s+([A-Za-z0-9_]+)(?:\s+|$)/i.exec(line);
    if (!match) return line;
    const option = byKey.get(match[3].toLowerCase());
    if (!option) return line;
    const id = optionId(option);
    if (seen.has(id)) throw Error(`Mehrdeutige Einstellung: ${match[3]}`);
    seen.add(id);
    if (!Object.hasOwn(changes, id)) return line;
    return `${match[1]}${match[2]} ${match[3]} ${formatCodValue(option, changes[id])}`;
  });
  for (const [id, value] of Object.entries(changes)) {
    if (seen.has(id)) continue;
    const option = options.find(o => optionId(o) === id)!;
    out.push(`set ${option.key[0]} ${formatCodValue(option, value)}`);
  }
  return out.join("\n") + "\n";
}

function palworldOption(raw: string) {
  const match = /^\s*OptionSettings=\((.*)\)\s*$/m.exec(raw);
  if (!match) throw Error("PalWorldSettings.ini enthält keine lesbare OptionSettings-Zeile.");
  return parsePalFields(match[1]);
}
// Also embedded in the isolated console helper. Keep independent of module state.
export function parsePalFields(source:string){
  const values = new Map<string, string>();
  const fields:string[]=[];
  let start=0,depth=0,quoted=false;
  for(let i=0;i<source.length;i++){
    const ch=source[i];
    if(quoted&&ch==="\\"){i++;continue;}
    if(ch==='"')quoted=!quoted;
    if(quoted)continue;
    if(ch==="(")depth++;
    if(ch===")"&&--depth<0)break;
    if(ch===","&&!depth){fields.push(source.slice(start,i));start=i+1;}
  }
  if(quoted||depth!==0)throw Error("Palworld: unvollständige OptionSettings-Zeile.");
  if(start<source.length)fields.push(source.slice(start));
  const positions=new Map<string,number>();
  fields.forEach((field,index)=>{
    const entry=/^\s*(\w+)\s*=\s*(.*)$/.exec(field);
    if(!entry)return;
    if(values.has(entry[1]))throw Error("Palworld: doppelte Einstellung in OptionSettings.");
    values.set(entry[1],entry[2].trim());
    positions.set(entry[1],index);
  });
  return {fields,positions,values};
}
function unquotePal(value: string) {
  return value.startsWith('"') && value.endsWith('"')
    ? value.slice(1, -1).replace(/\\(["\\])/g, "$1") : value;
}
function readPalworld(raw: string, options: ConfigOption[]) {
  const {values} = palworldOption(raw);
  const result: Record<string, string> = {};
  for (const o of options) {
    const value = values.get(o.key[0]);
    if (value === undefined) continue;
    const plain = unquotePal(value);
    result[optionId(o)] = o.type === "boolean" ? booleanValue(plain) : plain;
  }
  return result;
}
function applyPalworld(raw: string, options: ConfigOption[], changes: Record<string, string>) {
  const parsed = palworldOption(raw);
  for (const [id, value] of Object.entries(changes)) {
    const o = options.find(x => optionId(x) === id)!;
    const encoded = o.type === "text" || o.type==="password" ? `"${value.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`
      : o.type === "boolean" ? (value === "true" ? "True" : "False") : value;
    parsed.fields[parsed.positions.get(o.key[0])??parsed.fields.length]=`${o.key[0]}=${encoded}`;
  }
  const body=parsed.fields.join(",");
  return raw.replace(/^(\s*OptionSettings=\()(.*)(\)\s*)$/m, (_,start,old,end)=>start+body+end);
}

export function configValues(format: ConfigSpec["format"], raw: string, options: ConfigOption[]) {
  if (format === "palworld") return readPalworld(raw, options);
  if (format === "vu") return readVu(raw, options);
  if (format === "properties" || format === "terraria") return readKeyValues(raw, options, false);
  if (format === "ini") return readKeyValues(raw, options, true);
  if (format === "propertyxml") return readPropertyXml(raw, options);
  if (format === "lines") return readLines(raw, options);
  if (format === "json") {
    let doc: unknown;
    try { doc = JSON.parse(raw); } catch { throw Error("Konfigurationsdatei ist kein gültiges JSON."); }
    if (!doc || typeof doc !== "object" || Array.isArray(doc)) throw Error("Konfigurationsdatei ist kein JSON-Objekt.");
    const values: Record<string, string> = {};
    for (const o of options) {
      const value = displayValue(getPath(doc, o.key));
      if (value !== undefined) values[optionId(o)] = value;
    }
    return values;
  }
  if (format === "source") return readSource(raw, options);
  if (format === "cod") return readCod(raw, options);
  throw Error("Dieses Konfigurationsformat wird nicht bearbeitet.");
}

export function verifyConfig(spec:ConfigSpec,raw:string,changes:Record<string,string>){
  const actual=configValues(spec.format,raw,spec.options);
  for(const [key,expected] of Object.entries(changes)){
    const option=spec.options.find(o=>optionId(o)===key);
    if(!option||!Object.hasOwn(actual,key))throw Error("Einstellung fehlt nach dem Schreiben.");
    const match=option.type==="number"||option.type==="integer"
      ?actual[key]!==""&&Number(actual[key])===Number(expected):actual[key]===expected;
    if(!match)throw Error(`Einstellung nicht bestätigt: ${option.label.de}`);
  }
}
export function applyConfigChanges(format: ConfigSpec["format"], raw: string, options: ConfigOption[], changes: Record<string, string>) {
  const byId = new Map(options.map(o => [optionId(o), o]));
  for (const [id, value] of Object.entries(changes)) {
    const o = byId.get(id);
    if (!o) throw Error("Nicht freigegebene Einstellung: " + id);
    validateOptionValue(o, value);
  }
  if (format === "palworld") return applyPalworld(raw, options, changes);
  if (format === "vu") return applyVu(raw, options, changes);
  if (format === "terraria") return applyTerraria(raw, options, changes);
  if (format === "properties") return applyKeyValues(raw, options, changes, false);
  if (format === "ini") return applyKeyValues(raw, options, changes, true);
  if (format === "propertyxml") return applyPropertyXml(raw, options, changes);
  if (format === "lines") return applyLines(raw, options, changes);
  if (format === "json") {
    let doc: unknown;
    try { doc = JSON.parse(raw); } catch { throw Error("Konfigurationsdatei ist kein gültiges JSON."); }
    if (!doc || typeof doc !== "object" || Array.isArray(doc)) throw Error("Konfigurationsdatei ist kein JSON-Objekt.");
    for (const [id, value] of Object.entries(changes)) {
      const o = byId.get(id)!;
      setPath(doc as Record<string, unknown>, o.key, jsonValue(o, value));
    }
    return JSON.stringify(doc, null, 2) + "\n";
  }
  if (format === "source") return applySource(raw, options, changes);
  if (format === "cod") return applyCod(raw, options, changes);
  throw Error("Dieses Konfigurationsformat wird nicht bearbeitet.");
}
