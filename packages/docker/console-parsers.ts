import type {ConsolePlayer} from "./console-catalog.ts";

const strip=(s:string)=>s.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g,"").replace(/\r/g,"");
const lines=(s:string)=>strip(s).split("\n").map((line:string)=>line.replace(/\s+$/,""));
const uniq=(items:ConsolePlayer[])=>items.filter((item,index)=>items.findIndex(other=>other.id===item.id)===index);
const num=(value:unknown)=>{const parsed=Number(value);return Number.isFinite(parsed)?parsed:null;};

export function parseSourceStatus(text:string):ConsolePlayer[]{
  const players:ConsolePlayer[]=[];
  for(const raw of lines(text)){
    const line=raw.trim();
    const match=/^#\s+(\d+)\s+(?:(\d+)\s+)?"([^"]+)"\s+(\S+)\s+(\S+)\s+(\d+)\s+(\d+)\s+(\w+)(?:\s+(\S+))?/.exec(line);
    if(!match)continue;
    const [,id, ,name,steamId,connected,ping,loss,state,address]=match;
    players.push({id,name,steamId,ping:num(ping),ip:address&&address.includes(":")?address:undefined,
      detail:[steamId,connected,`${ping} ms`,state].filter(Boolean).join(" · ")});
  }
  return uniq(players);
}

export function parseOpenMpPlayers(text:string):ConsolePlayer[]{
  const players:ConsolePlayer[]=[];
  for(const raw of lines(text)){
    const line=raw.trim();
    if(!line||/^ID\s+Name\s+Ping\s+IP/i.test(line))continue;
    const parts=line.split(/\t+/).map((part:string)=>part.trim());
    if(parts.length<2||!/^\d{1,4}$/.test(parts[0]))continue;
    const ping=num(parts[2]);
    players.push({id:parts[0],name:parts[1],ping,ip:parts[3]||undefined,
      detail:[ping!==null?`${ping} ms`:null,parts[3]||null].filter(Boolean).join(" · ")});
  }
  return uniq(players);
}

export function parseFactorioPlayers(text:string):ConsolePlayer[]{
  const players:ConsolePlayer[]=[];
  for(const raw of lines(text)){
    const line=raw.replace(/\s+$/,"");
    if(!line.trim()||/players?\s*\(/i.test(line)||/no players/i.test(line)||/^\s*\/players/i.test(line))continue;
    const match=/^\s{1,}(.+?)(?:\s+\((online|offline)\))?\s*$/i.exec(line);
    if(!match)continue;
    const name=match[1].trim();
    if(!name||/^(online|offline)$/i.test(name)||match[2]?.toLowerCase()==="offline")continue;
    players.push({id:name,name,detail:match[2]?match[2].toLowerCase():"online"});
  }
  return uniq(players);
}

export function parseTerrariaPlayers(text:string):ConsolePlayer[]{
  const all=lines(text);
  for(let i=all.length-1;i>=0;i--){
    const summary=all[i];
    const empty=/No players connected\.?/i.test(summary);
    const countMatch=/(\d+)\s+players?\s+connected\.?/i.exec(summary);
    if(!empty&&!countMatch)continue;
    if(empty)return [];
    const expected=Number(countMatch![1]);
    const collected:ConsolePlayer[]=[];
    for(let j=i-1;j>=0&&collected.length<expected;j--){
      const row=/^\s*(.+?)\s+\(([^)]+)\)\s*$/.exec(all[j]);
      if(!row){if(all[j].trim())break;else continue;}
      const free=collected.length===0;
      collected.unshift({id:row[1].trim(),name:row[1].trim(),ip:row[2].trim(),detail:`${free?"Adresse: ":""}${row[2].trim()}`});
    }
    if(collected.length===expected)return uniq(collected);
    return uniq(collected);
  }
  return [];
}

export function parseBedrockPlayers(text:string):ConsolePlayer[]{
  const all=lines(text);
  for(let i=all.length-1;i>=0;i--){
    const match=/There are (\d+)\s*(?:\/|of a max of)\s*\d+\s+players online:?\s*(.*)$/i.exec(all[i]);
    if(!match)continue;
    const count=Number(match[1]);
    if(count===0)return [];
    const names:string[]=[];
    const tail=match[2].trim();
    if(tail)names.push(...tail.split(/\s*,\s*/).map(name=>name.trim()).filter(Boolean));
    else{
      for(let j=i+1;j<all.length&&names.length<count;j++){
        const cleaned=all[j].replace(/^\[[^\]]+\]\s*/,"").trim();
        if(!cleaned)break;
        if(/^\[[^\]]+\]/.test(all[j])&&!cleaned)continue;
        Names: for(const part of cleaned.split(/\s*,\s*/)){
          const name=part.trim();if(name)names.push(name);
          if(names.length>=count)break Names;
        }
      }
    }
    return uniq(names.slice(0,count).map(name=>({id:name,name,detail:"Bedrock-Spielername"})));
  }
  return [];
}

export function parseCodStatus(text:string):ConsolePlayer[]{
  const players:ConsolePlayer[]=[];
  for(const raw of lines(text)){
    const line=raw.trim();
    if(!line)continue;
    const idMatch=/\b(?:num|client|slot|id):\s*(\d+)/i.exec(line);
    if(idMatch){
      const nameMatch=/\bname:\s*(.+?)(?=\s{2,}\w[\w -]*:|$)/i.exec(line);
      if(!nameMatch)continue;
      const pingMatch=/\bping:\s*(-?\d+)/i.exec(line);
      const ipMatch=/\b(?:ip|address):\s*([^\s]+)/i.exec(line);
      const guidMatch=/\bguid:\s*([^\s]+)/i.exec(line);
      const ping=pingMatch?Number(pingMatch[1]):null;
      players.push({id:idMatch[1],name:nameMatch[1].trim(),ping,ip:ipMatch?.[1],
        detail:[guidMatch?.[1]?`GUID ${guidMatch[1]}`:null,ping!==null?`${ping} ms`:null].filter(Boolean).join(" · ")});
      continue;
    }
    const row=/^\s*(\d+)\s+(-?\d+)\s+(CNCT|ZMBI|BOT)?\s*(\d*)\s+(.{1,16}?)\s{2,}(\S+)(?:\s+.*)?$/.exec(line);
    if(row&&/CNCT|ZMBI/i.test(row[3]??"")){
      const ping=row[4]?Number(row[4]):null;
      players.push({id:row[1],name:row[5].trim(),ping,detail:[row[2]?`Score ${row[2]}`:null,row[6],ping!==null?`${ping} ms`:null].filter(Boolean).join(" · ")});
    }
  }
  return uniq(players);
}

function csv(line:string):string[]{
  const cells:string[]=[];let cell="",quoted=false;
  for(let i=0;i<line.length;i++){
    const ch=line[i];
    if(quoted){
      if(ch==='"'&&line[i+1]==='"'){cell+='"';i++;}
      else if(ch==='"')quoted=false;
      else cell+=ch;
    }else if(ch==='"')quoted=true;
    else if(ch===","){cells.push(cell);cell="";}
    else cell+=ch;
  }
  cells.push(cell);
  return cells.map(value=>value.trim());
}

export function parsePalworldPlayers(text:string):ConsolePlayer[]{
  const players:ConsolePlayer[]=[];
  let header=false;
  for(const raw of lines(text)){
    const line=raw.trim();
    if(!line)continue;
    const cells=csv(line);
    if(cells.length>=3&&cells[0].toLowerCase()==="name"&&cells[1].toLowerCase()==="playeruid"&&cells[2].toLowerCase()==="steamid"){header=true;continue;}
    if(!header||cells.length<3)continue;
    const [name,playerUid,steamId]=cells;
    const id=steamId||playerUid;
    if(!name||!id||/^RCON\b/i.test(name))continue;
    players.push({id,name,steamId:steamId||undefined,
      detail:[steamId?`SteamID ${steamId}`:null,playerUid&&playerUid!==steamId?`UID ${playerUid}`:null].filter(Boolean).join(" · ")});
  }
  return uniq(players);
}

export function parseArkPlayers(text:string):ConsolePlayer[]{
  const players:ConsolePlayer[]=[];
  for(const raw of lines(text)){
    const line=raw.trim();
    const match=/^(\d+)\.\s+(.+?),\s*(\d{10,20})\s*$/.exec(line)||/^(\d+)\.\s+(.+?)\s*\((\d{10,20})\)\s*$/.exec(line);
    if(!match)continue;
    players.push({id:match[3],name:match[2].trim(),steamId:match[3],detail:`SteamID ${match[3]}`});
  }
  return uniq(players);
}

export function parse7dtdPlayers(text:string):ConsolePlayer[]{
  const players:ConsolePlayer[]=[];
  for(const raw of lines(text)){
    const line=raw.trim();
    if(!line.includes("id=")||!/^\d+\./.test(line))continue;
    const index=/^(\d+)\.\s*/.exec(line)![1];
    const entity=/id=(\d+)/.exec(line)?.[1];
    const body=line.replace(/^\d+\.\s*/,"");
    const id=entity??"";
    const name=/^\s*id=\d+,\s*(.+?),\s*(?:pos=|position=|x=|y=|z=|rot=|steamid|pltfmid|crossid|ip=)/i.exec(body)?.[1]?.trim()
      ??/^id=\d+,\s*([^,]+)/.exec(body)?.[1]?.trim() ?? `Spieler ${index}`;
    const platform=/pltfmid=([^,\s]+)/i.exec(line)?.[1];
    const cross=/crossid=([^,\s]+)/i.exec(line)?.[1];
    const ip=/ip=([^,\s]+)/i.exec(line)?.[1];
    const ping=num(/ping=(\d+)/i.exec(line)?.[1]);
    const selector=platform||cross||`id=${id}`;
    players.push({id:selector,name,steamId:platform,ip,ping,
      detail:[platform?`Plattform-ID ${platform}`:null,cross?`EOS ${cross}`:null,ping!==null?`${ping} ms`:null].filter(Boolean).join(" · ")});
  }
  return uniq(players);
}

export function parseRustPlayers(text:string):ConsolePlayer[]{
  const trimmed=text.trim();
  if(trimmed.startsWith("[")){
    try{
      const rows=JSON.parse(trimmed) as Record<string,unknown>[];
      if(Array.isArray(rows))return uniq(rows.map(row=>{
        const id=String(row.SteamID??row.steamId??row.steamid??"");
        const name=String(row.DisplayName??row.Name??row.name??id);
        const ping=num(row.Ping??row.ping);
        const address=typeof row.Address==="string"?row.Address:undefined;
        return {id,name,ping,ip:address,steamId:id,detail:[`SteamID ${id}`,ping!==null?`${ping} ms`:null].filter(Boolean).join(" · ")};
      }).filter(player=>player.id));
    }catch{}
  }
  const players:ConsolePlayer[]=[];
  for(const raw of lines(text)){
    const line=raw.trim();
    const match=/^(\d{17})\s+(?:"([^"]+)"|(.+?))\s+(\d{1,4})\s+([\d.]+)\s+(\S+)(?:\s+\S+.*)?$/.exec(line);
    if(!match)continue;
    players.push({id:match[1],name:(match[2]??match[3]??match[1]).trim(),steamId:match[1],ping:Number(match[4]),ip:match[6],
      detail:[`SteamID ${match[1]}`,`${match[4]} ms`].join(" · ")});
  }
  return uniq(players);
}

export function parseConanPlayers(text:string):ConsolePlayer[]{
  const players:ConsolePlayer[]=[];
  let columns:number|null=null;
  for(const raw of lines(text)){
    const line=raw.trim();
    if(!line.includes("|"))continue;
    const cells=line.split("|").map((cell:string)=>cell.trim()).filter((cell:string,index:number,array:string[])=>!(cell===""&&(index===0||index===array.length-1)));
    if(cells.some((cell:string)=>/^char(?:acter)? name$/i.test(cell))&&cells.some((cell:string)=>/user\s*id/i.test(cell))){
      columns=cells.findIndex((cell:string)=>/^idx|^index/i.test(cell));continue;
    }
    if(columns===null||cells.length<4)continue;
    const [index,charName,playerName,userId,platformId,platformName]=cells;
    if(!/^\d+$/.test(index)||!userId)continue;
    const name=charName||playerName||userId;
    players.push({id:userId,name,detail:[platformId?`Plattform-ID ${platformId}`:null,platformName||null,`Index ${index}`].filter(Boolean).join(" · ")});
  }
  return uniq(players);
}

export function parseSoulmaskPlayers(text:string):ConsolePlayer[]{
  const players:ConsolePlayer[]=[];
  for(const raw of lines(text)){
    const line=raw.trim();
    if(!line.startsWith("|"))continue;
    const cells=line.split("|").map((cell:string)=>cell.trim()).filter(Boolean);
    if(cells.some((cell:string)=>/steam|account|player name|body id/i.test(cell)))continue;
    const steamId=cells.find((cell:string)=>/^\d{17}$/.test(cell));
    if(!steamId)continue;
    const rest=cells.filter((cell:string)=>cell!==steamId);
    const name=rest[0]||steamId;
    const body=rest.find((cell:string)=>cell!==name);
    players.push({id:steamId,name,steamId,detail:[`SteamID ${steamId}`,body?`Körper-ID ${body}`:null].filter(Boolean).join(" · ")});
  }
  return uniq(players);
}

/** Entfernt Steuerzeichen und Anführungszeichen aus Gründen oder Namen für Konsolenbefehle. */
export function commandValue(value:string,max=160){
  return value.replace(/[\x00-\x1f\x7f]/g," ").replace(/"/g,"'").replace(/\s+/g," ").trim().slice(0,max);
}
const quoted=(value:string)=>`"${commandValue(value,80)}"`;

/** Baut die Befehle für Kick/Bann aus einem zuvor serverseitig aufgelösten Spieler. */
export function buildPlayerCommands(kind:string,player:ConsolePlayer,action:"kick"|"ban",reasonInput?:string):string[]{
  const reason=commandValue(reasonInput??"",160);
  const name=commandValue(player.name,80);
  const id=player.id;
  if(action==="kick"){
    if(kind==="openmp"){if(!/^\d{1,3}$/.test(id))throw Error("Ungültige Spieler-ID.");return [`kick ${id}`];}
    if(kind==="terraria"){if(!name)throw Error("Spielername fehlt.");return [`kick ${name}`];}
    if(kind==="bedrock"){if(!name)throw Error("Spielername fehlt.");return [`kick ${quoted(name)}${reason?` ${reason}`:""}`];}
    if(kind==="cod"||kind.startsWith("cod-")){if(!/^\d{1,3}$/.test(id))throw Error("Ungültige Slot-Nummer.");return [`clientkick ${id}`];}
    if(kind==="factorio"){if(!name)throw Error("Spielername fehlt.");return [`/kick ${/\s/.test(name)?quoted(name):name} ${reason||"Entfernt durch Admin"}`];}
    if(["cs2","csgo-legacy","garrys-mod"].includes(kind)){if(!/^\d{1,10}$/.test(id))throw Error("Ungültige UserID.");return [`kickid ${id}${reason?` ${reason}`:""}`];}
    if(kind==="ark-se"||kind==="ark-survival-ascended"){if(!/^\d{10,20}$/.test(id))throw Error("Ungültige SteamID.");return [`KickPlayer ${id}`];}
    if(kind==="conan-exiles"){if(!/^[A-Za-z0-9_-]{3,80}$/.test(id))throw Error("Ungültige User-ID.");return [`kickplayer userid ${id}${reason?` ${reason}`:""}`];}
    if(kind==="palworld"){if(!/^[A-Za-z0-9_:.-]{3,80}$/.test(id))throw Error("Ungültige Spieler-ID.");return [`KickPlayer ${id}`];}
    if(kind==="seven-days-to-die"){if(!/^[A-Za-z0-9_-]{3,80}$/.test(id))throw Error("Ungültige Plattform-ID.");return [`kick ${id}${reason?` "${reason}"`:""}`];}
    if(kind==="rust"){if(!/^\d{17}$/.test(id))throw Error("Ungültige SteamID64.");return [`kick "${id}"${reason?` "${reason}"`:""}`];}
    if(kind==="soulmask"){if(!name)throw Error("Spielername fehlt.");return [`kick ${/\s/.test(name)?quoted(name):name}`];}
  }else{
    if(kind==="openmp"){if(!/^\d{1,3}$/.test(id))throw Error("Ungültige Spieler-ID.");return [`ban ${id}`];}
    if(kind==="terraria"){if(!name)throw Error("Spielername fehlt.");return [`ban ${name}`];}
    if(kind==="bedrock"){if(!name)throw Error("Spielername fehlt.");return [`ban ${quoted(name)}${reason?` ${reason}`:""}`];}
    if(kind==="cod"||kind.startsWith("cod-")){if(!/^\d{1,3}$/.test(id))throw Error("Ungültige Slot-Nummer.");return [`banClient ${id}`];}
    if(kind==="factorio"){if(!name)throw Error("Spielername fehlt.");return [`/ban ${/\s/.test(name)?quoted(name):name} ${reason||"Gebannt durch Admin"}`];}
    if(["cs2","csgo-legacy","garrys-mod"].includes(kind)){
      const steamId=player.steamId??"";
      if(!/^[A-Za-z0-9_\[\]:.-]{2,80}$/.test(steamId))throw Error("SteamID des Spielers fehlt oder ist ungültig.");
      return [`banid 0 ${steamId} kick`,"writeid"];
    }
    if(kind==="ark-se"||kind==="ark-survival-ascended"){if(!/^\d{10,20}$/.test(id))throw Error("Ungültige SteamID.");return [`BanPlayer ${id}`];}
    if(kind==="conan-exiles"){if(!/^[A-Za-z0-9_-]{3,80}$/.test(id))throw Error("Ungültige User-ID.");return [`banplayer userid ${id}${reason?` ${reason}`:""}`];}
    if(kind==="palworld"){if(!/^[A-Za-z0-9_:.-]{3,80}$/.test(id))throw Error("Ungültige Spieler-ID.");return [`BanPlayer ${id}`];}
    if(kind==="seven-days-to-die"){if(!/^[A-Za-z0-9_-]{3,80}$/.test(id))throw Error("Ungültige Plattform-ID.");return [`ban add ${id} 100 years${reason?` "${reason}"`:""}`];}
    if(kind==="rust"){if(!/^\d{17}$/.test(id))throw Error("Ungültige SteamID64.");return [`ban "${id}"${reason?` "${reason}"`:""}`];}
    if(kind==="soulmask"){if(!name)throw Error("Spielername fehlt.");return [`ban ${/\s/.test(name)?quoted(name):name}`];}
  }
  throw Error("Spielerverwaltung wird für dieses Spiel nicht unterstützt.");
}
