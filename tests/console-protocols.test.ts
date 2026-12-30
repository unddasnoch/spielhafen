import {test} from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {createServer as createTcpServer,type Socket} from "node:net";
import {createSocket} from "node:dgram";
import {createServer as createHttpServer} from "node:http";
import {createHash} from "node:crypto";
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,existsSync,statSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {CONSOLE_HELPER_SCRIPT,PROVISION_HELPER_SCRIPT} from "../packages/docker/console-helper-scripts.ts";
import {consoleHelperDockerArgs} from "../packages/docker/console.ts";

function runScript(script:string,kind:string,dir:string,port:number,input=""){
  return new Promise<{code:number|null;stdout:string;stderr:string}>((resolve,reject)=>{
    const child=spawn(process.execPath,["-e",script,kind],{env:{...process.env,CONSOLE_DATA_DIR:dir,CONSOLE_TEST_PORT:String(port)},stdio:["pipe","pipe","pipe"]});
    let stdout="",stderr="";
    child.stdout.on("data",chunk=>{stdout+=chunk;});
    child.stderr.on("data",chunk=>{stderr+=chunk;});
    child.once("error",reject);
    child.once("close",code=>resolve({code,stdout:stdout.trim(),stderr:stderr.trim()}));
    child.stdin.end(input);
  });
}
async function listen<T>(server:T){await new Promise<void>(resolve=>{(server as any).listen(0,"127.0.0.1",resolve);});return ((server as any).address() as {port:number}).port;}
async function close(server:any){await new Promise<void>(resolve=>server.close(()=>resolve()));}

function rconPacket(id:number,type:number,body:string){
  const data=Buffer.from(body,"utf8"),buf=Buffer.alloc(14+data.length);
  buf.writeInt32LE(10+data.length,0);buf.writeInt32LE(id,4);buf.writeInt32LE(type,8);data.copy(buf,12);return buf;
}
async function sourceMock(password:string,command:string,responseType=0,chunks=["Antwort 1","Antwort 2"]){
  const seen:string[]=[];
  const server=createTcpServer(socket=>{
    socket.on("error",()=>{});
    let buffer=Buffer.alloc(0);
    socket.on("data",chunk=>{
      buffer=Buffer.concat([buffer,chunk]);
      while(buffer.length>=4){
        const size=buffer.readInt32LE(0);if(buffer.length<4+size)break;
        const id=buffer.readInt32LE(4),type=buffer.readInt32LE(8),body=buffer.subarray(12,4+size-2).toString("utf8");
        buffer=buffer.subarray(4+size);seen.push(`${id}:${type}:${body}`);
        if(type===3)socket.write(rconPacket(id===1&&body===password?1:-1,2,""));
        else if(type===2&&body===command){for(const part of chunks)socket.write(rconPacket(2,responseType,part));}
      }
    });
  });
  const port=await listen(server);
  return {port,seen,close:()=>close(server)};
}
function tempDir(){return mkdtempSync(join(tmpdir(),"panel-console-"));}
function secretFile(dir:string){writeFileSync(join(dir,".panel-rcon"),"0123456789abcdef0123456789abcdef");}

test("Konsolen-Helfer bekommt stdin, UID 1000 und schreibgeschütztes Volume",()=>{
  const args=consoleHelperDockerArgs("omp-test","omp-volume","openmp");
  assert.ok(args.includes("-i"),"Docker muss stdin an den Helfer durchreichen");
  assert.deepEqual(args.slice(args.indexOf("--user"),args.indexOf("--user")+2),["--user","1000:1000"]);
  assert.ok(args.includes("omp-volume:/data:ro"));
  assert.ok(args.includes("--read-only"));
  assert.ok(args.includes("--network")&&args.includes("container:omp-test"));
  assert.equal(args.at(-1),"openmp");
});

test("Source-RCON-Helfer: Anmeldung, Befehl und Antworttypen",async()=>{
  const dir=tempDir();secretFile(dir);
  const mock=await sourceMock("0123456789abcdef0123456789abcdef","status",0,["Hostname: Test","2 Spieler"]);
  try{
    const result=await runScript(CONSOLE_HELPER_SCRIPT,"cs2",dir,mock.port,"status\n");
    assert.equal(result.code,0,result.stderr);
    assert.equal(result.stdout,"Hostname: Test\n2 Spieler");
    assert.deepEqual(mock.seen,["1:3:0123456789abcdef0123456789abcdef","2:2:status"]);
  }finally{await mock.close();rmSync(dir,{recursive:true,force:true});}
});

test("Source-RCON-Helfer akzeptiert Antworttyp 2 (Conan) und gleicht Factorio-Slash an",async()=>{
  const dir=tempDir();secretFile(dir);
  let mock=await sourceMock("0123456789abcdef0123456789abcdef","listplayers",2,["Idx | Char name","0 | Alice"]);
  try{
    const result=await runScript(CONSOLE_HELPER_SCRIPT,"conan-exiles",dir,mock.port,"listplayers");
    assert.equal(result.code,0,result.stderr);assert.match(result.stdout,/Alice/);assert.ok(mock.seen.includes("2:2:listplayers"));
  }finally{await mock.close();}
  mock=await sourceMock("0123456789abcdef0123456789abcdef","/players online",0,["Online players (1):","  Alice (online)"]);
  try{
    const result=await runScript(CONSOLE_HELPER_SCRIPT,"factorio",dir,mock.port,"players online");
    assert.equal(result.code,0,result.stderr);assert.match(result.stdout,/Alice/);assert.ok(mock.seen.includes("2:2:/players online"),mock.seen.join("|"));
  }finally{await mock.close();rmSync(dir,{recursive:true,force:true});}
});

test("Source-RCON-Helfer meldet falsches Passwort verständlich",async()=>{
  const dir=tempDir();secretFile(dir);
  const mock=await sourceMock("different-password","status");
  try{
    const result=await runScript(CONSOLE_HELPER_SCRIPT,"csgo-legacy",dir,mock.port,"status");
    assert.notEqual(result.code,0);assert.match(result.stderr,/Anmeldung fehlgeschlagen/);
  }finally{await mock.close();rmSync(dir,{recursive:true,force:true});}
});

test("Palworld-RCON liest Zugangsdaten aus der Serverkonfiguration",async()=>{
  const dir=tempDir();mkdirSync(join(dir,"Pal/Saved/Config/LinuxServer"),{recursive:true});
  writeFileSync(join(dir,"Pal/Saved/Config/LinuxServer/PalWorldSettings.ini"),'[/Script/Pal.PalGameWorldSettings]\nOptionSettings=(ServerName="Test",AdminPassword="pal-pass-123",RCONEnabled=True,RCONPort=25575)\n');
  const mock=await sourceMock("pal-pass-123","ShowPlayers",0,["name,playeruid,steamid"]);
  try{
    const result=await runScript(CONSOLE_HELPER_SCRIPT,"palworld",dir,mock.port,"ShowPlayers");
    assert.equal(result.code,0,result.stderr);assert.equal(result.stdout,"name,playeruid,steamid");
    assert.ok(!mock.seen.join("|").includes("ShowPlayers:"));
  }finally{await mock.close();rmSync(dir,{recursive:true,force:true});}
});

test("open.mp-RCON sendet UDP-Pakete, sammelt Zeilen und meldet falsches Passwort",async()=>{
  const dir=tempDir();
  writeFileSync(join(dir,"config.json"),JSON.stringify({rcon:{enable:true,password:"omp-pass-123"}}));
  const server=createSocket("udp4");const seen:string[]=[];let playersOnline=true;
  server.on("message",(message,remote)=>{
    const passwordLength=message.readUInt16LE(11),password=message.subarray(13,13+passwordLength).toString();
    const commandLength=message.readUInt16LE(13+passwordLength),command=message.subarray(15+passwordLength,15+passwordLength+commandLength).toString();
    seen.push(`${password}:${command}`);
    const header=message.subarray(0,11);
    const send=(text:string)=>{const body=Buffer.from(text),length=Buffer.alloc(2);length.writeUInt16LE(body.length,0);server.send(Buffer.concat([header,length,body]),remote.port,remote.address);};
    if(password!=="omp-pass-123"){send("Invalid RCON password.");return;}
    if(command==="players"&&playersOnline){send("ID\tName\tPing\tIP");send("3\tAlice\t24\t10.0.0.2");send("7\tBob\t80\t10.0.0.3");}
    else if(command==="kick 3")send("Alice<# 3 - 10.0.0.2> has been kicked.");
    // open.mp sendet für Befehle ohne Ausgabe (say, players ohne Spieler) kein Paket.
  });
  await new Promise<void>(resolve=>server.bind(0,"127.0.0.1",resolve));
  const port=server.address().port;
  try{
    let result=await runScript(CONSOLE_HELPER_SCRIPT,"openmp",dir,port,"players");
    assert.equal(result.code,0,result.stderr);assert.equal(result.stdout,"ID\tName\tPing\tIP\n3\tAlice\t24\t10.0.0.2\n7\tBob\t80\t10.0.0.3");
    assert.equal(seen[0],"omp-pass-123:players");
    result=await runScript(CONSOLE_HELPER_SCRIPT,"openmp",dir,port,"kick 3");
    assert.equal(result.code,0,result.stderr);assert.match(result.stdout,/has been kicked/);
    result=await runScript(CONSOLE_HELPER_SCRIPT,"openmp",dir,port,"say test");
    assert.equal(result.code,0,result.stderr);assert.equal(result.stdout,"");
    playersOnline=false;
    result=await runScript(CONSOLE_HELPER_SCRIPT,"openmp",dir,port,"players");
    assert.equal(result.code,0,result.stderr);assert.equal(result.stdout,"");
    playersOnline=true;
    writeFileSync(join(dir,"config.json"),JSON.stringify({rcon:{enable:true,password:"wrong-pass"}}));
    result=await runScript(CONSOLE_HELPER_SCRIPT,"openmp",dir,port,"players");
    assert.notEqual(result.code,0);assert.match(result.stderr,/Passwort ungültig/);
  }finally{server.close();rmSync(dir,{recursive:true,force:true});}
});

test("Rust-WebRCON-Helfer nutzt WebSocket-Pfad und Identifier",async()=>{
  const dir=tempDir();secretFile(dir);
  let received="";
  const server=createHttpServer();
  server.on("upgrade",(req,socket:Socket)=>{
    socket.on("error",()=>{});
    received=req.url??"";
    const accept=createHash("sha1").update(`${req.headers["sec-websocket-key"]}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest("base64");
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
    let buffer=Buffer.alloc(0),responded=false;
    socket.on("data",chunk=>{
      buffer=Buffer.concat([buffer,chunk]);
      if(buffer.length<2||responded)return;
      const length=buffer[1]&127;if(buffer.length<2+4+length)return;
      let offset=2;let payloadLength=length;
      if(length===126){payloadLength=buffer.readUInt16BE(2);offset=4;}
      const mask=buffer.subarray(offset,offset+4),payload=buffer.subarray(offset+4,offset+4+payloadLength);
      const decoded=Buffer.from(payload.map((byte,i)=>byte^mask[i%4])).toString("utf8");
      const request=JSON.parse(decoded);assert.equal(request.Name,"WebRcon");assert.equal(request.Identifier,1001);
      assert.equal(request.Message,"playerlist");
      const body=Buffer.from(JSON.stringify({Identifier:1001,Message:'[{"SteamID":"76561198000000001","DisplayName":"Alice","Ping":28}]',Type:"Generic"}));
      responded=true;
      const header=body.length<126?Buffer.from([0x81,body.length]):Buffer.from([0x81,126,body.length>>8,body.length&255]);
      socket.write(Buffer.concat([header,body]));
    });
  });
  const port=await listen(server);
  try{
    const result=await runScript(CONSOLE_HELPER_SCRIPT,"rust",dir,port,"playerlist");
    assert.equal(result.code,0,result.stderr);assert.match(result.stdout,/76561198000000001/);
    assert.equal(received,"/0123456789abcdef0123456789abcdef");
  }finally{await close(server);rmSync(dir,{recursive:true,force:true});}
});

test("7-Days-to-Die-Telnet-Helfer authentifiziert, entfernt IAC und liefert Ausgabe",async()=>{
  const dir=tempDir();secretFile(dir);
  const server=createTcpServer(socket=>{
    socket.on("error",()=>{});
    let stage=0,buffer="";
    socket.write(Buffer.concat([Buffer.from([255,251,1]),Buffer.from("Please enter password:\r\n")]));
    socket.on("data",chunk=>{
      buffer+=chunk.toString();
      if(stage===0&&buffer.includes("\n")){
        const line=buffer.split(/\r?\n/)[0];buffer="";
        if(line==="0123456789abcdef0123456789abcdef"){stage=1;socket.write("\u001b[32mLogon successful.\u001b[0m\r\n> ");}else socket.destroy();
      }else if(stage===1&&buffer.includes("\n")){
        const line=buffer.split(/\r?\n/)[0];buffer="";
        if(line==="listplayers"){stage=2;socket.write("Players online:\r\n0. id=171, Alice\r\n> ");}
      }
    });
  });
  const port=await listen(server);
  try{
    const result=await runScript(CONSOLE_HELPER_SCRIPT,"seven-days-to-die",dir,port,"listplayers");
    assert.equal(result.code,0,result.stderr);
    assert.match(result.stdout,/Players online:/);assert.match(result.stdout,/Alice/);
    assert.ok(!result.stdout.includes("0123456789abcdef0123456789abcdef"));assert.ok(!result.stdout.includes("\u001b"));
  }finally{await close(server);rmSync(dir,{recursive:true,force:true});}
});

test("Einrichtungshelfer passt Palworld, V Rising, ARK, 7DTD und open.mp sicher an",async()=>{
  const dir=tempDir();
  try{
    mkdirSync(join(dir,"Pal/Saved/Config/LinuxServer"),{recursive:true});
    writeFileSync(join(dir,"Pal/Saved/Config/LinuxServer/PalWorldSettings.ini"),'[/Script/Pal.PalGameWorldSettings]\nOptionSettings=(ServerName="Test",AdminPassword="",RCONEnabled=False,RCONPort=25575,ServerPlayerMaxNum=32)\n');
    const ini=join(dir,"Pal/Saved/Config/LinuxServer/PalWorldSettings.ini");
    const disabled=readFileSync(ini,"utf8");
    await runScript(PROVISION_HELPER_SCRIPT,"palworld",dir,0);
    assert.equal(readFileSync(ini,"utf8"),disabled);
    writeFileSync(ini,disabled.replace("RCONEnabled=False","RCONEnabled=True"));
    let result=await runScript(PROVISION_HELPER_SCRIPT,"palworld",dir,0);
    assert.equal(result.code,0,result.stderr);
    let text=readFileSync(join(dir,"Pal/Saved/Config/LinuxServer/PalWorldSettings.ini"),"utf8");
    const pass=/AdminPassword="([a-f0-9]{32})"/.exec(text)?.[1];assert.ok(pass);assert.match(text,/RCONEnabled=True/);assert.match(text,/RCONPort=25575/);assert.match(text,/ServerPlayerMaxNum=32/);
    assert.ok(!result.stdout.includes(pass));
    await runScript(PROVISION_HELPER_SCRIPT,"palworld",dir,0);
    assert.equal(readFileSync(join(dir,"Pal/Saved/Config/LinuxServer/PalWorldSettings.ini"),"utf8"),text);

    mkdirSync(join(dir,"save-data/Settings"),{recursive:true});
    writeFileSync(join(dir,"save-data/Settings/ServerHostSettings.json"),JSON.stringify({Name:"Test",RCON:{Enabled:false,Port:25575,Password:"",BindAddress:""}}));
    result=await runScript(PROVISION_HELPER_SCRIPT,"v-rising",dir,0);assert.equal(result.code,0,result.stderr);
    const vr=JSON.parse(readFileSync(join(dir,"save-data/Settings/ServerHostSettings.json"),"utf8"));
    assert.equal(vr.RCON.Enabled,true);assert.match(vr.RCON.Password,/^[a-f0-9]{32}$/);assert.equal(vr.RCON.Port,25575);assert.equal(vr.Name,"Test");
    writeFileSync(join(dir,"save-data/Settings/ServerHostSettings.json"),JSON.stringify({RCON:{Enabled:false,Password:"real-password",Port:25575}}));
    await runScript(PROVISION_HELPER_SCRIPT,"v-rising",dir,0);
    assert.equal(JSON.parse(readFileSync(join(dir,"save-data/Settings/ServerHostSettings.json"),"utf8")).RCON.Enabled,false);

    mkdirSync(join(dir,"ShooterGame/Saved/Config/LinuxServer"),{recursive:true});
    writeFileSync(join(dir,"ShooterGame/Saved/Config/LinuxServer/GameUserSettings.ini"),"[ServerSettings]\nServerName=ARK Test\nServerAdminPassword=\nRCONEnabled=False\n[SessionSettings]\nPort=7777\n");
    result=await runScript(PROVISION_HELPER_SCRIPT,"ark-se",dir,0);assert.equal(result.code,0,result.stderr);
    text=readFileSync(join(dir,"ShooterGame/Saved/Config/LinuxServer/GameUserSettings.ini"),"utf8");
    assert.match(text,/ServerName=ARK Test/);assert.match(text,/ServerAdminPassword=[a-f0-9]{32}/);assert.match(text,/RCONEnabled=True/);assert.match(text,/RCONPort=27020/);assert.match(text,/\[SessionSettings\]\nPort=7777/);

    mkdirSync(join(dir,"panel"),{recursive:true});
    writeFileSync(join(dir,"panel/serverconfig.xml"),'<ServerSettings>\n  <property name="ServerName" value="Test"/>\n  <property name="TelnetEnabled" value="false"/>\n  <property name="TelnetPort" value="8081"/>\n  <property name="TelnetPassword" value=""/>\n</ServerSettings>\n');
    result=await runScript(PROVISION_HELPER_SCRIPT,"seven-days-to-die",dir,0);assert.equal(result.code,0,result.stderr);
    text=readFileSync(join(dir,"panel/serverconfig.xml"),"utf8");
    assert.match(text,/name="TelnetEnabled" value="true"/);assert.match(text,/name="TelnetPassword" value="[a-f0-9]{32}"/);assert.match(text,/name="ServerName" value="Test"/);
    if(process.platform!=="win32")assert.equal(statSync(join(dir,".panel-rcon")).mode&0o777,0o600);

    writeFileSync(join(dir,"config.json"),JSON.stringify({name:"OMP",rcon:{enable:false},pawn:{}}));
    result=await runScript(PROVISION_HELPER_SCRIPT,"openmp",dir,0);assert.equal(result.code,0,result.stderr);
    const omp=JSON.parse(readFileSync(join(dir,"config.json"),"utf8"));
    assert.equal(omp.name,"OMP");assert.equal(omp.rcon.enable,true);assert.match(omp.rcon.password,/^[a-f0-9]{32}$/);
    writeFileSync(join(dir,"config.json"),JSON.stringify({name:"OMP",rcon:{enable:false,password:"changeme1"},pawn:{}}));
    result=await runScript(PROVISION_HELPER_SCRIPT,"openmp",dir,0);assert.equal(result.code,0,result.stderr);
    const ompFixed=JSON.parse(readFileSync(join(dir,"config.json"),"utf8"));
    assert.equal(ompFixed.rcon.enable,true);assert.match(ompFixed.rcon.password,/^[a-f0-9]{32}$/);assert.notEqual(ompFixed.rcon.password,"changeme1");
  }finally{rmSync(dir,{recursive:true,force:true});}
});
