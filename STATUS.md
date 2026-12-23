# Netzwerkbeitritt (Aufgabe A), 23.12.2026

Minecraft (Paper/Modpacks), open.mp, Enshrouded und CS2 können bei Neuinstallation ausdrücklich lokal oder über Docker-Portbindung an `0.0.0.0` erreichbar gemacht werden. Standard bleibt nur `127.0.0.1`. Bestehende Minecraft-, open.mp-, Enshrouded- und CS2-Container lassen sich gestoppt mit neuer Bindung erstellen; Nutzervolumes bleiben erhalten. Portbelegung wird vor Docker-Installation/Rebuild über alle IPv4-Schnittstellen geprüft.

Panel zeigt private Host-IPv4-Adressen, Port und Firewall-/Router-Hinweis. Die Bindung an alle IPv4-Schnittstellen kann abhängig von Host-Firewall und Netzwerkkonfiguration auch außerhalb des LAN erreichbar sein; es wird keine Firewallregel oder Routerweiterleitung eingerichtet.

**Prüfungen:** `npm run check`, `npm run templates`, `npm test` (54 bestanden), `git diff --check`; isolierter API-Test für Adresshinweis, explizite LAN-Auswahl im CS2-Entwurf und Abbruch. Kein Spieledownload. Docker Desktop Linux-Engine war nicht erreichbar; Container-Neuerstellung und echte Spielports daher nicht live getestet. Der von mir gestartete Prüfserver wurde beendet.

**Offen:** Zweites Gerät muss den Beitritt zu einem bewusst auf Netzwerkzugriff gesetzten Server testen. Minecraft/Enshrouded/CS2/open.mp-Containerverhalten unter Docker und echter Clientbeitritt bleiben unbestätigt. Nutzerinstanz bleibt unverändert.

**Nächster Schritt:** Nutzer bittet um LAN-Beitrittstest; nach Rückmeldung Aufgabe B (Panel im Container), danach C (Veröffentlichung), einzeln und gemäß PLAN.md. Enshrouded/CS2 echter Spielbeitritt und Persistenztest bleiben separate offene Prüfungen. Vor Downloads weiterhin ausdrücklich nachfragen.
