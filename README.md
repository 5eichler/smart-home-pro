# Smart Home Pro -- Benutzerhandbuch

**Version 3.0.9**

Smart Home Pro ist eine Lovelace-Karte für Home Assistant. Sie bündelt
Räume, Geräte, Energieinformationen und ausgewählte Fahrzeugdaten in
einer eigenen Dashboard-Oberfläche.

> Die Karte liest Bereiche, Geräte, Entitäten und deren Zustände aus
> Home Assistant. Die verfügbaren Inhalte hängen davon ab, welche Geräte
> und Integrationen in deiner Home-Assistant-Installation eingerichtet
> und den Bereichen zugeordnet sind.

## Inhaltsverzeichnis

-   [Voraussetzungen](#voraussetzungen)
-   [Installation](#installation)
-   [Erste Schritte](#erste-schritte)
-   [Dashboard und Navigation](#dashboard-und-navigation)
-   [Räume und Raum-Popups](#räume-und-raum-popups)
-   [Energie](#energie)
-   [Fahrzeuge](#fahrzeuge)
-   [Einstellungen](#einstellungen)
-   [Speicherung und Datenschutz](#speicherung-und-datenschutz)
-   [Fehlerbehebung und Protokolle](#fehlerbehebung-und-protokolle)
-   [Versions- und Funktionshinweise](#versions--und-funktionshinweise)

------------------------------------------------------------------------

## Voraussetzungen

-   Eine laufende Home-Assistant-Installation mit Lovelace.
-   Zugriff auf die Home-Assistant-Bereiche, Geräte und Entitäten.
-   Für die Energieansicht passende Leistungssensoren und -- sofern
    historische Summen angezeigt werden sollen -- von Home Assistant
    erfasste Langzeitstatistiken.
-   Optional: Wetter-, NINA-, Kalender- und Fahrzeug-Integrationen.

Die Karte benötigt keinen separat einzutragenden API-Schlüssel. Die
Kommunikation erfolgt über die Home-Assistant-Oberfläche und deren
bereitgestellte Schnittstellen.

## Installation

Es gibt zwei übliche Installationswege. Verwende nur einen davon.

### Variante A: Manuelle Installation unter `/config/www`

1.  Lege in Home Assistant unter `/config/www/` die Datei
    `smart-home-pro.js` ab.

2.  Lege den Ordner `smart-home-pro-assets` direkt daneben ab. Die
    Struktur muss so aussehen:

    ``` text
    /config/www/
    ├── smart-home-pro.js
    └── smart-home-pro-assets/
        └── ...
    ```

3.  Registriere die Karte als Lovelace-Ressource unter **Einstellungen →
    Dashboards → Ressourcen** (je nach Home-Assistant-Version kann der
    Menüpunkt leicht anders heißen):

    -   URL: `/local/smart-home-pro.js`
    -   Ressourcentyp: `JavaScript-Modul`

4.  Füge die Karte einem Dashboard hinzu:

    ``` yaml
    type: custom:smart-home-pro-card
    title: Smart Home Pro
    ```

5.  Lade das Dashboard anschließend neu. Bei hartnäckigen alten Dateien
    den Browser-Cache für die Home-Assistant-Seite leeren.

**Wichtig:** Die finale JavaScript-Datei muss für diese Installationsart
`smart-home-pro.js` heißen. Die Asset-Dateien müssen im gleichnamigen
Ordner daneben liegen.

### Variante B: Installation über HACS

Wenn das Projekt als HACS-kompatibles GitHub-Repository eingebunden ist:

1.  Füge das Repository in HACS als benutzerdefiniertes Repository vom
    Typ **Dashboard** hinzu, falls es nicht bereits verfügbar ist.

2.  Installiere bzw. aktualisiere **Smart Home Pro** über HACS.

3.  Prüfe, dass HACS sowohl `smart-home-pro.js` als auch den Ordner
    `smart-home-pro-assets` im selben Projektverzeichnis bereitstellt.

4.  Registriere -- falls HACS die Ressource nicht automatisch angelegt
    hat -- folgende Ressource:

    ``` text
    /hacsfiles/smart-home-pro/smart-home-pro.js
    ```

    Ressourcentyp: **JavaScript-Modul**.

5.  Aktualisiere das Dashboard. Wenn noch die alte Version erscheint,
    leere den Browser-Cache oder führe einen erzwungenen Neuladevorgang
    aus.

Die Karte ermittelt den Asset-Ordner relativ zur geladenen
JavaScript-Datei. Deshalb müssen JavaScript-Datei und
`smart-home-pro-assets`-Ordner nebeneinander liegen. Bei abweichendem
Repository- oder Installationsnamen muss die Ressourcen-URL entsprechend
angepasst werden.

## Erste Schritte

1.  Weise deine Geräte in Home Assistant den passenden **Bereichen** zu.
    Die Karte verwendet diese Zuordnung, um Geräte den Raumkacheln und
    Raumseiten zuzuordnen.
2.  Öffne das Dashboard mit Smart Home Pro.
3.  Falls Bereiche oder Geräte fehlen, wähle in der Kopfzeile
    **Aktualisieren**. Alternativ findest du unter **Einstellungen →
    Allgemein** die Funktion **Register neu laden**.
4.  Öffne die Einstellungen und wähle die Energie-Entitäten sowie
    gegebenenfalls Wetter- und NINA-Entitäten aus.

Nicht zugewiesene Entitäten können in den Einstellungen zum Ausblenden
unter **Nicht zugewiesen** erscheinen.

## Dashboard und Navigation

Die Seitenleiste enthält die zentralen Bereiche:

  -----------------------------------------------------------------------
  Bereich                             Inhalt
  ----------------------------------- -----------------------------------
  **Übersicht**                       Statuskacheln und Raumkacheln.

  **Energie**                         Konfigurierter Energiefluss,
                                      zusätzliche Leistungssensoren und
                                      Verbrauchszusammenfassung.

  **Fahrzeuge**                       Ausgewählte Home-Assistant-Geräte
                                      mit erkannten Fahrzeugdaten.

  **Räume**                           Ein Eintrag je
                                      Home-Assistant-Bereich. Ein Klick
                                      öffnet die entsprechende Raumseite.
  -----------------------------------------------------------------------

Weitere Bedienelemente:

-   **Aktualisieren:** Liest Bereiche, Geräte und Entitäten erneut ein.
-   **Power-Button:** Schaltet die in den Einstellungen ausgewählten
    Geräte gemeinsam. Ist mindestens eines der berücksichtigten Geräte
    eingeschaltet, schaltet ein Klick alle ausgewählten und freigegebenen
    Geräte aus; andernfalls schaltet er sie ein. Der Button leuchtet gelb,
    sobald mindestens ein berücksichtigtes Gerät eingeschaltet ist.
-   **Internetgeschwindigkeit:** Zeigt die Download-Geschwindigkeit des
    ausgewählten Sensors in der Kopfzeile an. Der Wert wird bei
    Sensorupdates aktualisiert und, wenn die Einheit bekannt ist, in
    Mbit/s umgerechnet.
-   **Wetter:** Öffnet die Wetterdetails und -- sofern verfügbar -- die
    Vorhersage sowie NINA-Warninformationen.
-   **Uhr und Datum:** Öffnen die zugehörigen Kopfzeilen-Popups. Das
    Datum hebt nahe Kalendertermine hervor, sofern Kalenderdaten
    vorhanden sind.
-   **Kalender:** Bei mehreren Kalendern werden höchstens vier
    Kalenderabfragen gleichzeitig ausgeführt. Ein nicht erreichbarer
    Kalender verhindert nicht das Laden der übrigen; Fehler werden im
    Home-Assistant-Protokoll vermerkt.
-   **Badge für offene Kontakte:** Zeigt an, dass mindestens eine in der
    Übersicht berücksichtigte Tür oder ein Fenster offen ist. Ein Klick
    listet die offenen Kontakte.
-   **Geräte- und Sensorflächen:** Öffnen bei unterstützten Einträgen
    den Home-Assistant-Detaildialog.
-   **Seitenleiste einklappen:** Vergrößert den Platz für die
    Dashboard-Inhalte. Die Einstellung bleibt lokal gespeichert.
-   **Vollbild:** Zeigt das Dashboard im Vollbildmodus. Mit `Esc` oder
    der Vollbild-Schaltfläche kehrst du zurück.

## Räume und Raum-Popups

Ein Klick auf eine Raumkachel in der Übersicht öffnet das Raum-Popup.
Über die Seitenleiste gelangst du zur vollständigen Raumseite.

Je nach verfügbaren Entitäten kann ein Raum unter anderem folgende
Inhalte zeigen:

-   **Licht und Schalter:** Unterstützte Lichter und Schalter lassen
    sich direkt bedienen, sofern die Bedienung in den Einstellungen
    nicht gesperrt wurde.
-   **Heizung und Klima:** Bei unterstützten `climate`-Entitäten können
    Solltemperatur und verfügbarer HVAC-Modus angepasst werden.
-   **Kameras:** Die Karte zeigt eine Vorschau, wenn die Kamera ein
    `entity_picture` bereitstellt und die Bildadresse die
    Sicherheitsprüfung der Karte besteht. Akzeptiert werden nur
    gleich-originige HTTP(S)-Adressen unter `/api/` oder `/local/`.
    Externe Bildserver und andere URL-Schemata werden nicht angezeigt.
-   **Türen und Fenster:** Kontaktzustände werden angezeigt; offene
    Kontakte werden hervorgehoben.
-   **Leistung und Energie:** Verfügbare, passende Leistungs- und
    Energiesensoren können in die Raumwerte einfließen.
-   **Alle Geräte:** Eine aufklappbare Liste zeigt die zugeordneten
    Entitäten und Zustände. Einzelne Entitäten lassen sich dort ein-
    oder ausblenden.

Die Raumkacheln zeigen Statussymbole nur für eingeschaltete Lichter und
Schalter. Ein Tür-/Fenster-Symbol erscheint bei offenen Kontakten und
wird gelb hervorgehoben. Momentanleistung und Tagesverbrauch werden nur
bei positiven Werten angezeigt. Eine Temperaturanzeige erscheint bei
positiven Temperaturwerten: Der aktuelle Wert eines Klimageräts wird
bevorzugt; andernfalls zeigt die Kachel den Mittelwert der
Temperatursensoren im Raum. Die Temperatur steht in der unteren
Raumkachel-Zeile bei den Energieangaben.

### Raum- und Widget-Reihenfolge

-   Raumkacheln können in der Übersicht per Ziehen und Ablegen
    umsortiert werden.
-   Über **Anordnen** im Raum-Popup kannst du die Reihenfolge der
    verfügbaren Raum-Widgets mit den Auf-/Ab-Schaltflächen ändern.
-   Die Reihenfolgen werden lokal im Browser gespeichert.

## Energie

### Energiequellen zuordnen

Öffne **Einstellungen → Energie**. Dort kannst du -- sofern passende
Sensoren vorhanden sind -- folgende Rollen zuordnen:

  Einstellung              Erwarteter Messwert
  ------------------------ ---------------------------------------------
  **Solar**                Aktuelle Solar-/PV-Leistung
  **Netz**                 Aktuelle Netzbezugs- bzw. Einspeiseleistung
  **Hausverbrauch**        Aktuelle Leistung des Hausverbrauchs
  **Batterie-Leistung**    Aktuelle Lade- bzw. Entladeleistung
  **Wallbox**              Aktuelle Ladeleistung der Wallbox
  **Batterie-Ladestand**   Ladezustand, üblicherweise in Prozent

Die Auswahlmöglichkeiten werden aus den verfügbaren, zugeordneten
Sensoren ermittelt. Für Leistungsrollen werden erkannte
Leistungssensoren angeboten; für den Batterie-Ladestand werden passende
Prozent- bzw. Batterie-Sensoren berücksichtigt.

Das Energieflussdiagramm verwendet eigene Hintergründe für Solar
(`energy-solar.webp`), Netz (`energy-grid.webp`), Hausverbrauch
(`energy-house.webp`), Batterie (`energy-battery.webp`) und Wallbox
(`energy-wallbox.webp`). Zusätzlich zeigt jede dieser Kacheln eine
dekorative SVG-Illustration. Die Verbindungslinien richten sich nach
den tatsächlichen Kachelpositionen und werden bei Layout- oder
Größenänderungen neu ausgerichtet, auch auf schmalen Displays.

### Vorzeichenrichtung

Die Richtung von Netz- und Batterieleistung wird anhand des Vorzeichens
des ausgewählten Sensors bestimmt. Wenn Bezug/Einspeisung oder
Laden/Entladen in der Darstellung vertauscht sind, aktiviere beim
betreffenden Sensor **Vorzeichen umkehren**.

Prüfe vor der Umkehr, welche Vorzeichenkonvention deine Integration
verwendet. Die Karte kann eine abweichende Sensor-Konvention nicht
automatisch für jede Integration erkennen.

### Zusätzliche Leistungssensoren

Unter **Zusätzliche Leistungssensoren** kannst du weitere erkannte
Leistungssensoren für die Energieseite aktivieren:

1.  Aktiviere bei einem Sensor **Anzeigen**.
2.  Optional kannst du einen eigenen Kacheltitel eintragen.
3.  Ein leerer Titel verwendet den ermittelten Gerätenamen.

Das gelbe Aktivitäts-Badge wird angezeigt, wenn der Messwert positiv
ist.

### Zusammenfassung und historische Werte

Die Energie-Zusammenfassung bietet die Zeiträume **Aktuell**, **Tag**,
**Monat** und **Jahr**. Historische Summen sind davon abhängig, dass
Home Assistant für die verwendeten Sensoren geeignete
Langzeitstatistiken bereitstellt. Fehlen diese Daten, können historische
Werte leer oder unvollständig sein.

Die Energiezuordnung dieser Karte wird in ihren eigenen Einstellungen
verwaltet. Sie wird nicht aus dem Home-Assistant-Energie-Dashboard
übernommen.

## Fahrzeuge

1.  Öffne **Fahrzeuge** in der Seitenleiste.
2.  Wähle **+**, um ein passendes Home-Assistant-Gerät hinzuzufügen.
3.  Die Karte sucht unter den zugehörigen Entitäten nach erkennbaren
    Fahrzeugwerten, zum Beispiel:
    -   Reichweite
    -   Akkustand
    -   Kilometerstand
    -   Zentralverriegelung
4.  Über **Alle Entitäten anzeigen** öffnest du die Liste der Entitäten
    des ausgewählten Geräts.
5.  Mit **--** entfernst du das Gerät aus der Fahrzeugübersicht.

Welche Werte angezeigt werden, hängt von den Namen, Attributen und
Zuständen der vom Gerät bereitgestellten Entitäten ab. Die Karte kann
nur Daten anzeigen, die Home Assistant tatsächlich bereitstellt. Die
Fahrzeugübersicht hat einen gestalteten Kopfbereich und Fahrzeugkarten
mit einem gemeinsamen thematischen Hintergrundmotiv.

## Einstellungen

Die Einstellungen sind in vier Register gegliedert.

### Allgemein

-   **Kompakte Karten:** Verringert Abstände im Dashboard.
-   **Raumkacheln:** In der Liste lässt sich pro Raum der Titel, das
    Hintergrundbild und die Sichtbarkeit festlegen. Ein leerer Titel
    verwendet den ursprünglichen Bereichsnamen. Ausgeblendete Kacheln
    verschwinden aus der Übersicht, bleiben aber über die Seitenleiste
    erreichbar. **Automatisch** wählt für die Raumkachel ein Motiv
    passend zum Raumnamen (Küche, Schlafzimmer, Badezimmer, Büro oder
    Garage; sonst Wohnzimmer). Raum-Popup und Raumseite verwenden dabei
    das Standardmotiv. Ein fest ausgewähltes Motiv gilt für Raumkachel,
    Popup und Raumseite. Alternativ kannst du pro Raum eine eigene
    HTTP(S)-Bild-URL oder einen `/local/`- bzw. `/hacsfiles/`-Pfad eintragen
    oder ein Bild hochladen. Uploads unterstützen JPG, PNG und WebP bis
    12 MB und werden für die Speicherung automatisch verkleinert und
    optimiert. Eigene Hintergründe gelten ebenfalls für Raumkachel,
    Popup und Raumseite; eine Auswahl aus den vorgegebenen Motiven
    entfernt den eigenen Hintergrund.
-   **Ein-/Ausschalt-Button in der Kopfzeile:** Wähle Lichter,
    Schalter oder `input_boolean`-Entitäten aus, die gemeinsam geschaltet
    werden. Geräte, deren Bedienung im Register **Bedienung** gesperrt
    ist, werden vom Power-Button übersprungen.
-   **Wetter-Entität:** Wählt die Wetterquelle für Kopfzeile und
    Vorhersage. **Automatisch** verwendet eine verfügbare
    Wetter-Entität.
-   **NINA-Warnsensor:** Wählt den von der NINA-Integration
    bereitgestellten Warnsensor.
-   **Internetgeschwindigkeit:** Wähle einen `sensor` für die
    Download-Geschwindigkeit aus, zum Beispiel aus einer
    Speedtest-Integration. Die Kopfzeile zeigt den aktuellen Messwert
    automatisch an; unterstützte Geschwindigkeitseinheiten werden in
    Mbit/s umgerechnet. Ohne Auswahl erscheint „Nicht konfiguriert“.
-   **Register neu laden:** Liest Bereiche, Geräte und Entitäten erneut
    ein.
-   **Hinweis zur Synchronisierung:** Einstellungen werden im
    Home-Assistant-Benutzerspeicher abgelegt und mit anderen Sitzungen
    desselben Benutzers synchronisiert. Die lokale Speicherung bleibt
    als Zwischenspeicher und Rückfalloption erhalten.

### Geräte ausblenden

Klappe Bereiche und Geräte auf, um einzelne Entitäten oder ganze Geräte
in Smart Home Pro auszublenden. **Alle wieder einblenden** setzt die
Auswahl zurück.

Das Ausblenden wirkt nur auf die Darstellung in Smart Home Pro. Es
löscht weder Geräte noch Entitäten in Home Assistant und ändert auch
nicht deren Zustände.

### Bedienung

Hier kannst du festlegen, ob Lichter und Schalter über Smart Home Pro
bedient werden dürfen. Ein gesperrtes Element bleibt sichtbar, aber die
zugehörigen Schaltmöglichkeiten werden deaktiviert.

**Hinweis:** Diese Einstellung ist eine Bedienbeschränkung innerhalb der
Karte und ersetzt keine Benutzer- oder Rechteverwaltung von Home
Assistant. Die tatsächlichen Home-Assistant-Berechtigungen gelten
weiterhin.

### Energie

Hier ordnest du die Energiequellen zu, korrigierst bei Bedarf die
Vorzeichenrichtung und verwaltest zusätzliche Leistungssensor-Kacheln
und deren Titel.

## Speicherung und Datenschutz

Smart Home Pro speichert persönliche Darstellungs- und Auswahloptionen
im Home-Assistant-Benutzerspeicher und hält zusätzlich eine lokale
Kopie im `localStorage` des Browsers. Dadurch werden Einstellungen
zwischen Geräten und Browsern synchronisiert, wenn dort derselbe
Home-Assistant-Benutzer angemeldet ist. Es wird dafür kein externer
Dienst verwendet.

Dazu gehören beispielsweise:

-   Raum- und Widget-Reihenfolgen
-   ausgeblendete Räume, Geräte und Entitäten
-   Energiequellen und Vorzeichenoptionen
-   ausgewählte Fahrzeuge
-   eigene Raum- und Sensortitel
-   Darstellungsoptionen

Beim ersten Start wird die vorhandene lokale Kopie in den
Home-Assistant-Benutzerspeicher übernommen, falls dort noch keine
Einstellungen liegen. Existiert bereits eine synchronisierte Kopie,
wird diese lokal angewendet. Änderungen werden anschließend auch an
andere aktive Sitzungen desselben Benutzers verteilt.

Die lokale Kopie ist an Browser und Home-Assistant-Adresse gebunden.
Wenn die Benutzersynchronisierung in der installierten Home-Assistant-
Version nicht verfügbar ist oder fehlschlägt, bleiben die Einstellungen
lokal nutzbar; sofern `system_log.write` verfügbar ist, wird eine
Warnung im Home-Assistant-Protokoll vermerkt. Wird der Browser-Speicher
gelöscht, können Einstellungen aus dem
Benutzerspeicher erneut geladen werden, sofern die Synchronisierung
verfügbar ist. Die lokale Sicherung ersetzt kein Home-Assistant-Backup.

Beim Aktualisieren der JavaScript-Datei bleiben gespeicherte
Einstellungen normalerweise erhalten.

## Fehlerbehebung und Protokolle

  -----------------------------------------------------------------------
  Problem                             Mögliche Ursache und Prüfung
  ----------------------------------- -----------------------------------
  Karte wird nicht geladen            Ressourcen-URL, Ressourcentyp
                                      **JavaScript-Modul**, Dateiname und
                                      Browser-Cache prüfen.

  Räume oder Geräte fehlen            Bereichszuordnung in Home Assistant
                                      prüfen und anschließend
                                      **Aktualisieren** bzw. **Register
                                      neu laden** wählen.

  Raum-Popup enthält keine Geräte     Prüfen, ob die Entitäten einem
                                      Bereich oder einem Gerät in diesem
                                      Bereich zugeordnet sind und in Home
                                      Assistant verfügbar sind.

  Kamera zeigt kein Bild              Prüfen, ob `entity_picture`
                                      vorhanden ist. Die Bildadresse muss
                                      von derselben Home-Assistant-Origin
                                      stammen und mit `/api/` oder
                                      `/local/` beginnen.

  Energiequelle wird nicht angeboten  Prüfen, ob der Sensor verfügbar und
                                      als Leistungssensor erkannt ist.
                                      Für Leistungsrollen werden
                                      insbesondere Geräteklasse bzw.
                                      Einheit wie W/kW berücksichtigt.

  Batterie-Ladestand fehlt            Einen verfügbaren Batterie- oder
                                      Prozent-Sensor auswählen.

  Energieflussrichtung ist vertauscht Beim entsprechenden Sensor unter
                                      **Einstellungen → Energie**
                                      **Vorzeichen umkehren** aktivieren.

  Historische Zusammenfassung ist     Prüfen, ob Home Assistant für den
  leer                                Sensor Langzeitstatistiken
                                      aufzeichnet und ob die
                                      Statistikdaten verfügbar sind.

  Fahrzeugwerte fehlen                Prüfen, ob das richtige Gerät
                                      ausgewählt ist und die zugehörigen
                                      Entitäten in Home Assistant Werte
                                      liefern.

  Einstellungen werden nicht          Prüfen, ob in beiden Sitzungen
  synchronisiert                      derselbe Home-Assistant-Benutzer
                                      angemeldet ist. Bei nicht
                                      verfügbarer Benutzersynchronisierung
                                      bleibt die lokale Kopie aktiv;
                                      Hinweise stehen im Systemprotokoll.
  -----------------------------------------------------------------------

### Home-Assistant-Protokoll

Smart Home Pro schreibt wichtige Startinformationen und Fehler in das
Home-Assistant-Systemprotokoll. Öffne in Home Assistant **Einstellungen
→ System → Protokolle** und suche nach `smart_home_pro` oder
`Smart Home Pro`.

Wiederholte identische Meldungen werden begrenzt, damit das Protokoll
nicht durch ständig wiederholte Einträge überfüllt wird. Wenn der
Home-Assistant-Dienst `system_log.write` nicht verfügbar ist oder der
Aufruf fehlschlägt, kann die Karte diese Meldung nicht in das
Systemprotokoll schreiben.

## Versions- und Funktionshinweise

### Version 3.0.x

- Die Anzeige der Internetgeschwindigkeit in der Kopfzeile wurde
  optisch vereinfacht: Rahmen, Hintergrundfläche und Schatten wurden
  entfernt. Symbol und Messwert bleiben erhalten.
- Die Darstellung fügt sich dadurch dezenter in die Kopfzeile ein.
- Für die Übersichtskacheln **Klima**, **Licht**, **Schalter** sowie
  **Türen & Fenster** können eigene Hintergrundbilder festgelegt werden.
- Auch die Kacheln der Energie-Zusammenfassung (**Solar**, **Netz**,
  **Hausverbrauch**, **Batterie**, **Wallbox** und **Autarkie**) unterstützen
  eigene Hintergründe.
- Hintergrundbilder können über die Einstellungen hochgeladen werden.
  Unterstützt werden JPG, PNG und WebP; die Bilder werden für die
  Speicherung automatisch verkleinert und komprimiert.
- Die eigenen Kachel-Hintergründe werden in den Karteneinstellungen
  gespeichert und bleiben damit bei regulären Aktualisierungen erhalten.
- Die Listen in den Einstellungen verfügen über Suchfelder.
- Geräte und Entitäten lassen sich beim Ausblenden gezielt durchsuchen.
- Auch die Listen für Bedienungsfreigaben, zusätzliche Leistungssensoren,
  Power-Button-Geräte und Raumkacheln können gefiltert werden.
- Die Suchfilter aktualisieren die angezeigten Einträge während der Eingabe;
  sie verändern nicht die zugrunde liegenden Auswahl- oder
  Ausblende-Einstellungen.
- Allgemeine Überarbeitung und Stabilisierung der bestehenden Funktionen
  als Grundlage für die folgenden Einstellungs- und Darstellungsupdates.
- Ein konfigurierbarer Download-Geschwindigkeitssensor wird in der
  Kopfzeile angezeigt und bei Zustandsänderungen aktualisiert.
- Raumkacheln blenden Statussymbole für ausgeschaltete Geräte sowie
  nicht positive Momentanleistung und Tagesverbräuche aus.
- Eigene Raumhintergründe können über eine HTTP(S)-Bild-URL, einen lokalen
  `/local/`- oder `/hacsfiles/`-Pfad oder durch Upload einer JPG-, PNG-
  oder WebP-Datei (bis 12 MB) festgelegt werden.
- Die Verbindungslinien im Energieflussdiagramm werden passend zu den
  Kachelpositionen und der verfügbaren Größe dynamisch ausgerichtet.
- Die Fahrzeugübersicht erhält einen gestalteten Kopfbereich und
  Fahrzeugkarten mit thematischem Hintergrundmotiv.
- Die aktuellen Leistungswerte im Energieflussdiagramm sind größer
  dargestellt und dadurch leichter lesbar. Auf schmalen Displays wird
  die Schriftgröße angepasst.
- Bei offenen, im Übersichts-Widget sichtbaren Türen oder Fenstern erscheint ein rotes Kopfzeilen-Badge; ein Klick zeigt ausschließlich diese offenen Kontakte.
- Die Eingabe eigener Raum- und Leistungssensor-Titel behält den Fokus während Home-Assistant-Zustandsupdates.
- Energiefluss-Kacheln verwenden thematische Hintergrundbilder und dekorative SVG-Illustrationen; der Akkustand wird groß mit Füllbalken angezeigt und bei Zustandsupdates live aktualisiert.
- Der Power-Button in der Kopfzeile schaltet ausgewählte, freigegebene Lichter, Schalter und `input_boolean`-Entitäten gemeinsam ein oder aus und leuchtet bei aktivem Gerät gelb.
- Das Wetter-Popup zeigt für aktive NINA-Warnungen deren Überschriften und betroffene Regionen an.
- Raum-Popups zeigen zugeordnete Kameras mit regelmäßig aktualisierten Livebild-Vorschauen; verfügbare Widgets lassen sich pro Raum über „Anordnen“ verschieben. Die Reihenfolge wird lokal gespeichert.
- Raumkacheln zeigen zugeordnete offene Türen und Fenster gelb hervorgehoben sowie die verfügbare Raumtemperatur; Klimagerätewerte werden vor einem Mittelwert der Temperatursensoren bevorzugt.
- Titel, Hintergrundbild und Sichtbarkeit der einzelnen Raumkacheln werden gemeinsam im Bereich **Allgemein → Raumkacheln** konfiguriert.
- Einstellungen werden zusätzlich im Home-Assistant-Benutzerspeicher synchronisiert; die lokale Kopie bleibt als Rückfalloption erhalten.
- Kalender werden in kleinen parallelen Gruppen geladen. Ein Fehler eines Kalenders blockiert die übrigen Kalender nicht.
- Auf kleinen Displays reduziert die Karte die Glasunschärfe; bei aktivierter Betriebssystemoption für reduzierte Bewegung werden Animationen und Übergänge minimiert.
- dynamische Ermittlung von Bereichen, Geräten und Entitäten aus Home Assistant
- Übersicht mit Status- und Raumkacheln
- Raum-Popups mit verfügbaren Steuerungen, Kamera-Vorschau und Geräteliste
- konfigurierbare Energiequellen, zusätzliche Leistungssensoren und Energie-Zusammenfassung
- auswählbare Fahrzeuggeräte mit automatisch erkannten Fahrzeugwerten
- Fahrzeugübersicht mit gestaltetem Kopfbereich und thematischem Hintergrundmotiv
- Wetter-, NINA- und Kalenderinformationen in den Kopfzeilen-Popups, sofern passende Integrationen und Entitäten vorhanden sind
- lokale Speicherung von Darstellungs-, Reihenfolge- und Auswahloptionen
- Sicherheitsprüfungen für Kamera-Bildadressen, gespeicherte Einstellungen und unterstützte Service-Aufrufe
- dunkle Frosted-Black-Glass-Oberfläche mit Farbverlauf


## Version 2.6.x
- Energiequellen und Einzelgeräte werden ausschließlich über die lokalen Einstellungen der Karte ausgewählt; Home-Assistant-Energieeinstellungen werden nicht mehr abgerufen.
- Batterie-Ladestand kann als eigene Entität ausgewählt werden. Geräteauswahl und Sensorzuordnungen bleiben lokal im Browser gespeichert.
- Alle Karteneinstellungen werden zusätzlich in einem versionsstabilen Sicherungsspeicher abgelegt; vorhandene und noch unbekannte Einstellungswerte bleiben bei Updates erhalten.
- Auswahlfelder für Sensoren, Modi, Wetter, Warnungen und Fahrzeuge öffnen eine durchsuchbare Popup-Liste statt nativer Dropdown-Menüs.
- Auswahl-Popups bleiben bis zur Auswahl eines Items oder zum Klick auf das Schließen-Symbol geöffnet.
- Licht-Schieberegler zeigen den angeforderten Zustand sofort an; der Status wird mit Home Assistant abgeglichen und bei Fehlern zurückgesetzt.
- Im Tab „Bedienung“ der Einstellungen lässt sich pro Licht und Schalter festlegen, ob es im Dashboard geschaltet werden darf; deaktivierte Steuerelemente sind ausgegraut und die Einstellung bleibt lokal gespeichert.
- Widgets im Energiefluss sind schmaler; animierte gestrichelte Verbindungen zeigen den Energiefluss abhängig von Leistung und Vorzeichen, auch im mobilen Layout.
- Die Widgets im Energiefluss sind kompakter und etwa halb so hoch wie zuvor.
- Das Energiefluss-Widget ist weiter verkürzt; vertikale Abstände zu den Leistungssensoren und zur Zusammenfassung sind reduziert.
- Die senkrecht gestrichelte Verbindung vom Hausverbrauch nach unten wurde entfernt.
- Energieflusskacheln sind etwas breiter; ihre Icons haben eine einheitliche Größe, Position und linken Innenabstand.
- Energiefluss, Leistungssensoren und Zusammenfassung besitzen eine Trennlinie unter ihren Überschriften.
- Zusätzliche Leistungssensoren für die Energieseite lassen sich im Tab „Energie“ der Einstellungen auswählen und abwählen.
- Für zusätzliche Leistungssensoren lassen sich im Tab „Energie“ eigene Widget-Titel festlegen; leere Titel verwenden weiterhin den Gerätenamen.
- Auf der Energieseite werden die ausgewählten Leistungssensoren ohne Steuerelemente zum Hinzufügen oder Entfernen angezeigt.
- Leistungssensor-Kacheln und zugehörige Auswahllisten zeigen den Gerätenamen statt des Sensornamens.
- Das Zusammenfassungs-Widget bündelt Solarerzeugung, Hausverbrauch, Netzbezug, Batterie, Autarkie und Wallbox. Eine gemeinsame Auswahl steuert den Zeitraum Aktuell, Tag, Monat oder Jahr; Zeiträume verwenden Home-Assistant-Langzeitstatistiken.
- Fahrzeuge werden über ein Plus-Icon hinzugefügt; nach der Auswahl im Popup wird das Element direkt übernommen.
- Hauptcontainer mit enthaltenen Widgets sind rahmenlos und platzsparend; alle Widgets und Kacheln verwenden ein einheitliches transparentes Schwarzglas-Flat-Design.
- Ein Vollbild-Button ganz rechts neben dem Einstellungs-Icon zeigt das Dashboard bildschirmfüllend ohne Home-Assistant-Kopfzeile und -Seitenleiste; Escape beendet den Vollbildmodus.
- Geräte- und Sensorflächen öffnen beim Klick den Home-Assistant-Dialog für weitere Informationen, sofern dort keine eigene Aktion hinterlegt ist.
- Die Fahrzeuganzeige für die Zentralverriegelung bevorzugt die fahrzeugweite Verriegelungsentität statt einzelner Tür- oder Fenstersensoren.
- Tür- und Fensterkacheln zeigen nur noch den Namen; das passende Tür- oder Fenstericon leuchtet bei geöffnetem Zustand.
- Kachelflächen haben eine dezente helle Kontur; zustandsabhängige Energie-Rahmen bleiben zur Orientierung farbig.
- Der Rahmen des Solar-Widgets wechselt bei positiver Solarleistung auf Gelb.
- Der Rahmen des Netz-Widgets ist bei Einspeisung grün und bei Netzbezug rot.
- Der Rahmen des Hausverbrauch-Widgets ist bei Solarüberschuss grün und bei höherem Hausverbrauch rot.
- Der Rahmen des Batterie-Widgets ist beim Laden grün und beim Entladen rot.
- Der Rahmen des Wallbox-Widgets wird rot, wenn die Wallbox ein Fahrzeug lädt.
- Die vier Übersichtskacheln stehen in einer Zeile; auf schmalen Bildschirmen ist ihr Inhalt kompakt angeordnet.
- Licht- und Schalterkacheln auf der Übersicht verwenden die Raumseiten-Icons und leuchten bei aktiven Geräten; das Thermostat-Icon leuchtet während aktivem Heizbetrieb.
- Raumkacheln zeigen den Tagesverbrauch als kWh aus den Home-Assistant-Energiestatistiken; falls keine kumulativen Energiestatistiken vorliegen, wird die Leistung über den Tag integriert.
- Die Smart Home Pro-Seitenleiste lässt sich über einen Button einklappen; die Einstellung bleibt bei Neuladen und Updates erhalten.
- Heizungssteuerungen im Klima-Popup erhalten breitere, responsive Kacheln, damit Temperaturregler, Moduswahl und Schaltflächen innerhalb des Widgets angeordnet bleiben.
- Licht- und Schaltersteuerungen zeigen keinen zusätzlichen Ein-/Aus-Statustext unter dem Gerätenamen; Geräte-Popups erscheinen mit Abstand am oberen Displayrand.
- Im Raum-Popup ist „Alle Geräte“ standardmäßig zugeklappt. Die Liste zeigt auch ausgeblendete Entitäten und bietet Ein-/Ausblenden; Sichtbarkeit und Aufklapp-Präferenz werden versionsstabil gespeichert.
- Übersichtspopups enthalten ebenfalls eine aufklappbare Geräteliste mit Ein-/Ausblenden; die Sichtbarkeit nutzt dieselben persistenten Ausblende-Einstellungen.
- Wetter-, Uhr- und Kalender-Popups öffnen beim Klick auf zugeordnete Inhalte die Home-Assistant-Details der jeweiligen Entität, sofern eine passende Entität verfügbar ist.
- Raumkacheln zeigen Licht-, Schalter- und Heizungsicons wie auf den Raumseiten oberhalb des Titels; Namen lassen sich pro Raum in den Einstellungen überschreiben und werden persistent gespeichert.
- Einzelne Raumkacheln lassen sich unter „Allgemein“ in den Einstellungen ausblenden; die Auswahl bleibt lokal gespeichert und die Räume bleiben in der Seitenleiste erreichbar.
- Die Licht-, Schalter- und Heizungsicons auf Raumkacheln werden ohne Zahlen-Badges angezeigt.
- Das Fahrzeug-Standortwidget wurde entfernt.
- Leistungssensor-, Übersichts-, Raum-, Fahrzeug- und Raumseiten-Kacheln verwenden dieselbe dezente Rahmenfarbe wie die Zusammenfassungskacheln der Energieseite.
- Auf der Übersichtsseite sind die vier Statuskacheln und alle Raumkacheln in den Bereichen „Übersicht“ und „Räume“ gebündelt.
- Gruppierende Haupt-Widgets zeigen keine eigene Fläche mehr; Überschriften und Inhalte bleiben im kompakten Flat-Layout erhalten.
- Eigene Dialoge verwenden einheitlich die Breite des Raumkachel-Popups (maximal 900 px).
- Leistungssensor-, Zusammenfassungs- und Fahrzeugkacheln nutzen ebenfalls die transparente Schwarzglas-Oberfläche.
- Das Fahrzeug-Widget wird ohne äußeren Rahmen dargestellt.
- Ausblende-Einstellungen sind nach standardmäßig zugeklappten Räumen und aufklappbaren Geräten gruppiert; Gesamt- und Ausblendungszahlen werden angezeigt und das Ausblenden eines Geräts wählt alle seine Entitäten aus.

## Version 2.6.0
- Neue Aktualisieren-Schaltfläche in der Kopfzeile lädt Bereiche, Geräte und Entitäten sowie Wetter- und Kalenderdaten erneut aus Home Assistant. Lokale Dashboard-Einstellungen bleiben erhalten.
- Raumkacheln sind kompakter; Raum-Icon und -Name stehen am oberen Rand der Kachel.
- Übersichtspopups verwenden die lesbaren Namen und aktuellen Zustände der Home-Assistant-Entitäten.
- Popups bleiben bei Klicks auf den Bildschirm geöffnet und schließen nur noch über das Schließen-Symbol.
- Kachelbilder werden relativ zur Kartendatei geladen und funktionieren dadurch auch bei unterschiedlichen Installationspfaden.


## Version 2.5.0
- Raumkacheln sind kompakter; Raumnamen stehen neben dem Bereichs-Icon.
- Hintergrundbilder für Netz, Haus und Batterie werden über stabile CSS-Pseudo-Elemente dargestellt; Fahrzeug-Hintergründe verwenden dieselbe flackerarme Technik.
- Leistungswerte in W/kW werden ohne Minuszeichen angezeigt. Netz und Batterie erhalten abhängig von Bezug/Einspeisung bzw. Laden/Entladen eine grüne oder rote Hervorhebung.
- Energieeinstellungen werden zusätzlich unter einem stabilen Backup-Schlüssel im Browser-localStorage gesichert und beim Laden wiederhergestellt.
- Fehlende, unbekannte oder nicht verfügbare Entitätszustände lösen alle 60 Sekunden einen erneuten Abruf der Register aus.
- NINA-Warnzustände werden anhand zusätzlicher Warnattribute und Statusvarianten erkannt.

Hinweis: Browser-localStorage ist an Browser und HA-Adresse gebunden; es synchronisiert Einstellungen nicht zwischen verschiedenen Browsern/Geräten und kann gelöschte Website-Daten nicht wiederherstellen. Der automatische Wiederholungsabruf versucht, fehlende Zustände erneut einzulesen; er kann eine nicht erreichbare Integration oder einen dauerhaft nicht verfügbaren Sensor nicht reparieren.


## Version 2.4.0
- Kopfzeilen-Popups mit opakem Hintergrund; Kalendertermine (nächste 14 Tage) und 5-Tage-Wettervorhersage, sofern die entsprechenden Home-Assistant-Integrationen Daten liefern.
- Raum-Popup-Kopfzeile zeigt die Summe verfügbarer Leistungssensoren und Energiesensoren.
- Übersichtskacheln für Licht, Schalter sowie Türen/Fenster erhalten eigene Hintergrundbilder.
- Energieansicht ohne Flusspfeile; Solar und Netz sind dauerhaft untereinander angeordnet.
- Energie-Leistungssensoren lassen sich ausdrücklich auswählen; die automatische Auswahl ist entfernt. Sensorwahl und Vorzeichen bleiben lokal im Browser gespeichert.
- Einzelgeräte lassen sich direkt anhand verfügbarer Leistungs- und Energiesensoren auswählen.
- Fahrzeugseite startet leer. Fahrzeuge werden bewusst über die Geräteauswahl hinzugefügt und über Minus entfernt; pro ausgewähltem Home-Assistant-Gerät erscheint eine Kachel mit seinen Entitäten. Ein Klick auf eine Entität öffnet den Home-Assistant-Detaildialog.
- Neues Fahrzeug-Hintergrundbild `smart-home-pro-assets/vehicle.webp`.

Hinweis: Kalender- und Wetterdaten werden über die in Home Assistant eingerichteten Integrationen abgefragt. Für die Kalenderanzeige muss mindestens eine `calendar.*`-Entität vorhanden sein. Fahrzeugauswahl und Energiekonfiguration werden im localStorage des jeweiligen Browsers gespeichert.


## Version 1.8.0
- Energieflussdiagramm mit vier gleichwertigen Kacheln: Solar, Netz, Hausverbrauch und Batterie.
- Gerade, gestrichelte Verbindungen mit animierter Bewegungsrichtung. Bei Netzbezug/Einspeisung und Batterieladung/-entladung wird die Richtung anhand des Vorzeichens des verfügbaren Leistungssensors umgekehrt.
- Geräte-/Entitäten-Ausblendung liegt in einem eigenen Tab innerhalb der Einstellungen.
- Ausblende-Regeln behalten bewusst denselben localStorage-Schlüssel `smart-home-pro-hidden-v1` wie bisherige Versionen.
- Darstellungseinstellungen und ausgewählter Einstellungs-Tab werden unter `smart-home-pro-settings-v1` gespeichert.
- Auf-/Zuklappzustände der Geräte werden unter `smart-home-pro-hide-collapsed-v1` gespeichert.

### Hinweise zur Funktionsverfügbarkeit

Einige Funktionen erscheinen nur, wenn Home Assistant die dafür
benötigten Entitäten, Attribute, Dienste oder Statistiken bereitstellt.
Die Karte kann fehlende Daten einer Integration nicht selbst erzeugen
oder reparieren.

Die JavaScript-Datei wurde syntaktisch geprüft. Das ist kein
vollständiger Laufzeittest mit jeder Home-Assistant-Version, jedem Gerät
oder jeder Integration. Nach einem Update sollten insbesondere
Navigation, Raum-Popups, Schaltfunktionen, Energiezuordnungen und
Fahrzeuganzeigen in der eigenen Installation geprüft werden.
