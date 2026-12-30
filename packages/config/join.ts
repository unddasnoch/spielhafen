const guides:Record<string,[string,string]>={
  minecraft:["Mehrspieler → Direktverbindung. Verwende dieselbe Java-Spielversion und passende Mods.","Multiplayer → Direct Connection. Match the Java game version and mods."],
  bedrock:["Spielen → Server → Server hinzufügen. Host und Port getrennt eingeben. Aktuelle Versionen benötigen TCP und UDP. Bei aktiver Zulassungsliste Spieler zuerst mit „allowlist add Name“ in der Konsole freischalten.","Play → Servers → Add Server. Enter host and port separately. Current versions need TCP and UDP. If the allowlist is enabled, run “allowlist add Name” in the console first."],
  terraria:["Mehrspieler → Über IP beitreten. Gleiche Edition und Mods verwenden, dann Host und Port getrennt eingeben.","Multiplayer → Join via IP. Match the edition and mods, then enter host and port separately."],
  fivem:["F8 öffnen und connect HOST:PORT eingeben.","Press F8 and enter connect HOST:PORT."],
  openmp:["Im open.mp-Launcher die Adresse als Favorit hinzufügen.","Add the address to Favorites in the open.mp launcher."],
  "venice-unleashed":["Mit dem VU-Client anmelden und im Serverbrowser den Spielserver suchen.","Sign in with the VU client and find the game server in the browser."],
  enshrouded:["Im Steam-Spielserverbrowser die Abfrageadresse als Favorit speichern. Dann im Spiel unter Beitreten suchen.","Favorite the query address in Steam Game Servers, then look under Join in the game."],
  factorio:["Mehrspieler → Mit Adresse verbinden. Mods und Spielversion müssen übereinstimmen.","Multiplayer → Connect to address. Match the mods and game version."],
  valheim:["Spiel beitreten → Server hinzufügen. Bei Crossplay den Beitrittscode verwenden; lokale IPs funktionieren dann nicht.","Join Game → Add Server. Use the join code for crossplay; local IPs will not work in that mode."],
  palworld:["Mehrspieler → Dedizierte Server. Adresse unten eingeben, bei Bedarf die Passwortabfrage aktivieren.","Multiplayer → Dedicated Servers. Enter the address below and enable the password prompt if needed."],
  satisfactory:["Servermanager → Server hinzufügen. Host und Port getrennt eintragen.","Server Manager → Add Server. Enter host and port separately."],
  "project-zomboid":["Beitreten → Favoriten. IP, Port und ein eigenes Spielerkonto eintragen.","Join → Favorites. Enter IP, port and your player account."],
  "seven-days-to-die":["Spiel beitreten → Mit IP verbinden. Spielversion und EAC-Einstellung prüfen.","Join a Game → Connect to IP. Match the version and EAC setting."],
  rust:["F1 öffnen und client.connect HOST:PORT eingeben.","Press F1 and enter client.connect HOST:PORT."],
  "core-keeper":["Im Startprotokoll die Spiel-ID nachsehen und unter Spiel beitreten eingeben. Die Adresse allein genügt nicht.","Find the game ID in the startup log and enter it under Join Game. The address alone is insufficient."],
  "dont-starve-together":["Unter Spiele durchsuchen nach dem Clusternamen suchen. Bei lokalen Servern den LAN-Filter verwenden.","Browse Games by cluster name. Use the LAN filter for local servers."],
  "v-rising":["Spielen → Online-Spiel → Server anzeigen → Direktverbindung.","Play → Online Play → Show Servers → Direct Connect."],
  "sons-of-the-forest":["Mehrspieler → Beitreten → Dediziert. Nach dem Spielservernamen suchen.","Multiplayer → Join → Dedicated. Search by game server name."],
  "ark-se":["ARK beitreten → Inoffizielle Server. Karte, Mods und Passwortfilter prüfen.","Join ARK → Unofficial servers. Check the map, mods and password filter."],
  "ark-survival-ascended":["Spiel beitreten → Inoffiziell. Von Spielern gehostete Server einblenden und nach Namen suchen.","Join Game → Unofficial. Enable player-hosted servers and search by name."],
  "arma-3":["Im Arma-Launcher unter Server die Direktverbindung wählen und benötigte Mods laden.","In the Arma launcher select Servers → Direct Connect and load the required mods."],
  "arma-reforger":["Mehrspieler → Community. Nach Servernamen suchen und benötigte Add-ons laden.","Multiplayer → Community. Search by server name and load required add-ons."],
  dayz:["Im DayZ-Launcher die Direktverbindung wählen und die Servermods laden.","Use Direct Connect in the DayZ launcher and load the server mods."],
  "space-engineers":["Spiel beitreten → Direktverbindung. Die gleiche Spielversion verwenden.","Join Game → Direct Connect. Match the game version."],
  "conan-exiles":["Online spielen → Direktverbindung. Modliste und Reihenfolge prüfen.","Play Online → Direct Connect. Check mod list and load order."],
  unturned:["Spielen → Verbinden. IP und Port getrennt eingeben.","Play → Connect. Enter IP and port separately."],
  soulmask:["Online-Spiel → Privatserver. Nach Namen suchen oder direkt verbinden.","Online Game → Private Servers. Search by name or connect directly."],
  hytale:["Serverliste öffnen und den Server mit seiner Adresse hinzufügen. Anmeldung prüfen.","Open the server list and add the server by address. Check your login."],
  windrose:["Im Mehrspielermenü den Server suchen. Für eine direkte Verbindung muss diese am Server aktiviert sein.","Find the server in multiplayer. Direct connections must be enabled on the server."],
  "cod-bo3":["Den dedizierten Server im Serverbrowser suchen und die passenden Workshop-Inhalte laden.","Find the dedicated server in the browser and load matching Workshop content."],
};
for(const id of ["cs2","csgo-legacy","tf2","garrys-mod"])guides[id]=["Entwicklerkonsole öffnen und connect HOST:PORT eingeben.","Open the developer console and enter connect HOST:PORT."];
for(const id of ["cod","cod-uo","cod2","cod4x","cod-waw"])guides[id]=["Im passenden Mehrspieler-Client die Konsole öffnen und /connect HOST:PORT eingeben.","Open the matching multiplayer client console and enter /connect HOST:PORT."];
export function joinGuide(kind:string,english:boolean,address?:string){
  if(!Object.hasOwn(guides,kind))return "";
  return guides[kind][english?1:0].replace("HOST:PORT",address??"HOST:PORT");
}
