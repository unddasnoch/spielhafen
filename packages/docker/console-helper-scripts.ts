/** Node-Skript für die kurzlebige, isolierte RCON-/Telnet-/WebRCON-Hilfe im Server-Netzwerk. */
export const CONSOLE_HELPER_SCRIPT=String.raw`
const net=require('node:net'),dgram=require('node:dgram'),fs=require('node:fs');
const kind=process.argv[1]||'';
const base=process.env.CONSOLE_DATA_DIR||'/data';
const testPort=Number(process.env.CONSOLE_TEST_PORT)||0;
function fail(message){process.stderr.write(String(message)+'\n');process.exit(1);}
function read(rel){try{return fs.readFileSync(base+'/'+rel,'utf8');}catch{return null;}}
function secret(){const value=read('.panel-rcon');return value?value.trim():'';}
function missingConsole(){fail('Die Konsole ist für diesen Server noch nicht eingerichtet. Server einmal neu starten oder neu anlegen.');}
function requireSecret(){const value=secret();if(!value||value.length<8)missingConsole();return value;}
function inputCommand(){
  const text=fs.readFileSync(0,'utf8').replace(/\r?\n$/,'').trim();
  if(!text||text.length>2048||/[\x00-\x08\x0b-\x1f\x7f]/.test(text))fail('Ungültiger Konsolenbefehl.');
  return text;
}
function sourceConfig(kindName){
  if(kindName==='v-rising'){
    let config;try{config=JSON.parse(read('save-data/Settings/ServerHostSettings.json')||'null');}catch{}
    if(!config)fail('V-Rising-Konfiguration konnte nicht gelesen werden.');
    const rcon=config.RCON||{};
    if(rcon.Enabled!==true)fail('RCON ist in den V-Rising-Servereinstellungen nicht aktiviert (RCON.Enabled).');
    if(typeof rcon.Password!=='string'||!rcon.Password)fail('Für RCON ist kein Passwort gesetzt (RCON.Password).');
    return {port:Number(rcon.Port)||25575,password:rcon.Password};
  }
  if(kindName==='palworld'){
    const text=read('Pal/Saved/Config/LinuxServer/PalWorldSettings.ini');if(text===null)fail('Palworld-Konfiguration konnte nicht gelesen werden.');
    const configText=text;
    const values={};
    const options=/OptionSettings=\(([^\n]*)\)/.exec(configText);
    const inner=options?options[1]:configText;
    const parts=[];let current='',quoted=false;
    for(const ch of inner){
      if(ch==='"'){quoted=!quoted;current+=ch;}
      else if(ch===','&&!quoted){parts.push(current);current='';}
      else current+=ch;
    }
    parts.push(current);
    for(const part of parts){const i=part.indexOf('=');if(i<0)continue;let v=part.slice(i+1).trim();if(v.startsWith('"')&&v.endsWith('"'))v=v.slice(1,-1);values[part.slice(0,i).trim()]=v;}
    if((values.RCONEnabled||'').toLowerCase()!=='true')fail('RCON ist in den Palworld-Servereinstellungen nicht aktiviert (RCONEnabled).');
    if(!values.AdminPassword)fail('Für RCON ist kein AdminPassword gesetzt.');
    return {port:Number(values.RCONPort)||25575,password:values.AdminPassword};
  }
  if(kindName==='ark-se'){
    const text=read('ShooterGame/Saved/Config/LinuxServer/GameUserSettings.ini');if(text===null)fail('ARK-Konfiguration konnte nicht gelesen werden.');
    const values={};let active=false;
    for(const raw of text.replace(/\r/g,'').split('\n')){
      const line=raw.trim();if(/^\[/.test(line)){active=/^\[ServerSettings\]$/i.test(line);continue;}
      if(!active)continue;const i=line.indexOf('=');if(i<1)continue;values[line.slice(0,i).trim().toLowerCase()]=line.slice(i+1).trim();
    }
    if((values.rconenabled||'').toLowerCase()!=='true')fail('RCON ist in der ARK-Konfiguration nicht aktiviert (RCONEnabled).');
    if(!values.serveradminpassword)fail('Für RCON ist kein ServerAdminPassword gesetzt.');
    return {port:Number(values.rconport)||27020,password:values.serveradminpassword};
  }
  const ports={factorio:27015,cs2:27015,'csgo-legacy':27015,'garrys-mod':27015,'ark-survival-ascended':27020,'conan-exiles':25575,soulmask:19000};
  if(!Object.prototype.hasOwnProperty.call(ports,kindName))fail('Unbekanntes Konsolenprofil.');
  return {port:testPort||ports[kindName],password:requireSecret()};
}
function sourceRcon(port,password,command){
  const socket=net.createConnection({host:'127.0.0.1',port:testPort||port});
  let stage='auth',incoming=Buffer.alloc(0),output=[],done=false,authTimer,commandTimer,settleTimer;
  function packet(id,type,body){const b=Buffer.from(body,'utf8'),buf=Buffer.alloc(14+b.length);buf.writeInt32LE(10+b.length,0);buf.writeInt32LE(id,4);buf.writeInt32LE(type,8);b.copy(buf,12);return buf;}
  function finish(code,message){
    if(done)return;done=true;clearTimeout(authTimer);clearTimeout(commandTimer);clearTimeout(settleTimer);try{socket.end();}catch{}
    if(message)process.stderr.write(String(message)+'\n');
    if(output.length)process.stdout.write(output.join('\n'));
    process.exit(code);
  }
  socket.on('connect',()=>{authTimer=setTimeout(()=>finish(1,'RCON-Anmeldung ohne Antwort. RCON aktiviert und Server läuft?'),8000);socket.write(packet(1,3,password));});
  socket.on('data',chunk=>{
    incoming=Buffer.concat([incoming,chunk]);
    while(incoming.length>=4&&!done){
      const size=incoming.readInt32LE(0);
      if(size<10||size>1048576)return finish(1,'Ungültige RCON-Antwort.');
      if(incoming.length<4+size)break;
      const id=incoming.readInt32LE(4),type=incoming.readInt32LE(8),body=incoming.subarray(12,4+size-2).toString('utf8');
      incoming=incoming.subarray(4+size);
      if(stage==='auth'){
        if(id===-1)return finish(1,'RCON-Anmeldung fehlgeschlagen. Passwort in der Serverkonfiguration prüfen.');
        if(id===1){stage='command';clearTimeout(authTimer);commandTimer=setTimeout(()=>finish(1,'RCON hat nicht auf den Befehl geantwortet.'),8000);socket.write(packet(2,2,command));}
      }else if(stage==='command'&&id===2){
        clearTimeout(commandTimer);if(body)output.push(body.replace(/\0/g,''));clearTimeout(settleTimer);settleTimer=setTimeout(()=>finish(0,''),350);
      }
    }
  });
  socket.on('error',()=>finish(1,stage==='auth'?'RCON-Verbindung fehlgeschlagen. Ist die Konsole aktiviert und der Server gestartet?':'RCON-Verbindung unterbrochen.'));
  socket.setTimeout(20000,()=>finish(1,'RCON-Zeitüberschreitung.'));
}
function openMpRcon(password,command){
  const socket=dgram.createSocket('udp4');
  const port=testPort||7777;
  const header=Buffer.from([83,65,77,80,127,0,0,1,port&255,(port>>8)&255,0x78]);
  const pass=Buffer.from(password,'utf8'),cmd=Buffer.from(command,'utf8');
  const len=Buffer.alloc(2);len.writeUInt16LE(pass.length,0);
  const len2=Buffer.alloc(2);len2.writeUInt16LE(cmd.length,0);
  const request=Buffer.concat([header,len,pass,len2,cmd]);
  let output=[],done=false,settleTimer;
  function finish(code,message){
    if(done)return;done=true;clearTimeout(settleTimer);try{socket.close();}catch{}
    if(message)process.stderr.write(String(message)+'\n');
    if(output.length)process.stdout.write(output.join('\n'));
    process.exit(code);
  }
  socket.on('error',error=>{
    if(error&&error.code==='ECONNREFUSED')return finish(1,'open.mp-RCON-Verbindung fehlgeschlagen. Läuft der Server?');
    finish(1,'open.mp-RCON-Verbindung fehlgeschlagen.');
  });
  socket.on('message',message=>{
    if(message.length<13||!message.subarray(0,11).equals(header))return;
    const textLength=message.readUInt16LE(11);
    const text=message.subarray(13,13+textLength).toString('utf8');
    if(text==='Invalid RCON password.')return finish(1,'open.mp-RCON: Passwort ungültig. RCON-Passwort in config.json prüfen.');
    output.push(text);
    clearTimeout(settleTimer);settleTimer=setTimeout(()=>finish(0,''),350);
  });
  socket.connect(port,'127.0.0.1',()=>{
    socket.send(request,error=>{
      if(error)finish(1,'open.mp-RCON-Verbindung fehlgeschlagen.');
    });
    // open.mp sendet für Befehle ohne Ausgabe (z. B. say, kick, players ohne Spieler) kein Paket.
    settleTimer=setTimeout(()=>finish(0,''),1500);
  });
}
function rustRcon(password,command){
  if(typeof WebSocket!=='function')fail('WebSocket-Unterstützung fehlt in dieser Node-Laufzeit.');
  const port=testPort||28016;
  const socket=new WebSocket('ws://127.0.0.1:'+port+'/'+encodeURIComponent(password));
  let output=[],done=false,firstTimer,settleTimer;
  function finish(code,message){
    if(done)return;done=true;clearTimeout(firstTimer);clearTimeout(settleTimer);try{socket.close();}catch{}
    if(message)process.stderr.write(String(message)+'\n');
    if(output.length)process.stdout.write(output.join('\n'));
    process.exit(code);
  }
  firstTimer=setTimeout(()=>finish(1,'Web-RCON hat nicht geantwortet. Läuft der Server und ist RCON aktiviert?'),10000);
  socket.addEventListener('open',()=>{socket.send(JSON.stringify({Identifier:1001,Message:command,Name:'WebRcon'}));});
  socket.addEventListener('message',event=>{
    let data;try{data=JSON.parse(String(event.data));}catch{return;}
    if(Number(data.Identifier)===1001&&typeof data.Message==='string'){
      if(data.Message)output.push(data.Message);clearTimeout(firstTimer);clearTimeout(settleTimer);settleTimer=setTimeout(()=>finish(0,''),350);
    }
  });
  socket.addEventListener('error',()=>finish(1,'Web-RCON-Verbindung fehlgeschlagen. Läuft der Server und ist die Konsole eingerichtet?'));
  socket.addEventListener('close',()=>{if(!done){if(output.length)finish(0,'');else finish(1,'Web-RCON-Verbindung wurde geschlossen.');}});
}
function stripTelnet(buffer){
  const bytes=[];let skip=0;
  for(let i=0;i<buffer.length;i++){
    const b=buffer[i];
    if(skip>0){skip--;continue;}
    if(b===255){const cmd=buffer[i+1];if(cmd===255){bytes.push(255);i++;}else if(cmd>=251&&cmd<=254){skip=1;i++;}else if(cmd===250){let j=i+2;while(j<buffer.length&&!(buffer[j]===255&&buffer[j+1]===240))j++;i=j+1;}else i++;continue;}
    bytes.push(b);
  }
  return Buffer.from(bytes).toString('utf8');
}
function telnetConsole(password,command){
  const port=testPort||8081;
  const socket=net.createConnection({host:'127.0.0.1',port});
  let all='',afterCommand='',sentPass=false,sentCommand=false,done=false,overallTimer,settleTimer,authTimer;
  function finishNow(code,message){
    if(done)return;done=true;clearTimeout(overallTimer);clearTimeout(settleTimer);clearTimeout(authTimer);try{socket.end();}catch{}
    const cleaned=afterCommand.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g,'').replace(/\r/g,'').split('\n')
      .map(line=>line.replace(/\0/g,'').trim())
      .filter(line=>line&&line!==password&&line!==command&&!/^(>|#|\$|\*)\s*$/.test(line)&&!/password[:]?$/i.test(line)&&!/logon successful|logged in/i.test(line))
      .join('\n');
    if(message)process.stderr.write(String(message)+'\n');
    if(cleaned)process.stdout.write(cleaned);
    process.exit(code);
  }
  function sendPass(){
    if(sentPass||done)return;sentPass=true;clearTimeout(authTimer);socket.write(password+'\r\n');
    setTimeout(sendCommand,300);
  }
  function sendCommand(){
    if(sentCommand||done)return;sentCommand=true;clearTimeout(settleTimer);socket.write(command+'\r\n');
  }
  socket.on('connect',()=>{
    overallTimer=setTimeout(()=>{if(afterCommand.trim())finishNow(0,'');finishNow(1,'Telnet-Konsole hat nicht geantwortet. Läuft der Server?');},9000);
    authTimer=setTimeout(sendPass,700);
  });
  socket.on('data',chunk=>{
    const text=stripTelnet(chunk);all+=text;
    if(!sentPass&&/password/i.test(all)){sendPass();return;}
    if(sentPass&&!sentCommand&&/logon successful|logged in/i.test(all))sendCommand();
    if(sentCommand){
      afterCommand+=text;clearTimeout(overallTimer);clearTimeout(settleTimer);settleTimer=setTimeout(()=>finishNow(0,''),600);
      overallTimer=setTimeout(()=>finishNow(1,'Telnet-Konsole hat nicht geantwortet.'),9000);
    }
  });
  socket.on('error',()=>finishNow(1,'Telnet-Verbindung fehlgeschlagen. Läuft der Server und ist die Konsole aktiviert?'));
  socket.on('close',()=>{if(!done){if(afterCommand.trim())finishNow(0,'');else finishNow(1,'Telnet-Verbindung wurde geschlossen.');}});
}
try{
  const command=inputCommand();
  if(kind==='openmp'&&!['players','cmdlist','kick','ban'].includes(command.split(/\s+/)[0])){
    // open.mp can send no datagram for commands without output; handled explicitly below.
  }
  if(kind==='openmp'){
    let config;try{config=JSON.parse(read('config.json')||'null');}catch{}
    if(!config)fail('open.mp-Konfiguration konnte nicht gelesen werden.');
    const rcon=config.rcon||{};
    if(rcon.enable!==true)fail('RCON ist in der open.mp-Konfiguration nicht aktiviert.');
    if(typeof rcon.password!=='string'||!rcon.password)fail('Für open.mp-RCON ist kein Passwort gesetzt.');
    openMpRcon(rcon.password,command);
  }else if(kind==='rust'){
    rustRcon(requireSecret(),command);
  }else if(kind==='seven-days-to-die'){
    telnetConsole(requireSecret(),command);
  }else{
    const settings=sourceConfig(kind);
    sourceRcon(settings.port,settings.password,kind==='factorio'&&!command.startsWith('/')?'/'+command:command);
  }
}catch(error){fail(error&&error.message?error.message:'Konsolenbefehl fehlgeschlagen.');}
`;

/** Node-Skript, das vor dem Start die lokale Konsole in vorhandenen Volume-Konfigurationen einrichtet. */
export const PROVISION_HELPER_SCRIPT=String.raw`
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const kind=process.argv[1]||'';
const base=process.env.CONSOLE_DATA_DIR||'/data';
function full(rel){return path.join(base,...rel.split('/'));}
function read(rel){try{return fs.readFileSync(full(rel),'utf8');}catch{return null;}}
function write(rel,text,mode){
  const target=full(rel);fs.mkdirSync(path.dirname(target),{recursive:true});
  const tmp=target+'.panel-'+crypto.randomUUID();
  fs.writeFileSync(tmp,text,{mode:mode??0o600});fs.renameSync(tmp,target);
}
function newSecret(){return crypto.randomBytes(16).toString('hex');}
function currentSecret(){const value=read('.panel-rcon');return value&&/^[A-Za-z0-9]{16,64}$/.test(value.trim())?value.trim():null;}
function persistSecret(){const existing=currentSecret();if(existing)return existing;const next=newSecret();write('.panel-rcon',next,0o600);return next;}
function optionValue(inner,key){
  const re=new RegExp('(^|,)\\s*'+key+'\\s*=\\s*(?:"([^"]*)"|([^,)]*))');
  const match=re.exec(inner);return match?(match[2]??match[3]??'').trim():null;
}
function setOption(inner,key,raw){
  const re=new RegExp('(^|,)(\\s*'+key+'\\s*=\\s*)(?:"[^"]*"|[^,)]*)');
  if(re.test(inner))return inner.replace(re,function(_,prefix,before){return prefix+before+raw;});
  return inner.replace(/,\s*$/,'')+','+key+'='+raw;
}
function patchPalworld(){
  const rel='Pal/Saved/Config/LinuxServer/PalWorldSettings.ini',text=read(rel);if(text===null)return false;
  const match=/OptionSettings=\(([^\n]*)\)/.exec(text);if(!match)return false;
  let inner=match[1];
  const current=optionValue(inner,'AdminPassword');
  if(/^(false|0)$/i.test(optionValue(inner,'RCONEnabled')??''))return false;
  const password=current&&!/^changeme$/i.test(current)?current:newSecret();
  inner=setOption(inner,'AdminPassword','"'+password+'"');
  inner=setOption(inner,'RCONEnabled','True');
  inner=setOption(inner,'RCONPort','25575');
  const next=text.slice(0,match.index)+'OptionSettings=('+inner+')'+text.slice(match.index+match[0].length);
  write(rel,next,0o600);return true;
}
function patchVRising(){
  const rel='save-data/Settings/ServerHostSettings.json',text=read(rel);if(text===null)return false;
  let config;try{config=JSON.parse(text);}catch{return false;}
  if(!config||typeof config!=='object')return false;
  const rcon=config.RCON&&typeof config.RCON==='object'?config.RCON:{};
  const current=typeof rcon.Password==='string'?rcon.Password.trim():'';
  if(!current||/^changeme$/i.test(current)){rcon.Password=newSecret();rcon.Enabled=true;}
  rcon.Port=Number(rcon.Port)||25575;
  config.RCON=rcon;
  write(rel,JSON.stringify(config,null,2)+'\n',0o600);return true;
}
function parseIni(text){
  const rows=text.replace(/\r/g,'').split('\n').map(raw=>({raw,section:null,key:null}));
  let section='';
  for(const row of rows){const t=row.raw.trim();if(/^\[.+\]$/.test(t)){section=t;continue;}row.section=section;const i=row.raw.indexOf('=');if(i>0&&!t.startsWith(';')&&!t.startsWith('#'))row.key=row.raw.slice(0,i).trim();}
  return rows;
}
function patchIni(rel,section,updates){
  const text=read(rel);if(text===null)return false;
  const rows=parseIni(text);const target='['+section+']';
  let start=rows.findIndex(row=>row.raw.trim().toLowerCase()===target.toLowerCase());
  if(start<0){rows.push({raw:'',section:null,key:null},{raw:target,section:null,key:null},...updates.map(item=>({raw:item[0]+'='+item[1],section:target,key:item[0]})));write(rel,rows.map(row=>row.raw).join('\n')+'\n',0o600);return true;}
  let end=rows.length;for(let i=start+1;i<rows.length;i++){if(/^\[.+\]$/.test(rows[i].raw.trim())){end=i;break;}}
  const lower=new Map(updates.map(item=>[item[0].toLowerCase(),item[1]]));
  const seen=new Set();
  for(let i=start+1;i<end;i++){
    const key=rows[i].key&&rows[i].key.toLowerCase();
    if(key&&lower.has(key)){rows[i].raw=lower.get(key)===null?rows[i].raw:rows[i].raw.slice(0,rows[i].raw.indexOf('=')+1)+lower.get(key);seen.add(key);}
  }
  const insert=[];for(const [key,value] of updates){if(!seen.has(key.toLowerCase()))insert.push(key+'='+value);}
  rows.splice(end,0,...insert.map(raw=>({raw,section:target,key:null})));
  write(rel,rows.map(row=>row.raw).join('\n')+'\n',0o600);return true;
}
function patchArk(){
  const rel='ShooterGame/Saved/Config/LinuxServer/GameUserSettings.ini',text=read(rel);if(text===null)return false;
  const rows=parseIni(text);let start=rows.findIndex(row=>row.raw.trim().toLowerCase()==='[serversettings]');
  if(start<0)return false;
  let end=rows.length;for(let i=start+1;i<rows.length;i++){if(/^\[.+\]$/.test(rows[i].raw.trim())){end=i;break;}}
  const currentRow=rows.slice(start+1,end).find(row=>row.key&&row.key.toLowerCase()==='serveradminpassword');
  const current=currentRow?currentRow.raw.slice(currentRow.raw.indexOf('=')+1).trim().replace(/^"|"$/g,''):'';
  const password=current&&!/^change-?me/i.test(current)?current:newSecret();
  return patchIni(rel,'ServerSettings',[['ServerAdminPassword',password],['RCONEnabled','True'],['RCONPort','27020']]);
}
function patch7dtd(){
  const rel='panel/serverconfig.xml',text=read(rel);if(text===null)return false;
  const password=persistSecret();
  function setProperty(source,name,value){
    const re=new RegExp('(<property\\s+name="'+name+'"\\s+value=")[^"]*(")','i');
    if(re.test(source))return source.replace(re,'$1'+value+'$2');
    const close=source.lastIndexOf('</ServerSettings>');
    if(close>=0)return source.slice(0,close)+'  <property name="'+name+'" value="'+value+'"/>\n'+source.slice(close);
    return source;
  }
  let next=text;
  next=setProperty(next,'TelnetEnabled','true');
  next=setProperty(next,'TelnetPort','8081');
  next=setProperty(next,'TelnetPassword',password);
  write(rel,next,0o600);return true;
}
function patchOpenMp(){
  const rel='config.json',text=read(rel);if(text===null)return false;
  let config;try{config=JSON.parse(text);}catch{return false;}
  if(!config||typeof config!=='object')return false;
  const rcon=config.rcon&&typeof config.rcon==='object'?config.rcon:{};
  const current=typeof rcon.password==='string'?rcon.password.trim():'';
  if(!current||/^change-?me\d*$/i.test(current)){rcon.password=newSecret();rcon.enable=true;}
  if(rcon.enable===undefined)rcon.enable=true;
  config.rcon=rcon;
  write(rel,JSON.stringify(config,null,2)+'\n',0o600);return true;
}
let changed=false;
if(kind==='palworld')changed=patchPalworld();
else if(kind==='v-rising')changed=patchVRising();
else if(kind==='ark-se')changed=patchArk();
else if(kind==='seven-days-to-die')changed=patch7dtd();
else if(kind==='openmp')changed=patchOpenMp();
else process.exit(2);
process.stdout.write(JSON.stringify({ok:true,kind,changed})+'\n');
`;
