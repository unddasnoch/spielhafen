<p align="center">
  <a href="https://unddasnoch.github.io/spielhafen-site/"><img src="docs/mark.svg" width="92" alt="Spielhafen"></a>
</p>

<h1 align="center">Spielhafen</h1>

<p align="center">
  <strong>Dein selbst gehostetes Gameserver-Panel.</strong><br>
  Behalte Serverstatus, Auslastung und Spieladressen im Blick – auf deiner eigenen Hardware, ohne Cloud-Konto.
</p>

<p align="center">
  <a href="https://github.com/unddasnoch/spielhafen/releases/latest"><img alt="Aktuelle Version" src="https://img.shields.io/github/v/release/unddasnoch/spielhafen?label=Release&amp;labelColor=132536&amp;color=78e6c6"></a>
  <a href="https://github.com/unddasnoch/spielhafen/pkgs/container/spielhafen"><img alt="Docker: Linux amd64" src="https://img.shields.io/badge/Docker-linux%2Famd64-65baff?logo=docker&amp;logoColor=white&amp;labelColor=132536"></a>
  <a href="LICENSE"><img alt="Lizenz: AGPL-3.0-only" src="https://img.shields.io/badge/Lizenz-AGPL--3.0--only-c4b5fd?labelColor=132536"></a>
</p>

<p align="center">
  <a href="https://unddasnoch.github.io/spielhafen-site/install.html"><strong>Installation starten →</strong></a> ·
  <a href="#update">Aktualisieren</a> ·
  <a href="https://unddasnoch.github.io/spielhafen-site/games.html">Spielekatalog</a> ·
  <a href="https://unddasnoch.github.io/spielhafen-site/faq.html">FAQ</a> ·
  <a href="https://unddasnoch.github.io/spielhafen-site/">Website</a>
</p>

![Meine Server: Spielbilder, Online- und Offline-Status, Spielerzahlen, Auslastung und kopierbare Spieladressen mit Beispieldaten](docs/serverliste.jpg)

> [!IMPORTANT]
> **Stand v2.2.2:** Als Eigentümer kannst du unterstützte lokale Spielserver direkt im Katalog installieren. Entwürfe sind separat als Beta verfügbar. Die Vorschau zeigt Beispieldaten. Der komplette Ablauf wurde mit open.mp geprüft. Weitere Spiele sind noch nicht vollständig abgenommen.

## Installation

Wähle das System, auf dem Spielhafen laufen soll. Die Anleitung führt dich bis zur ersten Anmeldung.

| System | Einstieg |
| :--- | :--- |
| **Unraid** | [Docker → Add Container · XML-Vorlage übernehmen](https://unddasnoch.github.io/spielhafen-site/install.html#install-unraid) |
| **CasaOS** | [Im Heimnetz starten · Terminal oder App Store](https://unddasnoch.github.io/spielhafen-site/install.html#install-casaos) |
| **Debian / Ubuntu** | [Im Terminal starten · lokal oder im Heimnetz](https://unddasnoch.github.io/spielhafen-site/install.html#install-linux) |
| **Windows** | [Docker Desktop mit Linux-Containern einrichten](https://unddasnoch.github.io/spielhafen-site/install.html#install-windows) |
| **VPS** | [Panel privat über einen SSH-Tunnel öffnen](https://unddasnoch.github.io/spielhafen-site/install.html#install-vps) |
| **Docker Compose** | [Konfiguration für den eigenen Host erstellen](https://unddasnoch.github.io/spielhafen-site/install.html#install-compose) |

**Für das leere Panel einplanen:** 1 vCPU, 256 MiB RAM und 1 GB freier Speicher. Das Docker-Image läuft auf `linux/amd64`. Betriebssystem, Docker und [die einzelnen Spiele](https://unddasnoch.github.io/spielhafen-site/games.html) brauchen zusätzliche Ressourcen.

### Schnellstart für Debian, Ubuntu, CasaOS und VPS

Für eine **Neuinstallation auf einem x86-64-Rechner** mit `curl` und Administratorrechten. Das [Installationsskript](https://unddasnoch.github.io/spielhafen-site/install.sh) zeigt die aktuelle stabile Version, bereitet fehlende Pakete über APT vor und prüft das geladene Image.

```sh
curl -fsSL https://unddasnoch.github.io/spielhafen-site/install.sh | sh
```

| Auswahl im Terminal | Zugriff |
|---|---|
| **1 · Heimnetz** | CasaOS oder NAS: private LAN-IP automatisch ermitteln, bei mehreren Adressen per Nummer auswählen |
| **2 · Nur dieser Rechner** | Lokal unter `https://127.0.0.1:3443` |
| **3 · VPS** | Privater SSH-Tunnel, den passenden Befehl zeigt der Installer an |

1. Öffne die ausgegebene HTTPS-Adresse und vergleiche den Zertifikatsfingerabdruck mit der Terminalausgabe.
2. Gib den privaten Einrichtungscode ein. Er gilt **zehn Minuten**.
3. Lege dein Eigentümerkonto an und folge der Systemprüfung.

> [!WARNING]
> Spielhafen hat über den Docker-Socket weitreichende Rechte auf dem Host. Halte den Panelport **3443** privat. Für Mitspieler sind nur die benötigten Spielports vorgesehen.

<details>
<summary><strong>CasaOS: App-Kachel, Legacy und LAN-Adresse</strong></summary>

Das Skript erkennt `casaos-cli` bei allen drei Optionen und meldet Spielhafen über die App-Verwaltung an. Für direkten Zugriff von anderen Geräten wähle **1 · Heimnetz**. Bei Option 2 und 3 verweist die Kachel auf `127.0.0.1`. Öffne sie auf dem Server selbst oder mit aktivem SSH-Tunnel. Daten und Schlüssel liegen in externen Docker-Volumes. Falls die Anmeldung fehlschlägt, prüfe zuerst das Dashboard. Für eine neue Installation ohne CLI gibt es die [Importvorlage](https://unddasnoch.github.io/spielhafen-site/install.html#install-casaos).

**Bereits unter Legacy?** Die Installation bleibt erhalten. Unter **Apps → + → Externen Link hinzufügen** kannst du `Spielhafen` mit der bisherigen Paneladresse ohne Einrichtungscode und dem [Logo](https://unddasnoch.github.io/spielhafen-site/mark.svg) anlegen. Diese Verknüpfung öffnet das Panel. Die Containerverwaltung bleibt unter Legacy.

Verwende die LAN-IP, über die du CasaOS erreichst. Reserviere sie nach Möglichkeit per DHCP im Router. Der LAN-Installer überspringt typische Tunnel- und Docker-Schnittstellen. Für eine **neue** Installation kannst du die Host-IP auch direkt angeben. Ersetze die Beispieladresse:

```sh
curl -fsSL https://unddasnoch.github.io/spielhafen-site/install.sh | sh -s -- lan auto 192.168.1.50
```

In CasaOS unter **Docker → Portbindung** und bei den Umgebungsvariablen müssen Host-IP und externer Port zusammenpassen. Beispiel für eine private LAN-Adresse:

| Einstellung | Spielhafen 2.2.2 | Bestehendes 1.x mit `1.25.0` |
|---|---|---|
| Docker-Portbindung | `192.168.1.50:3443:3000/tcp` | `192.168.1.50:3443:3000/tcp` |
| `PANEL_PUBLIC_HOST` | `192.168.1.50:3443` | `192.168.1.50:3443` |
| `PANEL_ORIGIN` | `https://192.168.1.50:3443` | 1.x verwendet `PANEL_PUBLIC_HOST` für den HTTP-Link |
| `GAME_LAN_IP` | `192.168.1.50` | `192.168.1.50` |
| Browser | `https://192.168.1.50:3443` | `http://192.168.1.50:3443` |

**Verbindung abgelehnt?** Prüfe zuerst die Bindung an die Host-IP. **403 bei 1.x?** Prüfe `PANEL_PUBLIC_HOST` einschließlich des externen Ports. Nutze keine Container-IP. 1.x verwendet für die Portverwaltung außerdem `PANEL_PUBLIC_PORT=3443` und `PANEL_PUBLIC_BIND=192.168.1.50`. HTTP ist unverschlüsselt. Halte den Zugriff auf ein vertrauenswürdiges Netz beschränkt.

Bei einer bestehenden Installation keine Neuinstallation starten. Erhalte Image, Daten und Schlüssel. Ändert sich die Host-IP, prüfe bei 2.x auch das bestehende TLS-Zertifikat. Lösche keine Schlüssel.

</details>

### Vorhandene Installation prüfen

Wenn der Schnellinstaller nach dem Entfernen eines Containers abbricht, zeigt diese Prüfung mögliche Ursachen an. Sie installiert und löscht nichts:

```sh
curl -fsSL https://unddasnoch.github.io/spielhafen-site/install.sh | sh -s -- --check
```

Auch Volumes ohne zugeordneten Container können Daten und Schlüssel enthalten. Bewahre beide auf, bis du ihre Herkunft geklärt hast.

### Linux-Terminal ab 2.1.3

Neue Installationen über den Schnellstart richten `/usr/local/bin/spielhafen` ein (Python 3, Administratorrechte). Der Befehl prüft die gespeicherte Container-ID und die Volume-Zuordnung. Frühere Installationen, Unraid und manuell importierte Apps bleiben bei ihren bisherigen Verwaltungswegen.

| Befehl | Wirkung |
|---|---|
| `spielhafen status` | Version, Adresse und Containerzustand |
| `spielhafen start` / `stop` / `restart` | Panel starten, stoppen oder neu starten |
| `spielhafen update` | Aktuelle stabile Version prüfen und nach Bestätigung installieren. Vorher Daten und Schlüssel getrennt sichern. |
| `spielhafen uninstall` | Auswahl und Vorschau. 0 bricht ab, 1 behält Daten und Schlüssel, 2 löscht beide einschließlich Zugangsdaten, 3 löscht zusätzlich verifizierte lokale Spielserver samt Welten. |
| `spielhafen restore` | Nach Option 1 dieselbe Version mit denselben Volumes und derselben Adresse wieder einrichten |

Vor Option 3 Spielserver und Panel stoppen. Interne Sicherungen auf gelöschten Volumes gehen verloren. Externe Archive, Images außerhalb der CasaOS-App, Docker und entfernte Hosts bleiben erhalten. Die Größenangaben schätzen die Belegung der Volumes. Bei unklarer Zuordnung keine Löschung erzwingen.

## Im Panel

| Bereich | Was du dort findest |
| :--- | :--- |
| **Meine Server** | Online-Status, Spieler, CPU, RAM, Speicher und kopierbare Adressen je Port und Protokoll |
| **Serverdetails** | Über das Zahnrad zu Betrieb, Konfiguration und Wartung. Sichtbare Bereiche hängen von Spiel, Berechtigungen und verfügbaren Daten ab. |
| **Netzwerk** | Heimnetz und gespeicherte playit.gg-Adressen. Eigentümer können vorhandene Tunnel zuordnen. Die Tunnel selbst verwaltest du bei playit.gg. |
| **Benutzer und Sitzungen** | Einladungen, Rollen, Zugriffsrechte und Widerruf von Sitzungen |

**Online** bedeutet, dass der Container läuft. Eine bestätigte Spielantwort erscheint separat. Fehlen aktuelle Messwerte, zeigt das Panel **Unbekannt** an.

<details>
<summary><strong>Serverdetails ansehen</strong> · Beispiel mit Minecraft Java</summary>

![Serverdetails mit dem Seitenmenü für Betrieb, Konfiguration und Wartung](docs/serverdetails.jpg)

</details>

<details>
<summary><strong>Alle 40 Katalogeinträge anzeigen</strong></summary>

Paper ist eine Variante von Minecraft Java. Dune: Awakening und Space Engineers sind reine Informationseinträge.

<!-- g23-games -->
7 Days to Die · ARK: Survival Ascended · ARK: Survival Evolved · Arma 3 · Arma Reforger · Battlefield 3 – Venice Unleashed · Call of Duty · Call of Duty 2 · Call of Duty 4: Modern Warfare · Call of Duty: Black Ops III · Call of Duty: United Offensive · Call of Duty: World at War · Conan Exiles · Core Keeper · Counter-Strike 2 · Counter-Strike: Global Offensive (Legacy) · DayZ · Don't Starve Together · Dune: Awakening · Enshrouded · Factorio · FiveM FXServer · GTA San Andreas · open.mp · Garry's Mod · Hytale · Minecraft Bedrock · Minecraft Java · Palworld · Project Zomboid · Rust · Satisfactory · Sons of the Forest · Soulmask · Space Engineers · Team Fortress 2 · Terraria · Unturned · V Rising · Valheim · Windrose
<!-- /g23-games -->

[Spiele mit Bildern und Ressourcenbedarf vergleichen →](https://unddasnoch.github.io/spielhafen-site/games.html)

</details>

## Update

**Von 2.0, 2.1 oder 2.2.1 auf 2.2.2**

Bei einer Terminalinstallation mit registrierter CLI nach getrennter Sicherung von Daten und Schlüsseln `spielhafen update` verwenden. Die Webfreigabe `spielhafen web-updates` setzt die neue CLI und systemd voraus. Ein Image-Update ersetzt die vorhandene Host-CLI nicht. Für manuelle Installationen:

1. Stoppe das Panel. Sichere Daten und Schlüssel getrennt und notiere die bisherigen Volume-Zuordnungen.
2. Ändere in deiner bestehenden Konfiguration nur das Image:

   ```text
   ghcr.io/unddasnoch/spielhafen:2.2.2
   ```

3. Erstelle den Panel-Container neu. Behalte Speicherorte, Rechte, IP-Adresse und Port bei.
4. Prüfe Zertifikat und Anmeldung. Erscheint unerwartet die Ersteinrichtung, **stoppe das Panel** und prüfe beide Volume-Zuordnungen.

> [!CAUTION]
> **Du nutzt noch 1.x?** Stelle vor dem nächsten Image-Update auf `ghcr.io/unddasnoch/spielhafen:1.25.0` um. `latest` und `2` zeigen auf die aktuelle stabile 2.x-Version. Binde keine 1.x-Daten oder Schlüssel in 2.x ein. Für einen separaten Test brauchst du neue Speicherorte und einen freien Port.
>
> [Anleitung für 1.x](https://github.com/unddasnoch/spielhafen/blob/v1.25.0/README.md) · [Release 1.25.0](https://github.com/unddasnoch/spielhafen/releases/tag/v1.25.0)

## Hilfe und Projekt

<details>
<summary><strong>Das Panel startet nicht oder der Einrichtungscode fehlt</strong></summary>

| Problem | Nächster Schritt |
| :--- | :--- |
| Einrichtungscode fehlt | Öffne die Einrichtung und lies `setup-code.txt` im privaten Datenordner. Auf Unraid liegt die Datei unter `/mnt/user/appdata/spielhafen-v2/data/`. |
| Zertifikat stimmt nicht überein | Brich die Anmeldung ab. Prüfe Hostadresse und Schlüsselvolume. |
| `restore_matching_key_and_data_volumes` | Verbinde die ursprünglichen, zusammengehörigen Daten- und Schlüsselvolumes erneut. |
| `volume_not_writable_uid_1000` | Prüfe Besitzer und Schreibrechte der beiden Ordner für UID 1000. |
| Port 3443 ist belegt | Wähle vor der Neuinstallation in der Compose-Anleitung einen freien Port und passe die Paneladresse entsprechend an. |

</details>

<details>
<summary><strong>Welche Plattformen wurden getestet?</strong></summary>

Der Wechsel von 2.1.0 auf 2.1.1 wurde mit isolierten Daten unter Docker Desktop geprüft. Die nativen Tests auf NAS, Linux und VPS stehen noch aus.

| Plattform | Bisherige Prüfung |
| :--- | :--- |
| Windows | Windows 11 26200 · Docker Desktop 4.103.0.249122 · Engine 29.10.2 · Compose 5.8.1 |
| Unraid | XML und Formular unter Docker Desktop |
| CasaOS | Compose unter Docker Desktop |
| Debian | Debian 12.15 · Docker CLI simuliert |
| Ubuntu | Native Installation offen |
| VPS | Installation und externer Zugriff offen |

</details>

[Änderungsprotokoll](CHANGELOG.md) · [Releases](https://github.com/unddasnoch/spielhafen/releases) · [Fehler melden](https://github.com/unddasnoch/spielhafen/issues/new) · [Entwicklungsstand](STATUS.md)

Bei Fehlermeldungen helfen Version, Betriebssystem und Schritte zum Nachstellen. Entferne vorher Zugangsdaten, Einrichtungscodes und private Adressen.

### Lizenz

Spielhafen steht unter der [GNU AGPL-3.0-only](LICENSE). Wer eine geänderte Fassung über ein Netzwerk betreibt, muss den Nutzern nach Abschnitt 13 den zugehörigen Quellcode kostenlos anbieten. Für Bibliotheken, Spielcover, Logos und Spielserver-Software Dritter gelten die jeweiligen eigenen Lizenzbedingungen.
