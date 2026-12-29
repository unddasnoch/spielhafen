import type {Blueprint} from "./blueprint.ts";

type Kit={
  title:string;launcher:string;url:string;access:string;steps:string;app?:number;login?:boolean;
  cpu:number;ram:number;disk:number;udp:number[];tcp?:number[];
  options:Record<string,string>;start:string;
};
export const kits:Record<string,Kit>={
  tf2:{
    title:"Team Fortress 2",launcher:"SteamCMD · Linux · Source",app:232250,cpu:2,ram:4,disk:40,udp:[27015],
    url:"https://wiki.teamfortress.com/wiki/Linux_dedicated_server",
    access:"Steam-Token für App 440 erstellen. Pro Server einen eigenen Token verwenden.",
    steps:"Im Panel den Token im Tresor speichern. Beim externen Windows-Start sv_setsteamaccount lokal in tf/cfg/autoexec.cfg setzen. RCON bleibt intern.",
    options:{Karte:"ctf_2fort",Spieler:"24",sv_pure:"1",mp_timelimit:"30",mp_maxrounds:"10",mp_winlimit:"0",
      mp_autoteambalance:"1",mp_teams_unbalance_limit:"1",mp_friendlyfire:"0",mp_forcecamera:"1",mp_allowspectators:"1",
      mp_disable_respawn_times:"0",mp_waitingforplayers_time:"30",sv_alltalk:"0",sv_voiceenable:"1",sv_pausable:"0",
      sv_lan:"0",sv_region:"3",sv_stats:"1",sv_allowdownload:"1",sv_allowupload:"1",sv_minrate:"0",sv_maxrate:"0",
      sv_minupdaterate:"20",sv_maxupdaterate:"66",fps_max:"300",sv_log_onefile:"0",sv_logfile:"1",sv_logbans:"1",sv_logecho:"1",
      tf_bot_quota:"0",tf_bot_difficulty:"1"},
    start:`$argsTF = @()
foreach ($key in @('mp_timelimit','mp_maxrounds','mp_winlimit','mp_autoteambalance','mp_teams_unbalance_limit','mp_friendlyfire','mp_forcecamera','mp_allowspectators','mp_disable_respawn_times','mp_waitingforplayers_time','sv_alltalk','sv_voiceenable','sv_pausable','sv_lan','sv_region','sv_stats','sv_allowdownload','sv_allowupload','sv_minrate','sv_maxrate','sv_minupdaterate','sv_maxupdaterate','fps_max','sv_log_onefile','sv_logfile','sv_logbans','sv_logecho','tf_bot_quota','tf_bot_difficulty')) {
  $argsTF += @("+$key", (Get-Variable -Name $key -ValueOnly))
}
& .\\srcds.exe -console -game tf -port "$($udp[0])" +sv_pure $sv_pure +maxplayers $Spieler +map $Karte @argsTF`
  },
  "garrys-mod":{
    title:"Garry's Mod",launcher:"SteamCMD · Source (SRCDS)",app:4020,cpu:2,ram:4,disk:20,udp:[27015],tcp:[27015],
    url:"https://wiki.facepunch.com/gmod/Downloading_a_Dedicated_Server",
    access:"Für die öffentliche Liste pro Server einen Steam-Token (GSLT, App 4000) erstellen. Nur lokal in server.cfg eintragen.",
    steps:"SteamCMD bereitstellen. Vor dem öffentlichen Start in garrysmod/cfg/server.cfg sv_setsteamaccount setzen. Workshop-Sammlungen und zusätzliche Spielinhalte bei Bedarf einrichten. TCP für RCON nur vertrauenswürdigen Geräten erlauben.",
    options:{Karte:"gm_construct",Spielmodus:"sandbox",Spieler:"16",Workshop:""},
    start:`if (!(Test-Path 'garrysmod/cfg/server.cfg') -or !(Select-String -Quiet -Path 'garrysmod/cfg/server.cfg' -Pattern '^\\s*sv_setsteamaccount\\s+')) {
  throw 'Steam-Token fuer App 4000 in garrysmod/cfg/server.cfg als sv_setsteamaccount eintragen und erneut starten.'
}
$extra = @()
if ($Workshop) { $extra = @('+host_workshop_collection', $Workshop) }
& .\\srcds.exe -console -game garrysmod -port "$($udp[0])" +map $Karte +gamemode $Spielmodus +maxplayers $Spieler @extra`
  },
  "dont-starve-together":{
    title:"Don't Starve Together",launcher:"SteamCMD · Klei",app:343050,cpu:4,ram:6,disk:12,udp:[10999,10998,27016,8766,27017,8767],
    url:"https://support.klei.com/hc/en-us/articles/360029556192-Dedicated-Server-Command-Line-Options-Guide",
    access:"Klei-Cluster-Token im lokalen Clusterordner als cluster_token.txt ablegen.",
    steps:"In Klei einen Cluster mit Oberfläche und optionalen Höhlen erstellen. Den entpackten Clusterordner neben das Skript legen (cluster.ini, Master/server.ini, bei Höhlen Caves/server.ini). Beide Welten benötigen eigene Spiel-, Steam- und Auth-Ports. Für LAN-Suche Spielports 10998–11018 nutzen.",
    options:{Cluster:"Cluster_1",Spieler:"6",Hoehlen:"ja"},
    start:`$clusterPath = Join-Path $PSScriptRoot $Cluster
foreach ($file in @('cluster_token.txt','cluster.ini','Master/server.ini')) {
  if (!(Test-Path (Join-Path $clusterPath $file))) { throw "Fehlt im Cluster: $file" }
}
$bin = Join-Path $PWD 'bin64'
$exe = Join-Path $bin 'dontstarve_dedicated_server_nullrenderer_x64.exe'
$common = @('-persistent_storage_root', ('"' + $PSScriptRoot + '"'), '-conf_dir', '.', '-cluster', $Cluster, '-players', $Spieler)
if ($Hoehlen -eq 'ja') {
  if (!(Test-Path (Join-Path $clusterPath 'Caves/server.ini'))) { throw 'Caves/server.ini fehlt.' }
  Start-Process $exe -WorkingDirectory $bin -ArgumentList ($common + @('-shard','Caves','-port',$udp[1],'-steam_master_server_port',$udp[4],'-steam_authentication_port',$udp[5]))
}
Start-Process $exe -WorkingDirectory $bin -ArgumentList ($common + @('-shard','Master','-port',$udp[0],'-steam_master_server_port',$udp[2],'-steam_authentication_port',$udp[3]))`
  },
  hytale:{
    title:"Hytale",launcher:"Hytale Downloader · Java 25",cpu:4,ram:8,disk:20,udp:[5520],
    url:"https://support.hytale.com/hc/en-us/articles/45326769420827-Hytale-Server-Manual",
    access:"Geräteanmeldung in der Serverkonsole mit /auth login device. Keine Anmeldedaten teilen.",
    steps:"Java 25 installieren. Mit dem offiziellen Downloader die passende Version beziehen. Den Ordner Server und Assets.zip neben das Skript legen. In der Konsole /auth login device ausführen, anschließend bei Bedarf /auth persistence Encrypted. config.json bei gestopptem Server bearbeiten. QUIC nutzt UDP.",
    options:{HeapMiB:"6144",BackupMinuten:"30"},
    start:`if (!(Test-Path 'Server/HytaleServer.jar') -or !(Test-Path 'Assets.zip')) { throw 'Server/HytaleServer.jar und Assets.zip fehlen.' }
Set-Location Server
& java "-Xmx\${HeapMiB}M" -jar HytaleServer.jar --assets ../Assets.zip --bind "0.0.0.0:$($udp[0])" --backup --backup-dir backups --backup-frequency $BackupMinuten`
  },
  "ark-survival-ascended":{
    title:"ARK: Survival Ascended",launcher:"SteamCMD · ArkAscendedServer",app:2430930,cpu:4,ram:16,disk:60,udp:[7777,7778,27015],
    url:"https://ark.wiki.gg/wiki/Dedicated_Server_Setup",
    access:"Anonymer SteamCMD-Download. Adminpasswort nur lokal in GameUserSettings.ini setzen.",
    steps:"Windows x64 und Visual C++ Redistributable bereitstellen. Pro Karte einen eigenen Ordner verwenden. Nach erstem Start in ShooterGame/Saved/Config/WindowsServer Game.ini und GameUserSettings.ini anpassen. Mods und große Karten benötigen mehr RAM. RCON bleibt aus.",
    options:{Karte:"TheIsland_WP",Sitzung:"Spielhafen",Spieler:"16",Mods:""},
    start:`Set-Location 'ShooterGame/Binaries/Win64'
$extra = @()
if ($Mods) { $extra = @("-mods=$Mods") }
& .\\ArkAscendedServer.exe "\${Karte}?listen?SessionName=$Sitzung" "-Port=$($udp[0])" "-QueryPort=$($udp[2])" "-WinLiveMaxPlayers=$Spieler" -server -log @extra`
  },
  "space-engineers":{
    title:"Space Engineers",launcher:"SteamCMD · Dedicated Server Manager",app:298740,cpu:4,ram:12,disk:35,udp:[27016],
    url:"https://www.spaceengineersgame.com/dedicated-servers/",
    access:"Kein Steam-Passwort zum Download. Remote-API nur bei Bedarf im Manager einrichten.",
    steps:"Auf Windows .NET Framework und Visual C++ installieren. Im geöffneten Manager „Local / Console“ wählen. Neue Welt oder Spielstand laden, Steam oder EOS wählen, Port und Spielerlimit übernehmen. SpaceEngineers-Dedicated.cfg und Sandbox_config.sbc sichern. Erst dann „Save & Start“ wählen.",
    options:{Welt:"Spielhafen",Spieler:"8",Plattform:"Steam"},
    start:`Write-Host "Im Manager eintragen: Welt $Welt, $Spieler Spieler, $Plattform, UDP $($udp[0])"
Start-Process '.\\DedicatedServer64\\SpaceEngineersDedicated.exe' -Wait`
  },
  dayz:{
    title:"DayZ",launcher:"SteamCMD · DayZ Server",app:223350,login:true,cpu:4,ram:10,disk:35,udp:[2302,2303,2304,2305,27016],
    url:"https://community.bistudio.com/wiki/DayZ:Server_Configuration",
    access:"Steam-Konto mit Zugriff auf die Serverdateien. Anmeldung und Steam Guard direkt in SteamCMD.",
    steps:"SteamCMD interaktiv anmelden. Mission unter mpmissions prüfen. Das Skript erzeugt spielhafenDZ.cfg aus serverDZ.cfg. Für Mods die Ordner und .bikey-Dateien installieren. BattlEye aktiv lassen. Vor Änderungen Mission und storage_1 sichern.",
    options:{Mission:"dayzOffline.chernarusplus",Spieler:"20",Mods:""},
    start:`$cfg = Get-Content 'serverDZ.cfg' -Raw
$cfg = $cfg -replace '(?m)^\\s*maxPlayers\\s*=.*', "maxPlayers = $Spieler;" -replace '(?m)^\\s*template\\s*=.*', ('    template = "' + $Mission + '";')
$cfg = $cfg -replace '(?m)^\\s*steamQueryPort\\s*=.*',''
if (!(Test-Path 'spielhafenDZ.cfg')) {
  Set-Content 'spielhafenDZ.cfg' ($cfg + [Environment]::NewLine + "steamQueryPort = $($udp[4]);") -Encoding UTF8
} else { Write-Host 'Vorhandene spielhafenDZ.cfg bleibt erhalten. Mission, Spielerlimit und steamQueryPort dort pruefen.' }
$extra = @()
if ($Mods) { $extra = @("-mod=$Mods") }
& .\\DayZServer_x64.exe -config=spielhafenDZ.cfg "-port=$($udp[0])" -profiles=profiles -adminlog -dologs @extra`
  },
  "arma-3":{
    title:"Arma 3",launcher:"SteamCMD · Arma 3 Server",app:233780,login:true,cpu:4,ram:8,disk:50,udp:[2302,2303,2304,2305,2306],
    url:"https://community.bistudio.com/wiki/Arma_3_Dedicated_Server",
    access:"Steam-Anmeldung direkt über SteamCMD, bei Bedarf Steam Guard. Keine Passwörter in den Bauplan schreiben.",
    steps:"SteamCMD anmelden. Missionen in mpmissions, Signaturschlüssel in keys legen. Für mehrere Instanzen getrennte Profilordner verwenden. Die beim ersten Start erzeugte server.cfg enthält Spielerlimit und Signaturprüfung. Missionen und Adminrechte dort ergänzen, Netzwerk in basic.cfg einstellen.",
    options:{Servername:"Spielhafen",Spieler:"24",Mods:"",ServerMods:""},
    start:`if (!(Test-Path server.cfg)) {
  @(('hostname = "' + $Servername + '";'), "maxPlayers = $Spieler;", 'verifySignatures = 2;', 'BattlEye = 1;') | Set-Content server.cfg -Encoding UTF8
}
$extra = @()
if ($Mods) { $extra += "-mod=$Mods" }
if ($ServerMods) { $extra += "-serverMod=$ServerMods" }
if (Test-Path basic.cfg) { $extra += '-cfg=basic.cfg' }
& .\\arma3server_x64.exe "-port=$($udp[0])" -config=server.cfg -profiles=profiles -name=Spielhafen @extra`
  }
};

export function makeKit(id:string,options:Record<string,string>,delta=0):Blueprint{
  const k=kits[id];
  if(!Object.hasOwn(kits,id))throw Error("Unbekanntes Spiel.");
  const vars=Object.keys(k.options).map(key=>{
    const v=options[key]??k.options[key];
    if(id==="tf2"&&!(key==="Karte"?/^[\w-]+$/.test(v)&&!v.startsWith("-"):/^\d{1,7}$/.test(v)))throw Error(`${key}: Ungültiger Wert.`);
    if(!/^[a-zA-Z0-9_@.,; -]{0,100}$/.test(v)||(!v&&k.options[key])||v.includes(".."))throw Error(`Bitte ${key} prüfen. Nur einfache Namen ohne Pfadangaben verwenden.`);
    if(["Spieler","HeapMiB","BackupMinuten","Workshop"].includes(key)&&v&&!/^[1-9]\d{0,9}$/.test(v))throw Error(`${key}: Bitte eine positive ganze Zahl angeben.`);
    if(key==="Hoehlen"&&!["ja","nein"].includes(v))throw Error("Höhlen: ja oder nein wählen.");
    if(key==="Spieler"&&Number(v)>(id==="dont-starve-together"?64:256))throw Error("Spielerlimit zu hoch. Bitte die Serveranleitung prüfen.");
    if(key==="Cluster"&&!/^[\w-]+$/.test(v))throw Error("Clusterordner ohne Leerzeichen angeben.");
    if(key==="Plattform"&&!["Steam","EOS"].includes(v))throw Error("Plattform: Steam oder EOS wählen.");
    return `$${key} = '${v}'`;
  });
  const udp=k.udp.map(p=>p+delta);
  const ports:Blueprint["ports"]=udp.flatMap((port,i)=>id==="dont-starve-together"&&options.Hoehlen==="nein"&&[1,4,5].includes(i)?[]:[{port,protocol:"udp"}]);
  for(const port of k.tcp??[])ports.push({port:port+delta,protocol:"tcp"});
  const preflight=["udp","tcp"].map(protocol=>{
    const numbers=ports.filter(p=>p.protocol===protocol).map(p=>p.port);
    if(!numbers.length)return "";
    const cmd=protocol==="tcp"?"Get-NetTCPConnection -State Listen":"Get-NetUDPEndpoint";
    return `foreach ($p in @(${numbers.join(", ")})) {
  if (${cmd} -LocalPort $p -ErrorAction SilentlyContinue) { throw "Port $p/${protocol.toUpperCase()} ist belegt. Im Bauplan einen anderen Grundport waehlen." }
}`;
  }).join("\n");
  const setup=k.app?`$steam = if (Test-Path '.\\steamcmd.exe') { Join-Path $PSScriptRoot 'steamcmd.exe' } else { (Get-Command steamcmd.exe).Source }
$dir = Join-Path $PSScriptRoot 'server'
if (!(Test-Path $dir) -or ((Read-Host 'Serverdateien aktualisieren? Vorher Backup erstellen. [ja/nein]') -eq 'ja')) {
$login = ${k.login?"Read-Host 'Steam-Kontoname (Passwort nur in SteamCMD)'":"'anonymous'"}
& $steam +force_install_dir $dir +login $login +app_update ${k.app} validate +quit
if ($LASTEXITCODE -ne 0) { throw 'SteamCMD: Download fehlgeschlagen. Anmeldung und Speicherplatz prüfen.' }
}
Set-Location $dir`:"";
  return {version:1,title:k.title,launcher:k.launcher,cpu:k.cpu,ram:k.ram,disk:k.disk,ports,
    editor:{type:"kit",id,base:udp[0],options:{...k.options,...options}},
    steps:`${k.steps}\n${k.access}\n${k.url}`,format:"ps1",script:`$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
${vars.join("\n")}
$udp = @(${udp.join(", ")})
${preflight}
${setup}
${k.start}`};
}
