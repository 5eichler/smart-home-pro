# Smart Home Pro -- Benutzerhandbuch

**Version 3.0.2**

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
-   **Wetter:** Öffnet die Wetterdetails und -- sofern verfügbar -- die
    Vorhersage sowie NINA-Warninformationen.
-   **Uhr und Datum:** Öffnen die zugehörigen Kopfzeilen-Popups. Das
    Datum hebt nahe Kalendertermine hervor, sofern Kalenderdaten
    vorhanden sind.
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
nur Daten anzeigen, die Home Assistant tatsächlich bereitstellt.

## Einstellungen

Die Einstellungen sind in vier Register gegliedert.

### Allgemein

-   **Kompakte Karten:** Verringert Abstände im Dashboard.
-   **Raumwidget-Titel:** Legt einen eigenen Titel für eine Raumkachel
    fest. Ein leeres Feld verwendet wieder den ursprünglichen
    Bereichsnamen.
-   **Raumhintergründe:** Wählt pro Raum ein Hintergrundmotiv für die
    Raumkachel und die Widgets im Raum-Popup bzw. auf der Raumseite.
    **Automatisch** erkennt das Motiv anhand des Raumnamens; erkannt
    werden Küche, Schlafzimmer, Badezimmer, Büro und Garage. Andere
    Räume erhalten automatisch das Wohnzimmermotiv. Für Widgets im
    Raum-Popup und auf der Raumseite wird im automatischen Modus das
    Standardmotiv verwendet. Alternativ lässt sich ein Motiv für alle
    Raumansichten dieses Bereichs fest auswählen.
-   **Raumkacheln ausblenden:** Blendet ausgewählte Raumkacheln in der
    Übersicht aus. Der Raum bleibt über die Seitenleiste erreichbar.
-   **Wetter-Entität:** Wählt die Wetterquelle für Kopfzeile und
    Vorhersage. **Automatisch** verwendet eine verfügbare
    Wetter-Entität.
-   **NINA-Warnsensor:** Wählt den von der NINA-Integration
    bereitgestellten Warnsensor.
-   **Register neu laden:** Liest Bereiche, Geräte und Entitäten erneut
    ein.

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
im `localStorage` des Browsers. Dazu gehören beispielsweise:

-   Raum- und Widget-Reihenfolgen
-   ausgeblendete Räume, Geräte und Entitäten
-   Energiequellen und Vorzeichenoptionen
-   ausgewählte Fahrzeuge
-   eigene Raum- und Sensortitel
-   Darstellungsoptionen

Die Speicherung ist an den jeweiligen Browser und die verwendete
Home-Assistant-Adresse gebunden. Es findet keine automatische
Synchronisierung zwischen verschiedenen Browsern oder Geräten statt.

Beim Aktualisieren der JavaScript-Datei bleiben gespeicherte
Einstellungen normalerweise erhalten. Werden Browser- bzw. Website-Daten
gelöscht, können auch diese Einstellungen verloren gehen. Die Karte legt
zusätzlich einen Sicherungsspeicher im selben Browser an; dieser ist
kein Ersatz für ein Home-Assistant-Backup.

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

  Einstellungen fehlen nach           Einstellungen werden lokal pro
  Browserwechsel                      Browser und Home-Assistant-Adresse
                                      gespeichert und nicht automatisch
                                      synchronisiert.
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

### Version 3.0.2

Die aktuelle Version umfasst unter anderem:

-   dynamische Ermittlung von Bereichen, Geräten und Entitäten aus Home
    Assistant
-   Übersicht mit Status- und Raumkacheln
-   Raum-Popups mit verfügbaren Steuerungen, Kamera-Vorschau und
    Geräteliste
-   konfigurierbare Energiequellen, zusätzliche Leistungssensoren und
    Energie-Zusammenfassung
-   auswählbare Fahrzeuggeräte mit automatisch erkannten Fahrzeugwerten
-   Wetter-, NINA- und Kalenderinformationen in den Kopfzeilen-Popups,
    sofern passende Integrationen und Entitäten vorhanden sind
-   lokale Speicherung von Darstellungs-, Reihenfolge- und
    Auswahloptionen
-   Sicherheitsprüfungen für Kamera-Bildadressen, gespeicherte
    Einstellungen und unterstützte Service-Aufrufe
-   dunkle Frosted-Black-Glass-Oberfläche mit Farbverlauf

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
