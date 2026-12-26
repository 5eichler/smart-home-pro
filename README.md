# Smart Home Pro -- Benutzerhandbuch

**Version 3.0.29**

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
-   [Dashboard und allgemeine Bedienung](#dashboard-und-allgemeine-bedienung)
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

Die Asset-Dateien müssen im Ordner `smart-home-pro-assets` neben den
JavaScript-Dateien liegen.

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

## Dashboard und allgemeine Bedienung

Die Oberfläche ist in drei Bereiche gegliedert: Kopfzeile, linke Navigation
und den jeweiligen Inhaltsbereich. Die Übersicht ist der zentrale Einstieg.
Ein Klick auf eine Kachel öffnet – sofern für diese Kachel vorgesehen – ein
Detail-Popup oder führt zur passenden Detailseite.

### Kopfzeile

Die Kopfzeile enthält links die Dashboard-Schaltflächen und rechts die
kompakten Statusanzeigen.

| Symbol / Anzeige | Funktion |
|---|---|
| **Haus-Symbol / Smart Home Pro** | Führt zurück zur Übersichtsseite. |
| **Aktualisieren (Kreispfeil)** | Liest Bereiche, Geräte und Entitäten erneut aus Home Assistant ein. Die gespeicherten Dashboard-Einstellungen bleiben erhalten. |
| **Power-Button** | Schaltet die in den Einstellungen ausgewählten und freigegebenen Lichter, Schalter und `input_boolean`-Entitäten gemeinsam. Ist mindestens ein berücksichtigtes Gerät eingeschaltet, schaltet ein Klick die ausgewählten Geräte aus; andernfalls ein. Gelbe Hervorhebung bedeutet: Mindestens ein ausgewähltes Gerät ist eingeschaltet. |
| **Warnungs-/Kontakt-Badge** | Wird hervorgehoben, wenn mindestens eine berücksichtigte Tür oder ein Fenster offen ist. Ein Klick zeigt die offenen Kontakte. Die Zahl gibt die Anzahl der erkannten offenen Kontakte wieder. |
| **Internetgeschwindigkeit** | Zeigt den Messwert des in den Einstellungen ausgewählten Download-Geschwindigkeitssensors. Unterstützte Einheiten werden in Mbit/s umgerechnet. |
| **Wetter** | Zeigt den aktuellen Wetterzustand und die Temperatur. Anklicken öffnet – sofern die Datenquellen eingerichtet sind – Wetterdetails, Vorhersage und NINA-Warninformationen. |
| **Uhrzeit** | Öffnet das Uhrzeit-Popup. |
| **Datum / Kalender** | Öffnet Kalenderinformationen und anstehende Termine, sofern Kalender-Entitäten verfügbar sind. |
| **Zahnrad** | Öffnet die Einstellungen der Smart-Home-Pro-Karte. |
| **Vollbild-Symbol** | Schaltet die Karte in den Vollbildmodus. Mit `Esc` oder erneutem Klick auf die Vollbild-Schaltfläche wird der Modus beendet. |

Die Anzeigen für Internetgeschwindigkeit, Wetter, Uhrzeit und Datum sind
Statusinformationen. Welche davon Werte zeigen, hängt von den ausgewählten
Sensoren und den in Home Assistant eingerichteten Integrationen ab.
Ein fehlender Wert bedeutet nicht automatisch, dass die Karte defekt ist;
prüfe zunächst die zugehörige Entität und deren Zustand in Home Assistant.

### Linke Navigation

- **Übersicht:** Öffnet die Status- und Raumkacheln.
- **Energie:** Öffnet Energiefluss, zusätzliche Leistungssensoren und die
  Energie-Zusammenfassung.
- **Fahrzeuge:** Zeigt die manuell ausgewählten Fahrzeuggeräte und deren
  erkannten Werte.
- **Räume:** Jeder Eintrag führt zur vollständigen Raumseite des jeweiligen
  Home-Assistant-Bereichs. Die Zahl rechts am Eintrag ist eine Anzahl
  zugeordneter Elemente und keine Messgröße.
- **Einklappen:** Verbirgt die Navigation und schafft mehr Platz für den
  Inhaltsbereich. Ein erneuter Klick blendet sie wieder ein.

Ausgeblendete Raumkacheln können weiterhin über die Raum-Navigation
erreichbar sein. Das Ausblenden in Smart Home Pro entfernt keine Geräte
oder Entitäten aus Home Assistant.

### Übersichtsseite

Die Übersichtsseite besteht aus zwei Abschnitten:

**1. Statuskacheln**

Die obere Kachelreihe fasst wichtige Zustände zusammen:

- **Klima:** Zeigt den verfügbaren Temperaturbereich der erkannten
  Heizungs-/Klima-Entitäten. Die Anzeige hängt davon ab, welche
  Temperaturwerte Home Assistant bereitstellt.
- **Licht:** Zeigt, wie viele berücksichtigte Lichter eingeschaltet sind
  und wie viele insgesamt erkannt wurden.
- **Schalter:** Zeigt die Anzahl eingeschalteter Schalter im Verhältnis
  zur Gesamtzahl der erkannten Schalter.
- **Türen & Fenster:** Zeigt die Anzahl offener Kontakte im Verhältnis
  zur Gesamtzahl der berücksichtigten Kontakte.

Klicke eine Statuskachel an, um die zugehörige Detailansicht bzw. das
Popup mit den passenden Geräten oder Entitäten zu öffnen. Die Kacheln
können eigene Hintergrundbilder erhalten; diese werden unter
**Einstellungen → Allgemein** konfiguriert.

**2. Raumkacheln**

Darunter befindet sich eine Kachel für jeden sichtbaren Home-Assistant-
Bereich. Eine Raumkachel kann – abhängig von den vorhandenen Entitäten –
folgende Informationen enthalten:

- **Raumname und Symbol:** Identifizieren den Bereich. Das Symbol richtet
  sich nach dem erkannten Raumtyp bzw. der Bereichszuordnung.
- **Gelbe Statussymbole:** Zeigen aktive, eingeschaltete Geräte im Raum.
  Je nach erkannten Geräten können mehrere Statussymbole erscheinen.
- **Leistung (W):** Zeigt die aktuell ermittelte elektrische Leistung
  des Raums, sofern ein passender Sensorwert vorhanden und positiv ist.
- **Energie (kWh):** Zeigt den ermittelten Tagesverbrauch, sofern ein
  entsprechender Wert verfügbar und positiv ist.
- **Temperatur (°C):** Zeigt die verfügbare Raumtemperatur. Ein Wert eines
  Klimageräts wird bevorzugt; andernfalls kann der Mittelwert geeigneter
  Temperatursensoren im Raum verwendet werden.

Nicht verfügbare oder nicht positive Leistungs- und Energieangaben werden
nicht als leere bzw. irreführende Badges dargestellt. Daher können
Raumkacheln unterschiedlich viele Badges enthalten.

**Raum öffnen:** Klicke auf eine Raumkachel, um das Raum-Popup mit den
verfügbaren Geräten und Widgets zu öffnen. Über den Raumnamen in der
linken Navigation gelangst du zur vollständigen Raumseite.

**Reihenfolge ändern:** Raumkacheln lassen sich in der Übersicht per
Ziehen und Ablegen umsortieren. Die Reihenfolge wird in den
Karteneinstellungen gespeichert.

### Pop-ups und Geräte bedienen

- Ein Klick auf eine Status- oder Raumkachel öffnet die dazugehörigen
  Details, sofern die Kachel ein Popup anbietet.
- Licht- und Schalter-Steuerelemente können direkt im Popup bedient
  werden, sofern das Gerät im Register **Bedienung** freigegeben ist.
- Ein gesperrtes Gerät bleibt sichtbar, seine Schaltmöglichkeit ist jedoch
  deaktiviert.
- Die aufklappbare Liste **Alle Geräte** zeigt die zugeordneten Entitäten.
  Dort können einzelne Entitäten in Smart Home Pro ein- oder ausgeblendet
  werden.
- Ein Klick auf eine unterstützte Geräte- oder Sensorfläche öffnet den
  Home-Assistant-Detaildialog, wenn die Fläche keine eigene Bedienaktion
  besitzt.
- Pop-ups über das Schließen-Symbol schließen. Bei Dialogen mit einer
  eigenen Aktion hat die Aktion Vorrang.

### Beispielansicht

Die folgende Dashboard-Aufnahme zeigt den grundsätzlichen Aufbau mit
Kopfzeile, Navigation, Statuskacheln und Raumkacheln. Namen, Zähler und
Live-Messwerte wurden für die Dokumentation unkenntlich gemacht.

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

Die Energieseite bündelt den aktuellen Energiefluss, einzelne
Leistungssensoren und eine historische Verbrauchszusammenfassung. Die
Energiefluss und Zusammenfassung verwenden die in den Einstellungen
ausgewählten Home-Assistant-Entitäten. Die Leistungsverteilung bezieht alle
erkannten Leistungssensoren ein. Welche Anzeigen sinnvolle Werte zeigen,
hängt von den vorhandenen Sensoren und deren Einheiten ab.

### Energiefluss

Im oberen Abschnitt **Energiefluss** werden die wichtigsten Energiepfade
als Kacheln dargestellt:

- **Solar:** aktuelle Leistung der Photovoltaikanlage.
- **Netz:** aktuelle Leistung am Netzanschluss. Je nach Vorzeichen des
  Sensors wird Bezug oder Einspeisung dargestellt.
- **Hausverbrauch:** aktuelle Leistung, die im Haushalt verbraucht wird.
- **Batterie:** aktuelle Lade- bzw. Entladeleistung. Wenn ein passender
  Sensor ausgewählt ist, wird zusätzlich der Ladezustand angezeigt.
- **Wallbox:** aktuelle Ladeleistung der Wallbox, sofern ein passender
  Sensor konfiguriert ist.

Die Verbindungslinien zwischen den Kacheln visualisieren die
Energiebeziehungen. Ihre Position wird an die tatsächliche Anordnung der
Kacheln angepasst. Die Kacheln zeigen je nach Messwert und Betriebszustand
unterschiedliche farbliche Hervorhebungen. Die Farben sind eine
Statushilfe; für die genaue Interpretation ist weiterhin der angezeigte
Wert und die Vorzeichenkonvention des Sensors maßgeblich.

### Aktuelle Leistungsverteilung

Unter dem Energiefluss zeigt **Aktuelle Leistungsverteilung** den
Hausverbrauch als 100-Prozent-Balken. Farbige Segmente und Verbindungslinien
ordnen die von Home Assistant erkannten Leistungssensoren ihren Anteilen zu.
Das Widget aktualisiert seine Werte einmal pro Minute.
Angezeigt werden alle verfügbaren `sensor.*`-Entitäten mit der Geräteklasse
Leistung oder einer Einheit in W bzw. kW, die aktuell mehr als 0 W melden,
unabhängig davon, ob sie unter **Leistungssensoren** zur Anzeige ausgewählt
wurden. Werte bis einschließlich 5 W werden als **Niedrigverbraucher**
zusammengefasst. Ein Hover-Tooltip listet die enthaltenen Sensoren mit ihren
Werten auf; bei einzeln gezeigten Verbrauchern zeigt er ebenfalls den
Namen und Wattwert. Die Segmentbeschriftungen zeigen die aktuelle Leistung
in Watt statt Prozentwerten; **Nicht erfasst** zeigt die nicht zugeordnete
Leistung in Watt und wird grau markiert. Welche Leistungssensoren
berücksichtigt werden, kannst du
unter **Einstellungen → Energie → Aktuelle Leistungsverteilung** auswählen.
Überschreiten die addierten Sensorwerte den Hausverbrauch, werden die
Sensoranteile auf 100 Prozent normiert; bei 0 W oder nicht verfügbarem
Hausverbrauch werden sie ebenfalls untereinander normiert. Bei vielen
Sensoren lässt sich die Grafik horizontal scrollen.

### Leistungssensoren

Unterhalb des Energieflusses befindet sich der Abschnitt
**Leistungssensoren**. Dort werden die zusätzlich ausgewählten
Verbraucher bzw. Geräte als kompakte Kacheln angezeigt.

- Der Kacheltitel bezeichnet das Gerät oder den individuell vergebenen
  Namen.
- Der Wert zeigt die aktuell gemessene Leistung, üblicherweise in Watt.
- Ein gelb hervorgehobenes Blitzsymbol kennzeichnet einen aktiven bzw.
  positiven Leistungswert.
- Ein Klick auf eine unterstützte Sensor- oder Gerätefläche öffnet den
  Home-Assistant-Detaildialog, sofern keine eigene Aktion hinterlegt ist.

Welche Sensoren hier erscheinen, legst du unter
**Einstellungen → Energie → Zusätzliche Leistungssensoren** fest:

1. Suche den gewünschten Sensor in der Liste. Die Suchfunktion hilft,
   lange Listen einzugrenzen.
2. Aktiviere **Anzeigen**.
3. Trage bei Bedarf einen eigenen Kacheltitel ein. Bleibt das Titelfeld
   leer, wird der ermittelte Gerätename verwendet.

### Zusammenfassung

Im unteren Abschnitt **Zusammenfassung** werden Energie- und
Verbrauchswerte als Kacheln zusammengefasst. Dazu gehören:

- **Solarerzeugung:** erzeugte elektrische Energie.
- **Hausverbrauch:** insgesamt verbrauchte Energie.
- **Netzbezug:** aus dem öffentlichen Netz bezogene Energie.
- **Batterie:** je nach verfügbaren Statistiken erfasste Energie.
- **Autarkie:** angezeigter Autarkiewert in Prozent.
- **Wallbox:** Energie- bzw. Ladeverbrauch, sofern dafür geeignete
  Statistikdaten vorliegen.

Über das Auswahlfeld rechts oberhalb der Kacheln wird der Zeitraum
festgelegt: **Aktuell**, **Tag**, **Monat** oder **Jahr**. Die Kacheln
werden passend zum gewählten Zeitraum aktualisiert. Wenn für eine
Kennzahl keine geeignete Statistik verfügbar ist, kann statt eines
Wertes ein Hinweis wie **Keine Statistik** erscheinen.

### Energiequellen zuordnen

Öffne **Einstellungen → Energie**. Dort kannst du -- sofern passende
Sensoren vorhanden sind -- folgende Rollen zuordnen:

| Einstellung | Erwarteter Messwert |
| --- | --- |
| **Solar** | Aktuelle Solar-/PV-Leistung |
| **Netz** | Aktuelle Netzbezugs- bzw. Einspeiseleistung |
| **Hausverbrauch** | Aktuelle Leistung des Hausverbrauchs |
| **Batterie-Leistung** | Aktuelle Lade- bzw. Entladeleistung |
| **Wallbox** | Aktuelle Ladeleistung der Wallbox |
| **Batterie-Ladestand** | Ladezustand, üblicherweise in Prozent |

Die Auswahlmöglichkeiten werden aus den verfügbaren Sensoren ermittelt.
Für Leistungsrollen werden erkannte Leistungssensoren angeboten; für den
Batterie-Ladestand werden passende Prozent- bzw. Batterie-Sensoren
berücksichtigt.

Das Energieflussdiagramm verwendet thematische Hintergründe für Solar
(`energy-solar.webp`), Netz (`energy-grid.webp`), Hausverbrauch
(`energy-house.webp`), Batterie (`energy-battery.webp`) und Wallbox
(`energy-wallbox.webp`). Zusätzlich zeigen die Kacheln dekorative
Illustrationen.

### Vorzeichenrichtung

Die Richtung von Netz- und Batterieleistung wird anhand des Vorzeichens
des ausgewählten Sensors bestimmt. Wenn Bezug/Einspeisung oder
Laden/Entladen in der Darstellung vertauscht sind, aktiviere beim
betreffenden Sensor **Vorzeichen umkehren**.

Prüfe vor der Umkehr, welche Vorzeichenkonvention deine Integration
verwendet. Die Karte kann eine abweichende Sensor-Konvention nicht
automatisch für jede Integration erkennen.

### Hinweise zu Messwerten und Statistiken

- Leistungswerte beschreiben die momentane Leistung und werden
  typischerweise in W oder kW angezeigt.
- Energiewerte beschreiben eine über einen Zeitraum aufsummierte Menge
  und werden typischerweise in kWh angezeigt. Leistung (W) und Energie
  (kWh) sind unterschiedliche Messgrößen und nicht direkt vergleichbar.
- Historische Summen hängen davon ab, dass Home Assistant für die
  verwendeten Sensoren geeignete Langzeitstatistiken bereitstellt.
- Die Energiezuordnung dieser Karte wird in ihren eigenen Einstellungen
  verwaltet. Sie wird nicht automatisch aus dem
  Home-Assistant-Energie-Dashboard übernommen.
- Wenn ein Sensor fehlt, nicht angeboten wird oder unplausible Werte
  liefert, prüfe zunächst dessen Verfügbarkeit, Einheit, Geräteklasse
  und Statistik-Konfiguration in Home Assistant.

## Fahrzeuge

Die Seite **Fahrzeuge** bündelt ausgewählte Fahrzeugdaten in einer eigenen
Übersicht. Die Werte werden live aus den in Home Assistant vorhandenen
Entitäten gelesen. Welche Informationen erscheinen, hängt deshalb von der
Fahrzeugintegration und den verfügbaren Sensoren ab.

### Kopfbereich „Deine Fahrzeuge“

Der große Kopfbereich kennzeichnet die Mobilitätsseite und zeigt das
Fahrzeugmotiv. Die Statushinweise darunter geben einen Überblick über die
Anzahl der eingebundenen Fahrzeuge und den Live-Status der Seite. Die
konkreten Fahrzeugdaten werden in den Fahrzeugkarten darunter angezeigt.

### Fahrzeug hinzufügen und entfernen

1. Öffne **Fahrzeuge** in der linken Seitenleiste.
2. Klicke neben der Überschrift **Fuhrpark** auf **+**.
3. Wähle im Auswahlfenster ein passendes Home-Assistant-Gerät aus. Die
   Karte übernimmt das ausgewählte Gerät in den Fuhrpark.
4. Zum Entfernen eines Fahrzeugs verwendest du das **Minus-Symbol** an
   der entsprechenden Fahrzeugkarte. Dadurch wird es aus der Smart-Home-
   Pro-Übersicht entfernt; das Gerät und seine Entitäten bleiben in
   Home Assistant bestehen.

### Fahrzeugkarte und Statuswerte

Jedes hinzugefügte Fahrzeug erhält eine eigene Karte. Der Fahrzeugname
und das Fahrzeugsymbol stehen im oberen Bereich. Je nach verfügbaren
Entitäten werden darunter erkannte Werte in einzelnen Feldern dargestellt:

| Anzeige | Bedeutung |
| --- | --- |
| **Reichweite** | Vom Fahrzeug gemeldete verbleibende Reichweite, üblicherweise in km. |
| **Akku** | Gemeldeter Ladezustand der Antriebsbatterie, üblicherweise in Prozent. |
| **Kilometerstand** | Vom Fahrzeug bzw. der Integration gemeldeter Gesamtkilometerstand. |
| **Zentralverriegelung** | Status der fahrzeugweiten Verriegelung, sofern eine passende Entität vorhanden ist. |

Nicht jedes Fahrzeug stellt alle Werte bereit. Fehlt ein Feld oder wird
kein Wert angezeigt, prüfe die zugehörigen Entitäten und deren Zustände
in Home Assistant. Smart Home Pro kann nur Daten anzeigen, die die
Integration tatsächlich liefert.

### Alle Entitäten anzeigen

Über **Alle Entitäten anzeigen** öffnest du die Liste der Entitäten, die
dem ausgewählten Fahrzeuggerät zugeordnet sind. Diese Ansicht hilft
beim Prüfen, welche Sensoren und Statusinformationen Home Assistant für
das Fahrzeug bereitstellt. Ein Klick auf eine unterstützte Entität kann
den zugehörigen Home-Assistant-Detaildialog öffnen.

### Hinweise zur Datenaktualität

Die Fahrzeugkarte übernimmt Zustände aus Home Assistant. Die Aktualität
hängt daher von der jeweiligen Fahrzeug-Integration, deren
Aktualisierungsintervall und der Erreichbarkeit des Fahrzeugs bzw. des
Anbieterdienstes ab. Ein unveränderter Wert bedeutet nicht automatisch,
dass Smart Home Pro einen Fehler hat; möglicherweise wurde von der
Integration noch kein neuer Zustand geliefert.


## Einstellungen

Die Dashboard-Einstellungen erreichst du über das **Zahnrad-Symbol** rechts
in der Kopfzeile. Die Einstellungsseite ist in vier Register gegliedert:
**Allgemein**, **Geräte ausblenden**, **Bedienung** und **Energie**.
Wähle das gewünschte Register über die Leiste direkt unter der Überschrift.
Die markierte Registerkarte ist farbig hervorgehoben.

### Allgemein

Im Register **Allgemein** werden grundlegende Darstellung und zentrale
Kopfzeilenfunktionen eingerichtet.

- **Kompakte Karten:** Verringert den Abstand zwischen den Geräten und
  macht die Darstellung dichter.
- **Ein-/Ausschalt-Button in der Kopfzeile:** Wähle die Lichter, Schalter
  oder `input_boolean`-Entitäten aus, die gemeinsam geschaltet werden
  sollen. Über das Suchfeld kannst du die Geräteliste filtern. Der Button
  in der Kopfzeile leuchtet gelb, wenn mindestens ein ausgewähltes Gerät
  eingeschaltet ist. Ein Klick schaltet die ausgewählten und freigegebenen
  Geräte gemeinsam ein oder aus. Im Register **Bedienung** gesperrte
  Geräte werden übersprungen.
- **Automatische Erkennung / Register neu laden:** Liest Bereiche, Geräte
  und Entitätszuordnungen erneut aus Home Assistant ein. Verwende die
  Funktion, wenn neue Geräte oder Zuordnungen in Smart Home Pro noch
  nicht erscheinen.
- **Wetter- und Warnquellen:** Wähle die Wetter-Entität für Anzeige und
  Vorhersage sowie einen NINA-Warnsensor. Die Anzeige hängt davon ab,
  welche Integrationen und Daten Home Assistant bereitstellt.
- **Internetgeschwindigkeit:** Wähle den Sensor für die Download-
  Geschwindigkeit. Der Messwert erscheint in der Kopfzeile und wird bei
  Sensorupdates aktualisiert; unterstützte Einheiten werden in Mbit/s
  umgerechnet.

#### Raumkacheln

In der Liste **Raumkacheln** kannst du Räume suchen und für jeden Raum
separat Titel und Sichtbarkeit festlegen. Ein leerer Titel verwendet den
ursprünglichen Bereichsnamen. Mit **Ausblenden** entfernst du eine
Raumkachel aus der Übersicht; der Raum bleibt über die Seitenleiste
erreichbar.

Unter **Übersichts- und Zusammenfassungskacheln** kannst du für jede der
vier Übersichtskacheln (Klima, Licht, Schalter, Türen & Fenster) und jede
der sechs Energie-Zusammenfassungskacheln (Solarerzeugung, Hausverbrauch,
Netzbezug, Batterie, Autarkie, Wallbox) ein eigenes Hintergrundbild
hochladen. Unterstützt werden JPG, PNG und WebP bis 12 MB. Die Bilder
werden verkleinert und im Home-Assistant-Benutzerkonto gespeichert; mit
**Standardbild verwenden** stellst du das jeweilige Motiv zurück.

### Geräte ausblenden

Dieses Register steuert, welche Geräte und Entitäten in Smart Home Pro
angezeigt werden. Räume und Geräte lassen sich über die Pfeile auf- und
zuklappen. Das Suchfeld filtert die Liste nach Raum, Gerät oder Entität.
Die Anzeige nennt außerdem, wie viele Entitäten insgesamt vorhanden und
wie viele aktuell ausgeblendet sind.

- Wähle einzelne Entitäten aus, um sie auszublenden bzw. wieder
  einzublenden.
- Das Ausblenden eines Geräts wählt alle zugehörigen Entitäten aus.
- **Alle wieder einblenden** setzt die Ausblend-Auswahl zurück.

Das Ausblenden wirkt ausschließlich in Smart Home Pro. Geräte und
Entitäten werden in Home Assistant weder gelöscht noch verändert.

### Bedienung

Im Register **Bedienung von Lichtern und Schaltern** legst du fest, welche
Geräte sich über Smart Home Pro schalten lassen. Die scrollbare Liste zeigt,
wie viele Geräte aktuell freigegeben sind. **Alle auswählen** erlaubt die
Bedienung für alle gelisteten Geräte; **Auswahl leeren** sperrt sie für alle.
Die Checkbox rechts aktiviert oder sperrt die Bedienung:

- **Aktiviert:** Schaltflächen und Schnellbedienung sind verfügbar.
- **Deaktiviert:** Das Gerät bleibt sichtbar, seine Bedienelemente sind
  jedoch ausgegraut bzw. gesperrt.

Diese Einschränkung gilt innerhalb der Karte und ersetzt nicht die
Benutzer- und Rechteverwaltung von Home Assistant.

### Energie

Im Register **Energie** ordnest du die Sensoren den Rollen des
Energieflusses zu:

| Einstellung | Zweck |
| --- | --- |
| **Solar** | Aktuelle Solar- bzw. PV-Leistung |
| **Netz** | Netzbezug bzw. Einspeiseleistung |
| **Hausverbrauch** | Aktuelle Leistung des Hauses |
| **Batterie-Leistung** | Lade- bzw. Entladeleistung |
| **Wallbox** | Aktuelle Ladeleistung der Wallbox |
| **Batterie-Ladestand** | Ladezustand des Speichers, üblicherweise in Prozent |

Bei den Leistungsrollen kannst du zusätzlich **Vorzeichen umkehren**
aktivieren. Nutze diese Option, wenn die Integration Bezug/Einspeisung
oder Laden/Entladen mit umgekehrtem Vorzeichen liefert. Prüfe die
Vorzeichenkonvention des Sensors, bevor du die Option änderst.

Unter **Zusätzliche Leistungssensoren** kannst du weitere erkannte
Leistungssensoren für die Energieseite aktivieren. Mit **Anzeigen** wird
der Sensor als Kachel eingeblendet. Das Textfeld daneben ermöglicht
einen eigenen Kacheltitel; bleibt es leer, wird der ermittelte Gerätename
verwendet. Die Liste ist scrollbar und zeigt, wie viele Sensoren aktuell
eingeblendet sind. **Alle auswählen** und **Auswahl leeren** ändern die
Auswahl gesammelt.

In jeder eingeblendeten Leistungssensor-Kachel werden zwei Werte gezeigt:
die **aktuelle Leistung** (W bzw. kW) und ein Badge mit dem
bisherigen Tagesverbrauch (kWh). Der Tagesverbrauch wird aus den in
Home Assistant aufgezeichneten Langzeitstatistiken des Leistungssensors
berechnet. Dafür muss der Sensor für Statistiken geeignet sein und
Home Assistant entsprechende Statistikdaten bereitstellen. Direkt nach
dem Laden kann zunächst **Lade …** erscheinen; fehlen geeignete Daten,
wird **Keine Statistik** bzw. **– kWh** angezeigt. Die Statistik wird
periodisch zwischengespeichert und nach dem Laden der Daten aktualisiert.

### Speichern und Synchronisieren

Die persönlichen Einstellungen werden im Home-Assistant-Benutzerspeicher
abgelegt und zusätzlich lokal zwischengespeichert. Dadurch stehen sie
bei verfügbarer Synchronisierung auch in anderen Sitzungen desselben
Home-Assistant-Benutzers zur Verfügung. Die lokale Kopie dient als
Rückfalloption. Nach Änderungen solltest du kurz warten, bis die
Speicherung abgeschlossen ist, bevor du die Seite wechselst oder den
Browser schließt.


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

- Das Widget **Leistungssensoren** besitzt eine eigene Zeitraum-Auswahl
  (**Tag**, **Monat** oder **Jahr**). Sie steuert den in kWh angezeigten
  Verbrauch jeder Leistungssensor-Kachel unabhängig von der Zusammenfassung.
- Die Verbrauchswerte werden anhand der von Home Assistant bereitgestellten
  Langzeitstatistiken des jeweiligen Leistungssensors berechnet.
- Während Statistiken geladen werden, erscheint ein Ladehinweis; wenn keine
  geeigneten Daten vorhanden sind, wird dies entsprechend angezeigt.
- Die Energie-Zusammenfassung bietet ebenfalls die Zeiträume **Tag**,
  **Monat** und **Jahr**. Die Auswahl **Aktuell** wurde entfernt.
- Die Anzeige der Internetgeschwindigkeit in der Kopfzeile wurde
  optisch vereinfacht: Rahmen, Hintergrundfläche und Schatten wurden
  entfernt. Symbol und Messwert bleiben erhalten.
- Die Darstellung fügt sich dadurch dezenter in die Kopfzeile ein.
- Für die Übersichtskacheln **Klima**, **Licht**, **Schalter** sowie
  **Türen & Fenster** können eigene Hintergrundbilder festgelegt werden.
- Auch die Kacheln der Energie-Zusammenfassung (**Solar**, **Netz**,
  **Hausverbrauch**, **Batterie**, **Wallbox** und **Autarkie**) unterstützen
  eigene Hintergründe.
- Hintergrundbilder für Raum-, Übersichts- und Zusammenfassungskacheln
  lassen sich in den Einstellungen über einen Medienbrowser aus vorhandenen
  Bilddateien im Home-Assistant-Medienordner auswählen.
- Der Dialog unterstützt die Navigation durch Unterordner. Die Auswahl wird
  als Home-Assistant-Medienreferenz in den Karteneinstellungen gespeichert;
  Datei-Uploads und manuelle Bildpfade sind nicht mehr nötig.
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
- Die Einstellungsoptionen für eigene Hintergründe der Raumkacheln wurden
  entfernt.
- Die Verbindungslinien im Energieflussdiagramm werden passend zu den
  Kachelpositionen und der verfügbaren Größe dynamisch ausgerichtet.
- Die Fahrzeugübersicht erhält einen gestalteten Kopfbereich und
  Fahrzeugkarten mit thematischem Hintergrundmotiv.
- Die aktuellen Leistungswerte im Energieflussdiagramm sind größer
  dargestellt und dadurch leichter lesbar. Auf schmalen Displays wird
  die Schriftgröße angepasst.
- Die Energieseite zeigt unter dem Energiefluss die **Aktuelle
  Leistungsverteilung** als abgerundeten 100-Prozent-Balken mit farbigen
  Sensorsegmenten, Namen und Verbindungslinien. In den Energieeinstellungen
  lassen sich die berücksichtigten Sensoren auswählen; beim ersten Aufruf
  sind alle erkannten Leistungssensoren ausgewählt. Das Widget aktualisiert
  sich einmal pro Minute. Sensoren ohne aktuellen positiven Leistungswert
  bleiben ausgeblendet.
- Sensoren mit einem positiven Messwert bis einschließlich 5 W werden als
  **Niedrigverbraucher** zusammengefasst. Hover-Tooltips zeigen für diese
  Gruppe alle Namen und Wattwerte sowie für einzelne Segmente den jeweiligen
  Namen und Wattwert. Die Balkenbeschriftungen zeigen Leistungswerte in Watt;
  nicht erfasster Verbrauch wird grau dargestellt.
- Bei offenen, im Übersichts-Widget sichtbaren Türen oder Fenstern erscheint ein rotes Kopfzeilen-Badge; ein Klick zeigt ausschließlich diese offenen Kontakte.
- Die Eingabe eigener Raum- und Leistungssensor-Titel behält den Fokus während Home-Assistant-Zustandsupdates.
- Energiefluss-Kacheln verwenden thematische Hintergrundbilder und dekorative SVG-Illustrationen; der Akkustand wird groß mit Füllbalken angezeigt und bei Zustandsupdates live aktualisiert.
- Der Power-Button in der Kopfzeile schaltet ausgewählte, freigegebene Lichter, Schalter und `input_boolean`-Entitäten gemeinsam ein oder aus und leuchtet bei aktivem Gerät gelb.
- Das Wetter-Popup zeigt für aktive NINA-Warnungen deren Überschriften und betroffene Regionen an.
- Raum-Popups zeigen zugeordnete Kameras mit regelmäßig aktualisierten Livebild-Vorschauen; verfügbare Widgets lassen sich pro Raum über „Anordnen“ verschieben. Die Reihenfolge wird lokal gespeichert.
- Raumkacheln zeigen zugeordnete offene Türen und Fenster gelb hervorgehoben sowie die verfügbare Raumtemperatur; Klimagerätewerte werden vor einem Mittelwert der Temperatursensoren bevorzugt.
- Titel und Sichtbarkeit der einzelnen Raumkacheln werden gemeinsam im
  Bereich **Allgemein → Raumkacheln** konfiguriert.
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
