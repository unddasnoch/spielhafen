# Spielhafen Styleguide

Verbindliche Gestaltungsregeln für Oberfläche und Formulare. Ziel: alle Seiten wirken ruhig, geradlinig, lesbar und auf derselben vertikalen Linie. Neue Komponenten übernehmen diese Regeln, statt eigene Abstände oder Ausrichtungen zu erfinden.

## Grundprinzipien

- **Eine zentrale Inhaltsspalte:** `main` nutzt maximal `1180px` bzw. `94%` Breite und ist horizontal zentriert.
- **Ein klares Raster:** Abstände verwenden das 4-/8-Raster (`4, 8, 12, 16, 24, 32, 40px`). Keine zufälligen Einzelwerte.
- **Alles auf einer Linie:** Überschriften, Karten, Formulare und Aktionszeilen starten links auf derselben Kante. In Desktop-Setupformularen steht der Button rechts neben den Eingabefeldern und schließt bündig mit deren Unterkante ab; auf schmalen Bildschirmen rutscht er mittig darunter. Buttons stehen niemals versetzt auf halber Höhe unterschiedlich hoher Eingabefelder.
- **Ruhige Hierarchie:** Pro Abschnitt höchstens eine primäre Aktion. Sekundäre Aktionen sind `.quiet`, zerstörende Aktionen `.danger`.
- **Setup bleibt Setup:** Auf Katalog-/Einrichtungsseiten erscheinen niemals Listen bereits installierter Server. Nach erfolgreicher Installation wird immer automatisch zu „Meine Server“ navigiert; sämtliche laufende Verwaltung findet dort statt.
- **Assistenten sind Seiten:** Mehrstufige Einrichtungsassistenten (auch Minecraft) laufen als vollwertige, scrollbare Seiten innerhalb der normalen Navigation – keine Mini-Dialoge. Optionale Erweiterungen wie Modpack-ZIPs tragen die klare Bezeichnung „Optional: …“ und sind nach Möglichkeit auch nachträglich in der Serververwaltung verfügbar.
- **Keine leere Konfiguration:** Jede integrierte Spielvorlage deklariert mindestens eine Konfigurationsdatei. Alle offiziell dokumentierten und sicher abbildbaren Einstellungen werden aufgenommen, nicht nur ein Beispielsatz. Falls die Datei erst beim ersten Start entsteht, erklärt der Editor diesen Zustand klar.
- **Laufender Server:** Vorhandene Konfigurationen bleiben sichtbar, werden aber ausgegraut und schreibgeschützt dargestellt. Der Speichern-Button ist deaktiviert und ein Statushinweis erklärt, dass zuerst gestoppt werden muss.
- **Konsistente Zustände:** Fokus, Disabled, Running, Stopped und Fehler werden über unterschiedliche Farben, Formen bzw. Symbole klar getrennt.

## Farben

| Verwendung | Wert |
|---|---|
| Seitenhintergrund | `#0c141c` mit dunklem Tiefenverlauf |
| Karten / Dialoge | `#15232f` mit Rahmen `#304451` |
| Eingabefelder | `#0e1922` mit Rahmen `#466171` |
| Primärfarbe / Akzent | `#70edcd` |
| Sekundärtext | `#b6c8d4` |
| Primärtext | `#f0f6fa` |
| Gefahr / Fehler | `#ff6078`, dunkler Hintergrund `#42111b` |
| Warnung | `#ffdb91` |

## Typografie

- **Alle Schriftgrößen und Gewichte laufen über Tokens in `:root`** (`--text-*`, `--weight-*`). Keine rohen Pixelwerte in Komponenten, keinen Font-Shorthand mit festen Größen.
- **Skala:** `--text-xs` 12px (nur kurze Overlines/Badges/Meta), `--text-sm` 13px (dichte Metadaten/Hilfstexte), `--text-caption` 14px (Chips, Labels, kleine Buttons), `--text-body` 15px (Beschreibungen und Hinweise), `--text-lead` 16px (Fließtext, Eingaben, Buttons), `--text-h4` 18px, `--text-h3` 20px (Karten/Abschnitte), `--text-dialog` 24px (Dialogtitel), `--text-h2` clamp(26–32px) (Seitenabschnitte), `--text-h1` clamp(32–46px), dazu `--text-display`, `--text-hero` und `--text-watermark` für Kennzahlen/Deko.
- **Gewichte:** nur `--weight-regular` 400, `--weight-medium` 500, `--weight-semibold` 600, `--weight-bold` 700, `--weight-heavy` 800. Keine Zwischenwerte wie 650/750/900. `strong` erbt die Größe und setzt nur Gewicht 700.
- **Beschreibungen** (Kartenbeschreibungen, Hinweise, Hilfssätze, Erklärungen) sind panelweit einheitlich `15px` mit Zeilenhöhe `1.55` und `--color-text-muted`; niemals 10–12px für längere Beschreibungen.
- **Labels/Formulare:** Buttons und Eingaben 16px, Gewicht 600; Formularlabels 16px, Gewicht 500.
- Textblöcke bleiben auf lesbarer Breite (`max-width: 60ch`).
- Codes, Adressen und Logs nutzen `--font-mono` (Monospace); Datei-/Editorzeilen nutzen `--text-sm`/`--text-caption` mit Monospace.
- Überschriften: `h1` Hero, `h2` Seitenabschnitte, `h3` Karten/Abschnitte (20px), `h4` Unterpunkte (18px). Kartenüberschriften nicht größer als `--text-h3`.

## Buttons

- Immer zentrierter Inhalt, Mindesthöhe `44px`, Innenabstand `12px 18px`, Radius `10px`.
- Buttons stehen in eigenen Aktionscontainern (`.form-actions`): in Setup-Formularen rechts neben dem Eingaberaster, in Dialogen und auf schmalen Bildschirmen mittig darunter.
- Primäre Aktion zuerst, optional sekundäre Aktion daneben, destruktive Aktion räumlich getrennt.
- Auf mobilen Viewports werden Aktionszeilen untereinander angeordnet und Buttons nutzen volle Breite.

### Startoptionen als Auswahlkarten

Wenn ein Spiel mehrere Startarten erlaubt, werden sie als gleichwertige `.choice-card`-Karten in `.choice-cards` dargestellt: Icon, kurzer Titel, Erklärung. Die aktive Karte ist über Rahmen und Hintergrund markiert. Abhängige Uploadfelder erscheinen darunter in einer `.upload-box`.

## Formulare und Einrichtungsassistenten

Standardstruktur für neue Spieleseiten und Dialoge:

```tsx
<fieldset className="setup-form" disabled={locked}>
  <div className="setup-fields">
    <label>Port<input type="number" /></label>
    <div className="field-group"><NetworkChoice ... /></div>
  </div>
  <div className="form-actions">
    <button>Lizenz prüfen</button>
  </div>
</fieldset>
```

- `.setup-form`: blockartiger Fieldset-Container, `26px` Abstand nach oben.
- `.setup-fields`: zweispaltiges Grid auf Desktop, einspaltig bis `780px`.
- `.field-group`: umschließt zusammengehörige Auswahlfelder inklusive dynamischer Hinweise.
- `.form-actions`: Aktionszeile; in `.setup-form` rechts neben `.setup-fields` und bündig mit der Unterkante, ansonsten mittig bzw. auf Mobil unter dem Inhalt.
- Labels innerhalb von `.setup-fields` haben keinen zusätzlichen oberen Außenabstand.
- CPU-/RAM-Limits werden über `ResourceFields` als Karten mit Regler, „Eigen“ und „Unbegrenzt“ gewählt; Einheit (Threads bei SMT, sonst Kerne) und Reglerbereich kommen aus der Host-Erkennung. Bei allen Java-Spielen (Minecraft, Hytale, Project Zomboid) steuert stattdessen `HeapField` den Java-Heap und zeigt das automatische Container-Limit transparent mit an; Bedrock nutzt `ResourceFields` ohne Java-Heap (Container-RAM = Server-RAM).
- Formularhinweise stehen als eigener Absatz zwischen Eingaben und Aktion.
- Dialoge behalten ihre eigene Breite (`max. 490px` bzw. breite Review-Dialoge), Buttons nutzen dort eine gleichmäßige Zeile.

## Wiederverwendbare Server-Bausteine

Alle Serververwaltungs-Tabs verwenden dieselben Komponenten aus `apps/panel/web/ui.tsx`:

- `TabHeader`: Titel, Erklärung und optionale Hauptaktion rechts.
- `InfoTile`: Kennzahl/Status in gleichmäßigen Kacheln (`.info-grid`).
- `SettingCard`: abgegrenzte Einstellungsgruppe mit Titel, Beschreibung und Body.
- `ActionBar`: einheitliche Aktionszeile; primär, sekundär, destruktiv.
- `EmptyState`: klarer Leerzustand statt einzelner Textzeile.

Neue Tabs oder Spiele binden diese Bausteine ein, statt eigenes Markup mit abweichenden Abständen zu erzeugen.

## Karten und Listen

- Karten nutzen Grid mit automatischer Spaltenanzahl, Radius `18-20px`, dunklen Verlauf und dezenten Rahmen.
- Der Startseiten-Hero nutzt ein zufälliges Spielcover aus `start-games.ts` (bei jedem Seitenaufruf neu, ohne direkte Wiederholung) mit dunklem Verlauf und Textschatten für gute Lesbarkeit; das Layout bleibt unverändert.
- Alle Serverdetail-Seiten (auch Minecraft/NeoForge) nutzen dieselbe Kopfzeile mit Status-Badge und Play-/Stopp-/Neustart-Icons oben rechts (Stopp als rotes Quadrat, kein Pause-Symbol) sowie die Ressourcenkarten in den Einstellungen; bei laufendem Server bleiben die Regler sichtbar, aber gesperrt.
- Bei allen Java-Spielen (Minecraft, Hytale, Project Zomboid) ist die RAM-Karte der Java-Heap (Spielspeicher, `HeapField`); direkt in der Karte wird transparent das automatische Docker-Container-Limit (Heap + 1024 MiB JVM-Puffer) live angezeigt. Eine separate Container-RAM-Einstellung gibt es in der Oberfläche nicht.
- Gleiche Karten in einer Reihe haben gleiche Höhe; Footer/Aktionen werden mit `margin-top:auto` nach unten ausgerichtet.
- Klickbare Karten besitzen einen eigenen oberen Klickbereich (`.game-card-main`) für Bild, Titel und Beschreibung; der Footer bleibt davon getrennt, damit Aktionsbuttons nie mit der Karten-Navigation kollidieren.
- Serverübersicht: Keine dauerhafte farbige Statuskante oben an der Karte; Status zeigt das Badge. Beim Hover erhält die Karte eine vollständige Umrandung rundherum. Name links, Adresse rechts, Aktionen in einer Fußzeile. Maximal zwei Serverkarten pro Zeile; weitere Karten brechen darunter um, auf schmalen Bildschirmen eine Spalte.
- Einrichtungsseiten listen niemals installierte Server; nach erfolgreicher Installation wird automatisch zu „Meine Server“ weitergeleitet. Mehrstufige Assistenten (auch Terraria und Battlefield 3/VU) sind vollständige, scrollbare Seiten.
- Host-Ordner für Battlefield 3 werden ausschließlich über einen klickbaren Ordnerbrowser gewählt (kein freies Pfadfeld); der aktuelle Ordner zeigt klar an, ob `bf3.exe` gefunden wurde.
- Keine manuellen Pixel-Positionierungen. Ausrichtung über Flexbox/Grid.

## Dateibrowser und Editor

- Die Dateiliste nutzt die volle verfügbare Breite mit Pfad und Navigation.
- Beim Öffnen einer Datei wird der Browser vollständig durch den Editor ersetzt. Kopfzeile: „Zurück zu den Dateien“ links, Dateiname mittig, Speichern rechts.
- Textdateien zeigen einen Änderungsstatus (`Gespeichert` / `Ungespeicherte Änderungen`); Zurückgehen fragt bei ungespeicherten Änderungen nach.
- Nicht bearbeitbare Dateien werden nur lesend angezeigt und klar gekennzeichnet.
- Bei laufendem Server wird der Dateizugriff mit Hinweis auf den roten Stopp-Button oben gesperrt.
- Versteckte Dateien, Symlinks, Binärdateien und wahrscheinliche Zugangsdaten werden weder angezeigt noch bearbeitet.

## Hinweise und Fehler

- Fehler verwenden `role="alert"` und werden global als rote Box mit Warnsymbol dargestellt. Meldungen enthalten wenn möglich Ursache, Serverdetail, Anfragepfad und HTTP-Status.
- Kopierbestätigungen erscheinen als Toast unten rechts; das Kopier-Icon wechselt für etwa zwei Sekunden zum Haken.
- Positive/neutrale Hinweise verwenden `role="status"`.
- Hinweise stehen direkt beim betroffenen Formular oder Abschnitt, nicht als unbeschrifteter Fließtext.
- Keine Geheimnisse in Hinweisen, Logs oder Fehlermeldungen ausgeben.

## Dialoge und Aktivitätsanzeige

- Dialoge sind horizontal zentriert und auf mobilen Geräten auf `94–100%` Breite begrenzt.
- Lange Inhalte schützen gegen Überlauf (`overflow-wrap:anywhere`).
- Die Aktivitätsanzeige bleibt sichtbar am unteren Rand; in Dialogen dockt sie sticky unten an.
- Schließen/Ablehnen verwerfen oder pausieren klar beschriftet; keine stillen Löschungen.
- Destruktive Server-Löschungen verwenden das zentrierte `.confirm-dialog`-Modal: Warnsymbol, Servername, irreversible Warnung, Löschcode als Slug des Servernamens (z. B. `mein-fivem-server`, ohne Port) nur im Modal sichtbar, Codeeingabe zur Bestätigung und deaktivierter Löschen-Button bis zur exakten Übereinstimmung. Keine `window.confirm`-/`window.prompt`-Dialoge.
- Alle übrigen Bestätigungen (Kicken, Bannen mit Grund, Updates, Sicherungen, Verwerfen usw.) laufen über `confirmDialog` aus `.confirm.tsx` mit dem einmalig in `main.tsx` eingebundenen `ConfirmHost`: zentriert, Panel-Design, Abbrechen mit Anfangsfokus, Escape/Hintergrund bricht ab. `window.confirm`, `window.prompt` und `window.alert` sind im Panel unzulässig.

## Responsive Leitlinien

- Breakpoint `780px`: zweispaltige Formular- und Einstellungsraster wechseln auf eine Spalte, Aktionsbuttons volle Breite.
- Breakpoint `850px`: Top-Navigation darf umbrechen und eine eigene Zeile nutzen.
- Keine horizontalen Scrollbar in normalen Seiteninhalten. Lange Logs/Dateien scrollen nur innerhalb ihres eigenen Bereichs.

## Barrierefreiheit

- Sichtbarer Tastaturfokus (`outline: 2px solid #98ffe5`).
- Jede Eingabe besitzt ein sichtbares Label; Seiteneffekte haben klare Button-Texte.
- Zustände nur selten allein über Farbe transportieren; zusätzlich Text oder Symbol verwenden.
- Kontraste dunkler Text auf Mint sowie heller Text auf dunklen Flächen beibehalten.

## Checkliste für neue Seiten

1. Seite beginnt mit Eyebrow, `h1`, optional Setup-Guide.
2. Formulare nutzen `.setup-form`, `.setup-fields`, `.form-actions`.
3. Aktionsbuttons stehen desktop rechts neben den Feldern, bündig zur Unterkante; mobil mittig unter den Feldern.
4. Karten/Listen füllen die zentrale Spalte ohne horizontales Überlaufen.
5. Fehler erscheinen als `role="alert"`, Status als `role="status"`.
6. Mobile Ansicht unter `780px` prüfen.
7. Keine doppelten Layout-Overrides; Standardklassen verwenden.
