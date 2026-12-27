export type CommandSpec={name:string;usage:string;description:string;danger?:boolean};
export type PlayerSupport={list:boolean;kick:boolean;ban:boolean;note?:string};
export type ConsoleSupport={supported:boolean;reason?:string;hint?:string;protocol?:string;commands:CommandSpec[];players?:PlayerSupport};
export type ConsoleCommand={name:string;usage:string;description:string;danger?:boolean};
export type ConsolePlayer={id:string;name:string;ip?:string;ping?:number|null;detail?:string;steamId?:string};

const c=(name:string,usage:string,description:string,danger=false):CommandSpec=>({name,usage,description,...(danger?{danger:true}:{})});
const full=(note?:string):PlayerSupport=>({list:true,kick:true,ban:true,...(note?{note}:{})});
const limited=(kick:boolean,ban:boolean,note?:string):PlayerSupport=>({list:true,kick,ban,...(note?{note}:{})});

const MC=[
  c("list","list","Spieler online anzeigen"),
  c("say","say <Nachricht>","Nachricht an alle Spieler senden"),
  c("tell","tell <Spieler> <Nachricht>","Private Nachricht an einen Spieler senden"),
  c("give","give <Spieler> <Item> [Anzahl]","Item in das Inventar geben"),
  c("tp","tp <Spieler> <X> <Y> <Z>","Spieler teleportieren"),
  c("gamemode","gamemode survival|creative|adventure|spectator <Spieler>","Spielmodus eines Spielers setzen"),
  c("time","time set day|noon|night|midnight","Tageszeit setzen"),
  c("weather","weather clear|rain|thunder","Wetter setzen"),
  c("difficulty","difficulty peaceful|easy|normal|hard","Schwierigkeit setzen"),
  c("op","op <Spieler>","Operator-Rechte vergeben"),
  c("deop","deop <Spieler>","Operator-Rechte entziehen"),
  c("whitelist","whitelist <add|remove|on|off> [Spieler]","Whitelist verwalten"),
  c("kick","kick <Spieler> [Grund]","Spieler vom Server kicken",true),
  c("ban","ban <Spieler> [Grund]","Spieler bannen",true),
  c("pardon","pardon <Spieler>","Bann eines Spielers aufheben"),
  c("banlist","banlist","Gebannte Spieler anzeigen"),
  c("save-all","save-all","Welt speichern"),
  c("seed","seed","Weltseed anzeigen"),
  c("stop","stop","Server speichern und stoppen",true)
];
const OMP=[
  c("players","players","Spieler mit ID, Ping und IP anzeigen"),
  c("cmdlist","cmdlist","Verfügbare Befehle anzeigen"),
  c("varlist","varlist","Servervariablen anzeigen"),
  c("say","say <Nachricht>","Nachricht an alle Spieler senden"),
  c("kick","kick <ID>","Spieler über seine ID kicken",true),
  c("ban","ban <ID>","Spieler bannen (IP-basiert)",true),
  c("banip","banip <IP>","IP-Adresse bannen",true),
  c("unbanip","unbanip <IP>","IP-Bann aufheben"),
  c("reloadbans","reloadbans","Bannliste neu laden"),
  c("hostname","hostname <Name>","Servername ändern"),
  c("gamemodetext","gamemodetext <Name>","Gamemode-Text ändern"),
  c("mapname","mapname <Name>","Kartennamen ändern"),
  c("changemode","changemode <Gamemode>","Gamemode wechseln"),
  c("gmx","gmx","Nächsten Gamemode laden",true),
  c("loadfs","loadfs <Name>","Filterscript laden"),
  c("unloadfs","unloadfs <Name>","Filterscript entladen"),
  c("reloadfs","reloadfs <Name>","Filterscript neu laden"),
  c("weather","weather <ID>","Wetter setzen"),
  c("worldtime","worldtime <Stunde>","Weltzeit setzen"),
  c("gravity","gravity <Wert>","Schwerkraft setzen"),
  c("password","password <Passwort|0>","Serverpasswort setzen oder entfernen"),
  c("echo","echo <Text>","Text in der Konsole ausgeben"),
  c("exit","exit","Server beenden",true)
];
const TERRARIA=[
  c("playing","playing","Spieler online anzeigen"),
  c("say","say <Nachricht>","Nachricht an alle Spieler senden"),
  c("kick","kick <Spieler>","Spieler kicken",true),
  c("ban","ban <Spieler>","Spieler bannen",true),
  c("save","save","Welt speichern"),
  c("time","time","Spielzeit anzeigen"),
  c("dawn","dawn","Auf Morgen setzen"),
  c("noon","noon","Auf Mittag setzen"),
  c("dusk","dusk","Auf Abend setzen"),
  c("midnight","midnight","Auf Mitternacht setzen"),
  c("maxplayers","maxplayers","Spielerlimit anzeigen"),
  c("motd","motd <Text>","Begrüßungstext setzen"),
  c("password","password <Passwort>","Serverpasswort setzen"),
  c("settle","settle","Wasser beruhigen"),
  c("exit","exit","Server speichern und stoppen",true),
  c("exit-nosave","exit-nosave","Server ohne Speichern stoppen",true)
];
const BEDROCK=[
  c("list","list","Spieler online anzeigen"),
  c("say","say <Nachricht>","Nachricht an alle Spieler senden"),
  c("tell","tell <Spieler> <Nachricht>","Private Nachricht senden"),
  c("kick","kick <Spieler> [Grund]","Spieler kicken",true),
  c("ban","ban <Spieler> [Grund]","Spieler bannen",true),
  c("pardon","pardon <Spieler>","Bann aufheben"),
  c("op","op <Spieler>","Operator-Rechte vergeben"),
  c("deop","deop <Spieler>","Operator-Rechte entziehen"),
  c("allowlist","allowlist <add|remove|list> [Spieler]","Allowlist verwalten"),
  c("save","save","Welt speichern"),
  c("give","give <Spieler> <Item> [Anzahl]","Item geben"),
  c("tp","tp <Spieler> <X> <Y> <Z>","Spieler teleportieren"),
  c("gamemode","gamemode <Modus> <Spieler>","Spielmodus setzen"),
  c("time","time set <Zeit>","Tageszeit setzen"),
  c("weather","weather <clear|rain|thunder>","Wetter setzen"),
  c("difficulty","difficulty <peaceful|easy|normal|hard>","Schwierigkeit setzen"),
  c("setmaxplayers","setmaxplayers <Anzahl>","Spielerlimit setzen"),
  c("stop","stop","Server stoppen",true)
];
const COD=[
  c("status","status","Spieler mit Slot, Ping und GUID anzeigen"),
  c("serverinfo","serverinfo","Servereinstellungen anzeigen"),
  c("systeminfo","systeminfo","Systemeinstellungen anzeigen"),
  c("say","say <Nachricht>","Nachricht an alle Spieler senden"),
  c("tell","tell <Slot> <Nachricht>","Private Nachricht senden"),
  c("clientkick","clientkick <Slot>","Spieler über Slot kicken",true),
  c("kick","kick <Name>","Spieler über Namen kicken",true),
  c("banClient","banClient <Slot>","Spieler über Slot bannen",true),
  c("banUser","banUser <Name>","Spieler über Namen bannen",true),
  c("unban","unban <Name>","Bann aufheben"),
  c("map","map <Karte>","Karte laden"),
  c("map_rotate","map_rotate","Nächste Karte laden"),
  c("map_restart","map_restart","Karte neu starten"),
  c("fast_restart","fast_restart","Runde schnell neu starten"),
  c("exec","exec <Datei>","Konfigurationsdatei ausführen"),
  c("writeconfig","writeconfig <Datei>","Konfiguration speichern"),
  c("quit","quit","Server beenden",true)
];
const SOURCE=[ // CS2 / CS:GO Legacy
  c("status","status","Spieler mit UserID und SteamID anzeigen"),
  c("say","say <Nachricht>","Nachricht an alle Spieler senden"),
  c("echo","echo <Text>","Text in der Konsole ausgeben"),
  c("kickid","kickid <UserID> [Grund]","Spieler über UserID kicken",true),
  c("kick","kick <Name> [Grund]","Spieler über Namen kicken",true),
  c("banid","banid 0 <SteamID> kick","Spieler dauerhaft bannen",true),
  c("banid","banid 60 <SteamID> kick","Spieler für 60 Minuten bannen",true),
  c("writeid","writeid","Bannliste speichern"),
  c("removeid","removeid <SteamID>","Bann eines Spielers aufheben"),
  c("listid","listid","Gebannte SteamIDs anzeigen"),
  c("changelevel","changelevel <Karte>","Karte wechseln"),
  c("mp_restartgame","mp_restartgame 1","Spielrunde neu starten"),
  c("exec","exec <Datei>","Konfigurationsdatei ausführen"),
  c("quit","quit","Server beenden",true)
];
const GMOD=[
  c("status","status","Spieler mit UserID und SteamID anzeigen"),
  c("users","users","Angemeldete Spieler anzeigen"),
  c("say","say <Nachricht>","Nachricht an alle Spieler senden"),
  c("kickid","kickid <UserID> [Grund]","Spieler über UserID kicken",true),
  c("kick","kick <Name> [Grund]","Spieler über Namen kicken",true),
  c("banid","banid 0 <SteamID> kick","Spieler dauerhaft bannen",true),
  c("banid","banid 60 <SteamID> kick","Spieler für 60 Minuten bannen",true),
  c("writeid","writeid","Bannliste speichern"),
  c("removeid","removeid <SteamID>","Bann eines Spielers aufheben"),
  c("listid","listid","Gebannte SteamIDs anzeigen"),
  c("changelevel","changelevel <Karte>","Karte wechseln"),
  c("exec","exec <Datei>","Konfigurationsdatei ausführen"),
  c("quit","quit","Server beenden",true)
];
const FACTORIO=[
  c("players","/players online","Online-Spieler anzeigen"),
  c("players-count","/players count","Anzahl Online-Spieler anzeigen"),
  c("say","/shout <Nachricht>","Nachricht an alle Spieler senden"),
  c("kick","/kick <Spieler> <Grund>","Spieler kicken",true),
  c("ban","/ban <Spieler> <Grund>","Spieler bannen",true),
  c("unban","/unban <Spieler>","Bann aufheben"),
  c("bans","/bans","Gebannte Spieler anzeigen"),
  c("admins","/admins","Admins anzeigen"),
  c("promote","/promote <Spieler>","Spieler zum Admin machen"),
  c("demote","/demote <Spieler>","Admin-Rechte entziehen"),
  c("mute","/mute <Spieler>","Spieler stummschalten"),
  c("unmute","/unmute <Spieler>","Stummschaltung aufheben"),
  c("whitelist","/whitelist <add|remove|get|clear> [Spieler]","Whitelist verwalten"),
  c("server-save","/server-save","Spielstand speichern"),
  c("version","/version","Serverversion anzeigen"),
  c("time","/time","Spielzeit anzeigen"),
  c("seed","/seed","Weltseed anzeigen"),
  c("silent-command","/silent-command <Lua>","Lua-Befehl ohne Chatmeldung ausführen",true)
];
const ARK=[
  c("ListPlayers","ListPlayers","Spieler mit SteamID anzeigen"),
  c("KickPlayer","KickPlayer <SteamID>","Spieler kicken",true),
  c("BanPlayer","BanPlayer <SteamID>","Spieler bannen",true),
  c("UnbanPlayer","UnbanPlayer <SteamID>","Bann aufheben"),
  c("ServerChat","ServerChat <Nachricht>","Nachricht an alle Spieler senden"),
  c("Broadcast","Broadcast <Nachricht>","Nachricht im Chat anzeigen"),
  c("SaveWorld","SaveWorld","Welt speichern"),
  c("GetGameLog","GetGameLog","Serverlog abrufen"),
  c("AllowPlayerToJoinNoCheck","AllowPlayerToJoinNoCheck <SteamID>","Spieler whitelisten"),
  c("DisallowPlayerToJoinNoCheck","DisallowPlayerToJoinNoCheck <SteamID>","Spieler von der Whitelist entfernen"),
  c("DestroyWildDinos","DestroyWildDinos","Alle wilden Dinosaurier entfernen",true),
  c("DoExit","DoExit","Server beenden",true)
];
const CONAN=[
  c("listplayers","listplayers","Spieler mit Index und IDs anzeigen"),
  c("broadcast","broadcast <Nachricht>","Nachricht an alle Spieler senden"),
  c("kickplayer","kickplayer userid <ID> <Nachricht>","Spieler kicken",true),
  c("banplayer","banplayer userid <ID> <Nachricht>","Spieler bannen",true),
  c("unbanplayer","unbanplayer <ID>","Bann aufheben"),
  c("listbans","listbans","Gebannte Spieler anzeigen"),
  c("whitelistplayer","whitelistplayer <ID>","Spieler whitelisten"),
  c("unwhitelistplayer","unwhitelistplayer <ID>","Spieler von der Whitelist entfernen"),
  c("getserversetting","getserversetting <Einstellung>","Servereinstellung lesen"),
  c("setserversetting","setserversetting <Einstellung> <Wert>","Servereinstellung ändern"),
  c("save","save","Welt speichern"),
  c("shutdown","shutdown","Server herunterfahren",true),
  c("restart","restart","Server neu starten",true),
  c("help","help [Befehl]","Hilfe anzeigen")
];
const PALWORLD=[
  c("ShowPlayers","ShowPlayers","Spieler mit SteamID anzeigen"),
  c("Info","Info","Serverinformationen anzeigen"),
  c("Broadcast","Broadcast <Nachricht>","Nachricht an alle Spieler senden"),
  c("Save","Save","Welt speichern"),
  c("KickPlayer","KickPlayer <SteamID>","Spieler kicken",true),
  c("BanPlayer","BanPlayer <SteamID>","Spieler bannen",true),
  c("UnBanPlayer","UnBanPlayer <SteamID>","Bann aufheben"),
  c("Shutdown","Shutdown <Sekunden> <Nachricht>","Server herunterfahren",true),
  c("DoExit","DoExit","Server sofort beenden",true)
];
const VRISING=[
  c("help","help [Befehl]","Befehle und Hilfe anzeigen"),
  c("announce","announce <Nachricht>","Nachricht an alle Spieler senden"),
  c("announcerestart","announcerestart <Minuten>","Neustart ankündigen"),
  c("shutdown","shutdown <Minuten> \"<Nachricht>\"","Server nach Countdown stoppen",true),
  c("cancelshutdown","cancelshutdown","Geplanten Neustart abbrechen"),
  c("name","name \"<Name>\"","Servernamen ändern"),
  c("description","description \"<Text>\"","Serverbeschreibung ändern"),
  c("password","password <Passwort|--clear>","Serverpasswort setzen oder entfernen"),
  c("version","version","Version anzeigen"),
  c("time","time","Serverzeit anzeigen")
];
const SEVEN_DAYS=[
  c("listplayers","listplayers","Spieler mit Plattform-ID anzeigen"),
  c("listplayerids","listplayerids","Spieler mit Entity-IDs anzeigen"),
  c("say","say \"<Nachricht>\"","Nachricht an alle Spieler senden"),
  c("kick","kick <Spieler> \"<Grund>\"","Spieler kicken",true),
  c("ban-add","ban add <Spieler> 100 years \"<Grund>\"","Spieler bannen",true),
  c("ban-remove","ban remove <Plattform-ID>","Bann aufheben"),
  c("ban-list","ban list","Gebannte Spieler anzeigen"),
  c("saveworld","saveworld","Welt speichern"),
  c("gettime","gettime","Spielzeit anzeigen"),
  c("settime","settime day|night","Tageszeit setzen"),
  c("admin-add","admin add <Spieler> 0","Spieler zum Admin machen"),
  c("admin-remove","admin remove <Spieler>","Admin-Rechte entziehen"),
  c("whitelist","whitelist <add|remove|list> [Spieler]","Whitelist verwalten"),
  c("shutdown","shutdown","Server speichern und stoppen",true)
];
const RUST=[
  c("status","status","Spieler mit SteamID64 anzeigen"),
  c("playerlist","playerlist","Spielerliste als JSON abrufen"),
  c("players","players","Spieler kompakt anzeigen"),
  c("serverinfo","serverinfo","Serverinformationen anzeigen"),
  c("say","say \"<Nachricht>\"","Nachricht an alle Spieler senden"),
  c("kick","kick \"<SteamID>\" \"<Grund>\"","Spieler kicken",true),
  c("ban","ban \"<SteamID>\" \"<Grund>\"","Spieler bannen",true),
  c("banid","banid <SteamID> \"<Name>\" \"<Grund>\"","Spieler über SteamID bannen",true),
  c("unban","unban <SteamID>","Bann aufheben"),
  c("bans","bans","Bannliste anzeigen"),
  c("kickall","kickall \"<Grund>\"","Alle Spieler kicken",true),
  c("server.save","server.save","Welt speichern"),
  c("server.writecfg","server.writecfg","Konfiguration speichern"),
  c("restart","restart <Sekunden> \"<Nachricht>\"","Neustart mit Countdown",true)
];
const SOULMASK=[
  c("List_OnlinePlayers","List_OnlinePlayers","Online-Spieler mit SteamID anzeigen"),
  c("List_AllPlayers","List_AllPlayers","Alle bekannten Spieler anzeigen"),
  c("SayToSystemChannel","SayToSystemChannel <Nachricht>","Nachricht an alle Spieler senden"),
  c("SaveWorld","SaveWorld","Welt speichern"),
  c("BackupDatabase","BackupDatabase <Name>","Welt-Backup erstellen"),
  c("ServerFPS","ServerFPS","Server-FPS anzeigen"),
  c("QueryInvitationCode","QueryInvitationCode","Einladungscode anzeigen"),
  c("help","help","Befehle anzeigen"),
  c("shutdown","shutdown <Sekunden>","Server herunterfahren",true)
];

const UNSUPPORTED:Record<string,{reason:string;protocol?:string}>={
  fivem:{reason:"FiveM besitzt ohne txAdmin oder Zusatzressourcen keine eingebaute Remote-Konsole. Das Panel startet keine fremden Admin-Ressourcen."},
  enshrouded:{reason:"Enshrouded bietet für Dedicated Server keinen dokumentierten RCON- oder Konsolenzugang."},
  "venice-unleashed":{reason:"Für Venice Unleashed ist kein stabiler Remote-Konsolenzugang eingerichtet."},
  windrose:{reason:"Windrose hat in der stabilen Version keine eingebaute Admin- oder RCON-Konsole."},
  valheim:{reason:"Valheim besitzt keinen eingebauten RCON-Zugang; Mods werden nicht automatisch installiert."},
  satisfactory:{reason:"Satisfactory besitzt keinen eingebauten RCON- oder Konsolenzugang."},
  "project-zomboid":{reason:"Project Zomboid besitzt ohne zusätzliche Mods keinen RCON-Zugang."},
  unturned:{reason:"Unturned besitzt keinen eingebauten RCON-Zugang; die lokale Standardkonsole wird nicht angebunden."},
  "core-keeper":{reason:"Core Keeper bietet keinen RCON- oder Konsolenzugang."},
  "arma-reforger":{reason:"Arma Reforger besitzt keinen RCON-Konsolenzugang; Einstellungen werden über die Konfiguration verwaltet."},
  "sons-of-the-forest":{reason:"Sons of the Forest bietet keinen eingebauten RCON-Zugang."},
  "dont-starve-together":{reason:"Don't Starve Together bietet ohne Mods keine Remote-Konsole."},
  hytale:{reason:"Für Hytale ist kein stabiler Remote-Konsolenzugang dokumentiert."},
  dayz:{reason:"DayZ nutzt BattlEye-RCON; dieser eigene UDP-Dienst ist noch nicht angebunden."},
  "arma-3":{reason:"Arma 3 nutzt BattlEye-RCON; dieser eigene Dienst ist noch nicht angebunden."},
  "space-engineers":{reason:"Space Engineers bietet ohne Torch oder Zusatzmods keinen RCON-Zugang."},
  "cod-bo3":{reason:"Der experimentelle Black-Ops-III-Server unter Wine antwortet nicht zuverlässig auf RCON; die Konsole bleibt deaktiviert."}
};

/** Spiele mit eigener, im Panel getesteter Konsole und/oder Spielerverwaltung. */
export function consoleSupport(kind:string):ConsoleSupport{
  if(isCodConsoleKind(kind))return {supported:true,protocol:"Serverkonsole",hint:"Call-of-Duty-Befehle werden an die laufende Serverkonsole gesendet. Slot-Nummern stehen in status.",commands:COD,
    players:full("Kick und Bann nutzen die Slot-Nummer aus status. Nach Kartenwechsel oder Neubeitritt neu laden.")};
  switch(kind){
    case "minecraft":return {supported:true,protocol:"Serverkonsole",hint:"Minecraft-Befehle ohne führenden Slash, z. B. list oder say Hallo.",commands:MC,
      players:full("Kick und Bann wirken auf den Minecraft-Namen.")};
    case "openmp":return {supported:true,protocol:"open.mp-RCON",hint:"Befehle werden über die lokale open.mp-RCON-Schnittstelle gesendet. Der Server muss laufen.",commands:OMP,
      players:full("open.mp bannt die aktuelle IP-Adresse. Entbannen mit unbanip <IP> in der Konsole.")};
    case "terraria":return {supported:true,protocol:"Serverkonsole",hint:"Befehle werden direkt an die laufende Serverkonsole gesendet. Der Server muss laufen.",commands:TERRARIA,
      players:full("Terraria bannt Name und IP. Entbannen über banlist.txt im Dateimanager bei gestopptem Server.")};
    case "bedrock":return {supported:true,protocol:"Serverkonsole",hint:"Bedrock-Befehle ohne führenden Slash, z. B. list oder say Hallo.",commands:BEDROCK,
      players:full("Kick und Bann wirken auf den Bedrock-Spielernamen. pardon hebt einen Bann auf.")};
    case "factorio":return {supported:true,protocol:"Source-RCON",hint:"Factorio-Befehle beginnen mit /, z. B. /players online. Der Server muss laufen.",commands:FACTORIO,
      players:full("Kick und Bann wirken auf den Factorio-Spielernamen.")};
    case "cs2":return {supported:true,protocol:"Source-RCON",hint:"CS2-Befehle ohne führenden Slash. Banns mit writeid speichern.",commands:SOURCE,
      players:full("Kick nutzt die UserID, Bann die SteamID aus status. writeid speichert Banns dauerhaft.")};
    case "csgo-legacy":return {supported:true,protocol:"Source-RCON",hint:"CS:GO-Befehle ohne führenden Slash. Banns mit writeid speichern.",commands:SOURCE,
      players:full("Kick nutzt die UserID, Bann die SteamID aus status. writeid speichert Banns dauerhaft.")};
    case "garrys-mod":return {supported:true,protocol:"Source-RCON",hint:"Garry's-Mod-Befehle ohne führenden Slash. Banns mit writeid speichern.",commands:GMOD,
      players:full("Kick nutzt die UserID, Bann die SteamID aus status. writeid speichert Banns dauerhaft.")};
    case "ark-se":case "ark-survival-ascended":return {supported:true,protocol:"Source-RCON",hint:"ARK-Befehle ohne führenden Slash, z. B. ListPlayers oder ServerChat Hallo.",commands:ARK,
      players:full("Kick und Bann nutzen die SteamID aus ListPlayers.")};
    case "conan-exiles":return {supported:true,protocol:"Source-RCON",hint:"Conan-Befehle ohne führenden Slash. listplayers zeigt Namen und IDs.",commands:CONAN,
      players:full("Kick und Bann nutzen die Funcom User-ID aus listplayers.")};
    case "palworld":return {supported:true,protocol:"Source-RCON",hint:"Palworld-Befehle ohne führenden Slash, z. B. ShowPlayers oder Broadcast Hallo.",commands:PALWORLD,
      players:full("Kick und Bann nutzen die SteamID aus ShowPlayers.")};
    case "v-rising":return {supported:true,protocol:"Source-RCON",hint:"V-Rising-RCON unterstützt Ankündigungen, Shutdown und Einstellungen. Spielerliste, Kick und Bann sind über RCON nicht verfügbar.",commands:VRISING};
    case "seven-days-to-die":return {supported:true,protocol:"Telnet-Konsole",hint:"7-Days-to-Die-Befehle werden über die lokale Telnet-Konsole gesendet. Der Server muss laufen.",commands:SEVEN_DAYS,
      players:full("Kick und Bann nutzen die Plattform-ID aus listplayers; Banns laufen nach der angegebenen Dauer automatisch aus.")};
    case "rust":return {supported:true,protocol:"Web-RCON",hint:"Rust-Befehle ohne führenden Slash. Der Server muss laufen.",commands:RUST,
      players:full("Kick und Bann nutzen die SteamID64 aus playerlist.")};
    case "soulmask":return {supported:true,protocol:"Source-RCON",hint:"Soulmask-Befehle ohne führenden Slash. RCON unterstützt die Wartungskonsole, nicht alle GM-Befehle.",commands:SOULMASK,
      players:limited(true,true,"Kick und Bann werden über die RCON-Spielerverwaltung gesendet; je nach Serverversion kann der Befehl abweichen.")};
    default:{const info=UNSUPPORTED[kind];return {supported:false,reason:info?.reason??"Für dieses Spiel ist keine sichere Konsoleneingabe über das Panel verfügbar.",commands:[]};}
  }
}
export function isCodConsoleKind(kind:string){return ["cod","cod-uo","cod2","cod4x","cod-waw"].includes(kind);}
export const consoleCatalog=consoleSupport;
