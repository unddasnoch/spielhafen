import messages from "./english.json" with {type:"json"};

export const english=typeof document==="undefined"||document.documentElement.lang!=="de";
export const locale=english?"en-US":"de-DE";
const dictionary:Record<string,string>=messages;
const lookup=(key:string)=>Object.hasOwn(dictionary,key)?dictionary[key]:undefined;

// Dynamic messages include ports, server names and other values. Match complete
// static fragments at word boundaries; never translate a command or a URL.
const fragments=new Map<string,string[]>();
for(const key of Object.keys(dictionary)){
  if(key.length<4||!/[a-zäöüß]/i.test(key)||key==="Start")continue;
  const first=key[0];
  if(!fragments.has(first))fragments.set(first,[]);
  fragments.get(first)!.push(key);
}
for(const list of fragments.values())list.sort((a,b)=>b.length-a.length);
const word=/[\p{L}\d_]/u;
function line(s:string){
  const direct=lookup(s);
  if(direct!==undefined)return direct;
  const imported=s.match(/^Serverdateien fehlen\. Bitte (.+) in (.+) bereitstellen\.$/);
  if(imported)return `Server files are missing. Place ${imported[1]} in ${imported[2]}.`;
  const links=s.match(/^Verknüpfungen und Sonderdateien aus (.+) entfernen\.$/);
  if(links)return `Remove links and special files from ${links[1]}.`;
  const invalidOption=s.match(/^(.+): Ungültiger Wert\. Bitte den Vorschlag oder die angegebenen Grenzen verwenden\.$/);
  if(invalidOption)return `${lookup(invalidOption[1])??invalidOption[1]}: Invalid value. Use the suggested value or stay within the stated limits.`;
  if(/^\d+ ist frei/.test(s))return s.replace(" ist frei"," is available").replace(" und "," and ").replace(" sind verfügbar."," are available.");
  if(/^\d+ ist nicht frei:/.test(s))return s.replace(" ist nicht frei:"," is unavailable:")
    .replace("Das Spielhafen-Panel selbst nutzt","Spielhafen is using")
    .replace(/Der Server „(.*)“ belegt Port (\d+) bereits\./,'Server "$1" is already using port $2.')
    .replace("Ein anderes Programm oder ein Container belegt","Another application or container is using").replace("auf diesem Rechner.","on this computer.");
  if(!s.includes(" ")||s.length>2000||/^(?:https?:|docker |[A-Z]:\\|\/)/.test(s))return s;
  let out="";
  for(let i=0;i<s.length;){
    const token=s.slice(i).match(/^(?:https?:\/\/\S+|`[^`]+`)/);
    if(token){out+=token[0];i+=token[0].length;continue;}
    const match=(!i||!word.test(s[i-1]))&&fragments.get(s[i])?.find(k=>s.startsWith(k,i)&&!word.test(s[i+k.length]??""));
    if(match){out+=dictionary[match];i+=match.length;}
    else out+=s[i++];
  }
  return out;
}
export function translate(text:string){
  if(!english||!text.trim())return text;
  return text.replace(/^([^\S\n]*)(.*?)([^\S\n]*)$/gm,(_,left,body,right)=>left+line(body)+right);
}
export const confirmAction=(message:string)=>window.confirm(translate(message));
