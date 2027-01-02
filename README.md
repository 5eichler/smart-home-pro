# Smart Home Pro -- Benutzerhandbuch

**Version 3.1.41**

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
-   Für Energiefluss und Leistungsverteilung Leistungssensoren (W oder kW). Für
    Energieverteilungen zusätzlich Energiesensoren (Wh, kWh oder MWh) mit
    von Home Assistant erfassten Langzeitstatistiken.
-   Für die Tages-Energie der Räume und das Diagramm **Energieverteilung**
    Energiesensoren (Wh, kWh oder MWh) mit Langzeitstatistik.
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

### Variante B: Installation über HACS

Wenn das Projekt als HACS-kompatibles GitHub-Repository eingebunden ist:

1.  Füge das Repository in HACS als benutzerdefiniertes Repository vom
    Typ **Dashboard** hinzu, falls es nicht bereits verfügbar ist.
2.  Installiere bzw. aktualisiere **Smart Home Pro** über HACS.
3.  Prüfe, dass HACS sowohl `smart-home-pro.js` als auch den Ordner
    `smart-home-pro-assets` im selben Projektverzeichnis bereitstellt.
4.  Registriere -- falls HACS die Ressource nicht automatisch angelegt
    hat -- folgende Ressource mit dem Typ **JavaScript-Modul**:

    ``` text
    /hacsfiles/smart-home-pro/smart-home-pro.js
    ```

5.  Aktualisiere das Dashboard. Wenn noch die alte Version erscheint,
    leere den Browser-Cache oder führe einen erzwungenen Neuladevorgang
    aus.

Die Karte ermittelt den Asset-Ordner relativ zur geladenen
JavaScript-Datei. Deshalb müssen JavaScript-Datei und
`smart-home-pro-assets`-Ordner nebeneinander liegen. Bei abweichendem
Repository- oder Installationsnamen muss die Ressourcen-URL entsprechend
angepasst werden. Die installierte Version steht am unteren Rand der
Karte.

### Kartenkonfiguration

| Option | Bedeutung |
| --- | --- |
| `title` | Titel in der Kopfzeile (Standard: `Smart Home Pro`). |
| `weather_entity` | Optionale Wetter-Entität. Eine Auswahl in den Einstellungen hat Vorrang. |

Trage diese Optionen im YAML-Editor ein. Der visuelle Karteneditor zeigt
in dieser Version keine Eingabefelder an.

## Erste Schritte

1.  Weise deine Geräte in Home Assistant den passenden **Bereichen** zu.
    Die Karte verwendet diese Zuordnung für Raumkacheln und Raumseiten.
2.  Öffne das Dashboard mit Smart Home Pro.
3.  Falls Bereiche oder Geräte fehlen, wähle in der Kopfzeile
    **Aktualisieren**. Alternativ findest du unter **Einstellungen →
    Allgemein → Automatische Erkennung** die Funktion
    **Register neu laden**.
4.  Öffne die Einstellungen und wähle die Energie-Entitäten sowie
    gegebenenfalls Wetter-, NINA- und Internetgeschwindigkeits-Sensor aus.

Entitäten ohne Bereich erscheinen unter **Einstellungen → Geräte
ausblenden** in der Gruppe **Nicht zugewiesen**.

## Dashboard und allgemeine Bedienung

Die Oberfläche besteht aus Kopfzeile, linker Navigation und
Inhaltsbereich. Die Übersicht ist der zentrale Einstieg.

### Kopfzeile

| Symbol / Anzeige | Funktion |
|---|---|
| **Haus-Symbol und Titel** | Zeigt Logo und Kartentitel. Zur Übersicht gelangst du über die Navigation. |
| **Aktualisieren (Kreispfeil)** | Lädt Bereiche, Geräte und Entitäten sowie Wetter-, Warn- und Kalenderdaten neu. Die Einstellungen bleiben erhalten. |
| **Power-Button** | Schaltet die in den Einstellungen ausgewählten und freigegebenen Lichter, Schalter und `input_boolean`-Entitäten gemeinsam. Ist mindestens eines davon eingeschaltet, schaltet ein Klick alle aus, andernfalls alle ein. Er leuchtet gelb, solange ein ausgewähltes Gerät eingeschaltet ist. |
| **Warn-Symbol (Türen/Fenster)** | Wird mit einer Zahl hervorgehoben, wenn Türen oder Fenster offen sind. Ein Klick zeigt ausschließlich die offenen Kontakte. Ausgeblendete Entitäten zählen nicht mit. |
| **Internetgeschwindigkeit** | Messwert des ausgewählten Download-Sensors, umgerechnet in Mbit/s. Ein Klick öffnet den nativen Home-Assistant-Detaildialog des Sensors. |
| **Wetter** | Wetterzustand und Temperatur. Ein Klick öffnet das erweiterte Wetter-Popup mit stündlicher Vorhersage, Tagesausblick, Wind, Regenwahrscheinlichkeit, Luftfeuchtigkeit und Luftdruck sowie NINA-Warnungen. Bei einer aktiven Warnung ist die Anzeige hervorgehoben. |
| **Uhrzeit** | Öffnet das Uhrzeit-Popup. |
| **Datum** | Öffnet die Kalendertermine (bis zu 20 Termine der nächsten 14 Tage). Bei einem Termin heute oder morgen ist die Anzeige hervorgehoben. |
| **Zahnrad** | Öffnet die Einstellungen. |
| **Vollbild-Symbol** | Schaltet den Vollbildmodus ein oder aus (auch mit `Esc` beenden). |

Ein fehlender Wert bedeutet nicht automatisch, dass die Karte defekt
ist; prüfe zunächst die zugehörige Entität in Home Assistant.

### Linke Navigation

- **Einklappen / Ausklappen:** Verkleinert bzw. vergrößert die
  Navigation. Der Zustand wird gespeichert.
- **Übersicht:** Status- und Raumkacheln.
- **Energie:** Energiefluss, Leistungsverteilung, Energieverteilung und
  Zusammenfassung.
- **Fahrzeuge:** Ausgewählte Fahrzeuggeräte und deren Werte.
- **Räume:** Jeder Eintrag öffnet die Raumseite des Bereichs. Die Zahl
  ist die Anzahl der sichtbaren Entitäten.
- **Einstellungen:** Am unteren Ende der Navigation.

Ausgeblendete Raumkacheln bleiben über die Raum-Navigation erreichbar.
Das Ausblenden entfernt nichts aus Home Assistant.

### Übersichtsseite

**Statuskacheln**

- **Klima:** Niedrigste und höchste aktuelle Temperatur der
  `climate`-Entitäten. Hervorgehoben, wenn mindestens eine nicht
  ausgeschaltet ist.
- **Licht:** Eingeschaltete und insgesamt erkannte Lichter.
- **Schalter:** Eingeschaltete und insgesamt erkannte Schalter.
- **Türen & Fenster:** Offene und insgesamt erkannte Kontakte.

Als Kontakt gilt ein `binary_sensor` mit der Geräteklasse `door`,
`window` oder `opening` oder mit „Tür“, „Fenster“, „door“ bzw. „window“
in ID oder Name.

Ein Klick auf eine Statuskachel öffnet das passende Popup. Darin lässt
sich die Liste **Alle Geräte** aufklappen und jede Entität ein- oder
ausblenden.

**Raumkacheln**

Für jeden sichtbaren Bereich gibt es eine Kachel. Je nach vorhandenen
Entitäten zeigt sie:

- **Raumname und Symbol**
- **Statussymbole** für eingeschaltete Lichter, eingeschaltete Schalter
  und offene Türen oder Fenster
- **Leistung (W):** Summe der Leistungssensoren, nur bei positivem Wert
- **Tages-Energie (kWh):** aus den Statistiken der Energiesensoren, nur
  bei positivem Wert. Leistungssensoren werden nicht ersatzweise
  hochgerechnet.
- **Temperatur (°C):** Wert des ersten Klimageräts mit
  Temperaturangabe, sonst der Mittelwert der Sensoren mit der
  Geräteklasse Temperatur

Ein Klick auf Leistung, Energie oder Temperatur öffnet den
Home-Assistant-Detaildialog. Ein Klick auf den Rest der Kachel öffnet
das Raum-Popup.

**Reihenfolge ändern:** Raumkacheln lassen sich per Ziehen und Ablegen
umsortieren. Die Reihenfolge wird gespeichert.

### Geräte bedienen

- Lichter, Schalter und `input_boolean` lassen sich ein- und
  ausschalten, sofern sie im Register **Bedienung** freigegeben sind.
  Gesperrte Geräte bleiben sichtbar, der Schalter ist deaktiviert.
- Klimageräte (`climate`) besitzen ein Wählrad, **−**/**+** in
  0,5-Grad-Schritten, die Modusauswahl und **Aus**.
- Luftbefeuchter (`humidifier`) und Ventilatoren (`fan`) erscheinen unter
  **Heizung**, lassen sich in dieser Version aber nicht über die Karte
  schalten.
- Ein Klick auf eine unterstützte Geräte- oder Sensorfläche öffnet den
  Home-Assistant-Detaildialog.
- Popups schließt du über das Schließen-Symbol.

## Räume und Raum-Popups

Die **Raumseite** (über die Navigation) und das **Raum-Popup** (über die
Raumkachel) zeigen die Geräte eines Bereichs. Die Reihenfolge der
Abschnitte ist fest vorgegeben:

| Raumseite | Raum-Popup |
| --- | --- |
| Kamera | Kamera |
| Heizung und Rollladensteuerung (nebeneinander) | Heizung und Rollladensteuerung (nebeneinander) |
| Licht und Schalter (nebeneinander) | Licht und Schalter (nebeneinander) |
| Leistung & Energie | Fenster und Türen |
| Fenster und Türen | Leistung & Energie |
| Weitere Geräte | Alle Geräte |

Auf schmalen Displays stehen Licht und Schalter untereinander.

- **Kategoriefilter (Raumseite):** Über die Schaltflächen oben lässt sich
  die Ansicht auf eine Gerätekategorie einschränken; **Alle** zeigt
  wieder alles.
- **Rollladensteuerung:** `cover`-Entitäten werden in einem eigenen
  Bereich rechts neben der Heizungssteuerung angezeigt. Jede Rollladen-Kachel
  besitzt eine grafisch hervorgehobene Statusanzeige, den Raumnamen bzw.
  Entitätsnamen, die aktuelle Öffnungsposition in Prozent und – sofern
  `current_position` bereitgestellt wird – einen Positionsregler von 0 bis
  100 %. Die drei großen Bedienelemente **Öffnen**, **Stopp** und
  **Schließen** rufen die entsprechenden Home-Assistant-Dienste auf.
  Der Positionsregler übermittelt die gewählte Position über
  `cover.set_cover_position`. Ist keine Position verfügbar, bleibt die
  Bedienung über Öffnen, Stopp und Schließen möglich; der Regler wird dann
  nicht angezeigt.
- **Weitere Geräte (Raumseite):** Übrige Entitäten, nach Gerät gruppiert,
  z. B. Medien und Sensoren.
- **Kopfzeile des Popups:** Summe der aktuellen Leistung und Summe der
  Zählerstände aller Energiesensoren (nicht der Tagesverbrauch).
- **Leistung & Energie:** Aktuelle Leistung und Tages-Energie. Ohne
  passende Statistik erscheint **Keine Statistik** bzw. **– kWh**.
- **Alle Geräte (Popup):** Aufklappbare Liste mit Zuständen und
  Ein-/Ausblenden.
- **Kameras:** Eine Vorschau erscheint, wenn die Kamera ein
  `entity_picture` mit gleich-originiger HTTP(S)-Adresse unter `/api/`
  oder `/local/` liefert. Im geöffneten Popup wird sie alle 10 Sekunden
  aktualisiert.

> **Hinweis zur Schaltfläche „Anordnen“:** Im Raum-Popup lässt sich die
> Schaltfläche anklicken, die geänderte Reihenfolge wird in dieser
> Version jedoch nicht angewendet.

## Energie

**Leistungsverteilung:** Der Wert in der Mitte des Rings stammt aus dem aktuell in den Einstellungen unter **Leistungsquellen → Hausverbrauch** ausgewählten Leistungssensor (W/kW).

Die Energieseite zeigt von oben nach unten: **Energiefluss**, die beiden
nebeneinander angeordneten Diagramme **Leistungsverteilung** und
**Energieverteilung** sowie die **Zusammenfassung**.

### Energiefluss

- **Solar:** aktuelle PV-Leistung, Status **Aktiv/Inaktiv** und Verhältnis
  zum Hausverbrauch in Prozent.
- **Netz:** aktuelle Leistung, getrennt nach **Bezug** und
  **Einspeisung**.
- **Hausverbrauch:** aktuelle Leistung mit Anteilen **Solar** und
  **Netz**.
- **Batterie:** Leistung getrennt nach **Laden** und **Entladen** sowie
  **Akkustand** mit Füllbalken.
- **Wallbox:** aktuelle Ladeleistung.

Animierte Verbindungslinien zeigen die Flussrichtung. Die Rahmenfarben
bedeuten:

| Kachel | Farbe |
| --- | --- |
| Solar | Gelb bei Erzeugung |
| Netz | Grün bei Einspeisung, Rot bei Bezug |
| Hausverbrauch | Grün bei Solarüberschuss, Rot wenn der Verbrauch höher ist |
| Batterie | Grün beim Laden, Rot beim Entladen |
| Wallbox | Rot beim Laden |

### Vorzeichenrichtung

Die Karte erwartet folgende Vorzeichen:

| Sensor | Positiv | Negativ |
| --- | --- | --- |
| Netz | Bezug | Einspeisung |
| Batterie | Entladen | Laden |

Ist die Darstellung vertauscht, aktiviere unter **Einstellungen →
Energie** beim betreffenden Sensor **Vorzeichen umkehren**. Leistungswerte
werden ohne Minuszeichen angezeigt.

### Leistungsverteilung

Ein Ringdiagramm zeigt links die aktuelle Leistung der ausgewählten Geräte.
Rechts daneben steht eine scrollbare Liste mit den Gerätebezeichnungen und
den zugehörigen Anteilen bzw. Wattwerten. Die Verbindungslinien und
Beschriftungen rund um den Kreis wurden entfernt. In der Kreismitte steht
die Summe der erfassten Sensorleistung. Unter Ring und Geräteliste zeigt ein Diagramm den Verlauf der Haus-Gesamtleistung über den aktuellen Tag, nach Stunden aufgeteilt.

- **%** bzw. **Wert** wechselt zwischen Anteilen und Watt.
- Geräte mit einem Anteil bis einschließlich 2 % werden als **Weitere
  Verbraucher** zusammengefasst.
- Der Hausverbrauch wird nur als Bezugsgröße für den nicht einzeln
  erfassten Anteil verwendet, nicht als zusätzliches Gerät gezählt.
- Das Widget aktualisiert sich einmal pro Minute. Der Leistungsverlauf darunter zeigt die durchschnittliche Hausleistung je Stunde des aktuellen Tages (W).

### Energieverteilung

Ein Ringdiagramm zeigt links die Verbrauchswerte der einzeln ausgewählten
Geräte für **Tag** (heute), **Monat** (laufender Monat) oder **Jahr**
(laufendes Jahr). Rechts daneben steht eine scrollbare Liste mit denselben
ausgewählten Geräten wie in der **Leistungsverteilung**. Geräte bleiben
auch dann in der Liste, wenn kein Energiesensor oder für den gewählten
Zeitraum kein von null abweichender Verbrauchswert vorhanden ist. Negative
Verbrauchsdifferenzen werden mit Vorzeichen angezeigt. Mehrere
Energiesensoren desselben Geräts werden zu einem Gerätewert addiert.

Die Berechnung des **Haus-Gesamtverbrauchs in der Kreismitte** ist vollständig
von der Berechnung der Geräteliste getrennt. Sie verwendet ausschließlich
den unter **Einstellungen → Energie → Leistungsquellen → Hausverbrauch**
ausgewählten Leistungssensor und integriert dessen `mean`-Langzeitstatistiken
für den gewählten Zeitraum in kWh. Die Statistikabfrage und Auswertung des
Haus-Gesamtverbrauchs erfolgen in eigenen Funktionen und einem eigenen Cache.
Fehler oder fehlende Statistikdaten einzelner Geräte beeinflussen daher
nicht die Berechnung des Werts in der Kreismitte.

Für **Tag** stammen die Einzelverbräuche aus exakt derselben Statistikroutine und demselben Cache wie die Tages-Energie der Raumkacheln. Für **Monat** und **Jahr** wird dieselbe kumulative Zählerdifferenz-Berechnung auf den jeweiligen Zeitraum angewendet. Die Geräteliste enthält ausschließlich einzeln ausgewählte Geräte. Die
Sammelzeilen **Weitere Verbraucher** und **Nicht einzeln erfasst** werden
nicht mehr angezeigt. **%** und **Wert** wechseln die Darstellung der
einzelnen Geräte; Zeitraum und Darstellungsmodus werden gespeichert.

Unter Ring und Geräteliste über die gesamte Widgetbreite zeigt das Verlaufsdiagramm den integrierten
Haus-Gesamtverbrauch: bei **Tag** stündlich, bei **Monat** nach Tagen und bei
**Jahr** nach Monaten.

### Weitere Informationen

Kacheln für **Solarerzeugung**, **Netzbezug**, **Autarkie** und
**Wallbox**, wählbar für **Tag**, **Monat** oder
**Jahr**. Grundlage sind die Statistiken der zugeordneten
Leistungssensoren. Die Autarkie ergibt sich aus Solarerzeugung geteilt
durch die Summe aus Solarerzeugung und Netzbezug.

Jede Kachel nennt zusätzlich den Wert von **Vortag**, **Vormonat** oder
**Vorjahr** und die prozentuale Veränderung. Verglichen wird der noch
laufende Zeitraum mit dem **vollständigen** vorherigen Zeitraum.

## Fahrzeuge

Die Seite **Fahrzeuge** zeigt unter **Fuhrpark** die ausgewählten
Fahrzeuge. Die Werte werden aus den in Home Assistant vorhandenen
Entitäten gelesen.

### Fahrzeug hinzufügen und entfernen

1. Öffne **Fahrzeuge** in der Navigation.
2. Klicke neben **Fuhrpark** auf **+**.
3. Wähle das Fahrzeuggerät aus. Die Liste enthält alle Geräte mit
   verfügbaren Entitäten; bei längeren Listen hilft das Suchfeld.
4. Zum Entfernen klickst du auf das **Minus-Symbol** der Fahrzeugkarte.
   Gerät und Entitäten bleiben in Home Assistant bestehen.

### Fahrzeugkarte und Statuswerte

| Anzeige | Erkannt an ID oder Name |
| --- | --- |
| **Reichweite** | `range`, `reichweite` |
| **Akku** | `battery`, `batterie`, `soc`, `akkustand` |
| **Kilometerstand** | `odometer`, `kilometer`, `mileage`, `laufleistung` |
| **Zentralverriegelung** | Schloss- bzw. Verriegelungs-Entität des ganzen Fahrzeugs; Anzeige **Geöffnet** oder **Geschlossen** |

Nicht jedes Fahrzeug stellt alle Werte bereit; fehlende Werte erscheinen
als **–**. Die Aktualität hängt von der Fahrzeug-Integration ab.

Ein Klick auf einen Wert öffnet den Home-Assistant-Detaildialog. **Alle
Entitäten anzeigen** listet sämtliche Entitäten des Geräts.

## Einstellungen

Die Einstellungen erreichst du über das **Zahnrad** oder den Eintrag am
Ende der Navigation. Es gibt vier Register: **Allgemein**, **Geräte
ausblenden**, **Bedienung** und **Energie**. Die einzelnen Blöcke lassen
sich auf- und zuklappen.

Auswahlfelder öffnen ein Popup; ab acht Einträgen enthält es ein
Suchfeld. Die Listen mit Kontrollkästchen haben kein Suchfeld.

### Allgemein

- **Darstellung → Kompakte Karten:** Weniger Abstand zwischen den Geräten.
- **Ein-/Ausschalt-Button in der Kopfzeile:** Auswahl von bis zu 100
  Lichtern, Schaltern und `input_boolean`-Entitäten. Gesperrte Geräte
  werden beim Schalten übersprungen.
- **Raumkacheln:** Je Raum ein eigener Titel und **Ausblenden**. Ein
  leerer Titel verwendet den Bereichsnamen.
- **Automatische Erkennung:** Zeigt den letzten Ladezeitpunkt und bietet
  **Register neu laden**.
- **Wetter und Warnungen:** Download-Geschwindigkeitssensor,
  Wetter-Entität (oder **Automatisch**) und NINA-Warnsensor.

### Geräte ausblenden

Räume und Geräte lassen sich auf- und zuklappen. Du kannst einzelne
Entitäten oder mit **Gerät ausblenden** ein ganzes Gerät ausblenden. Die
Anzahl der ausgeblendeten Entitäten wird angezeigt.

**Alle wieder einblenden** setzt alle ausgeblendeten Geräte und Entitäten
**sowie alle ausgeblendeten Raumkacheln** zurück.

### Bedienung

Lege je Licht und Schalter fest, ob die Karte schalten darf. **Alle
auswählen** gibt alle frei, **Auswahl leeren** sperrt alle. Die
Einschränkung gilt nur innerhalb der Karte und ersetzt nicht die
Rechteverwaltung von Home Assistant.

### Energie

| Block | Zweck |
| --- | --- |
| **Leistungsquellen** | Sensoren für **Solar**, **Netz**, **Hausverbrauch**, **Batterie-Leistung**, **Wallbox** und **Batterie-Ladestand** zuordnen, bei Bedarf mit **Vorzeichen umkehren** |

| **Geräte für Leistungsverteilung und Energieverteilung** | Eine gemeinsame Geräteliste für beide Diagramme. Jedes Gerät erscheint einmal, auch wenn es mehrere Leistungs- oder Energiesensoren besitzt. |

Für die Energieverteilung wird der Haus-Gesamtverbrauch passend zum gewählten Zeitraum verwendet: **Tages-Hausverbrauch** für Tag, **Monats-Hausverbrauch** für Monat und **Jahres-Hausverbrauch** für Jahr. Die Differenz zum Verbrauch der einzeln dargestellten Geräte wird als **Nicht einzeln erfasst** angezeigt. Ist für den jeweiligen Zeitraum kein eigener Sensor ausgewählt, verwendet die Karte den **Overall-Hausverbrauch** als kumulativen Zählerstand; dieser ist dann nur eine Gesamtzähler-Bezugsgröße und kein Zeitraum-Delta. Die Tages-, Monats- und Jahres-Sensoren benötigen passende Langzeitstatistiken in Home Assistant.

Die gemeinsame Geräteliste bietet **Alle auswählen** und **Auswahl leeren**.
Ein ausgewähltes Gerät wird in der Leistungsverteilung verwendet, wenn es
mindestens einen Leistungssensor (W/kW) besitzt, und in der
Energieverteilung, wenn es mindestens einen Energiesensor (Wh/kWh/MWh)
besitzt. Geräte ohne den jeweils benötigten Sensortyp werden im
entsprechenden Diagramm automatisch ausgelassen. Ausgeblendete Geräte und
Entitäten werden nicht angeboten. Die Zuordnung der Leistungsquellen wird
weiterhin separat gepflegt und nicht aus dem Home-Assistant-Energie-Dashboard
übernommen.

## Speicherung und Datenschutz

Smart Home Pro speichert die Einstellungen im
Home-Assistant-Benutzerspeicher und zusätzlich im `localStorage` des
Browsers. So stehen sie auf allen Geräten mit demselben
Home-Assistant-Benutzer zur Verfügung. Es wird dafür kein externer Dienst
verwendet.

Dazu gehören beispielsweise:

-   Reihenfolge der Raumkacheln
-   ausgeblendete Räume, Geräte und Entitäten
-   Energiequellen, Vorzeichenoptionen und Sensorauswahlen
-   Zeiträume der Energieanzeigen
-   ausgewählte Fahrzeuge
-   eigene Raum- und Sensortitel
-   Darstellungsoptionen

Beim ersten Start wird die lokale Kopie in den Benutzerspeicher
übernommen, falls dort noch nichts liegt; andernfalls wird die
synchronisierte Kopie lokal angewendet. Ein geänderter
Internetgeschwindigkeitssensor wird auf anderen Geräten erst nach einem
Neuladen wirksam.

Ist die Benutzersynchronisierung nicht verfügbar, bleiben die
Einstellungen lokal nutzbar. Die lokale Kopie ersetzt kein
Home-Assistant-Backup. Beim Aktualisieren der JavaScript-Datei bleiben
die Einstellungen normalerweise erhalten.

## Automatisierte Tests

Im ZIP-Paket befindet sich unter `tests/` ein Regressionstest für die
Energie-Seite. Voraussetzung ist eine installierte Node.js-Version.
Führe den Test im entpackten Projektordner aus:

```bash
node --check smart-home-pro.js
node --test tests/smart-home-pro.test.js
```

Die Tests prüfen insbesondere, dass `_energyView()` die deklarierte Variable
`homePower` an die separate Hausverbrauchs-Statistikfunktion übergibt und
dass die Statistikabfragen für Einzelgeräte (`sum`) und Haus-Gesamtverbrauch
(`mean`) voneinander getrennt bleiben. Sie sind Quellcode-/Regressionstests;
sie ersetzen keinen Live-Test in Home Assistant.

## Fehlerbehebung und Protokolle

| Problem | Mögliche Ursache und Prüfung |
| --- | --- |
| Karte wird nicht geladen | Ressourcen-URL, Ressourcentyp **JavaScript-Modul**, Dateiname und Browser-Cache prüfen. |
| Bilder fehlen | Liegt `smart-home-pro-assets` neben der JavaScript-Datei? |
| Räume oder Geräte fehlen | Bereichszuordnung prüfen, dann **Aktualisieren** wählen. |
| Kamera zeigt kein Bild | `entity_picture` vorhanden? Adresse auf derselben Origin unter `/api/` oder `/local/`? |
| Energiequelle wird nicht angeboten | Sensor verfügbar, nicht ausgeblendet und mit Geräteklasse Leistung oder Einheit W/kW? |
| Energierichtung vertauscht | **Vorzeichen umkehren** aktivieren. |
| **Keine Statistik** oder **Statistik nicht verfügbar** | Zeichnet Home Assistant für den Sensor Langzeitstatistiken auf? Stimmt die Einheit (W/kW bzw. Wh/kWh/MWh)? |
| Verbrauch scheint doppelt | Gesamtzähler in den Diagramm-Auswahlen abwählen. |
| Fahrzeugwerte fehlen | Richtiges Gerät gewählt? Passen ID oder Name zu den Begriffen oben? |
| Einstellungen werden nicht synchronisiert | In beiden Sitzungen derselbe Benutzer? Hinweise stehen im Systemprotokoll. |

Fehlen Zustände (`unknown`/`unavailable`), liest die Karte die Register
alle 60 Sekunden erneut ein.

### Home-Assistant-Protokoll

Smart Home Pro schreibt Startinformationen, Warnungen und Fehler in das
Systemprotokoll. Öffne **Einstellungen → System → Protokolle** und suche
nach `smart_home_pro` oder `Smart Home Pro`. Identische Meldungen werden
höchstens alle 5 Minuten wiederholt. Ist `system_log.write` nicht
verfügbar, entfällt der Eintrag.

Für die Diagnose der Energieverteilung werden Statistikdaten pro Sensor
vorübergehend als **WARNING** protokolliert, damit sie auch in der
Home-Assistant-Protokollansicht sichtbar sind. Suche nach
`Energieverteilung Diagnose` bzw. `Statistikdiagnose`. Die Einträge nennen
Entity-ID, Zeitraum, Statistikintervall, Einheit, Anzahl der gelieferten
Punkte, ersten und letzten Statistikpunkt sowie den berechneten Verbrauch.
Auch der Hausverbrauchs-Leistungssensor wird separat protokolliert.

Leistungssensoren werden nur erkannt, wenn ihre Einheit exakt `W` oder
`kW` lautet oder sie die Geräteklasse `power` besitzen. Einheiten wie
`W/m²` (Sonneneinstrahlung) werden nicht als Leistungssensor behandelt.
Ein ungültiger Sensor wird übersprungen und verhindert nicht mehr die
Auswertung anderer Sensoren.

## Versions- und Funktionshinweise

### Version 3.x.x

- Beide Verteilungsringe und die zugehörigen Listen wurden weiter nach oben ausgerichtet. Die Verteilungswidgets sind durch kleinere Ringflächen, reduzierte Innenabstände und kompaktere Listen niedriger; dadurch wird insgesamt weniger Seitenhöhe benötigt.
- Die Geräteliste der Energieverteilung zeigt ausschließlich Geräte mit vorhandenem, numerischem und von 0 verschiedenem Verbrauchswert. Geräte ohne Energiesensor, mit Lade-/Fehlerstatus oder mit einem Wert von 0 werden nicht als Platzhalter angezeigt. Der rechnerische Rest „Nicht einzeln erfasst“ bleibt gegebenenfalls als Ringsegment erhalten, erscheint aber nicht in der Geräteliste.
- Die Kreise in den Widgets „Leistungsverteilung“ und „Energieverteilung“ wurden auf maximal 300 × 300 Pixel vergrößert. Die responsive Begrenzung bleibt auch auf schmalen Displays erhalten.
- Beide Kreise in den Verteilungswidgets wurden gegenüber Version 3.1.30 zusätzlich um 30 Pixel nach oben verschoben.
- Beide Verteilungskreise wurden weitere 20 Pixel nach oben verschoben (insgesamt translateY(-50px)). Der Abstand zwischen Ringbereich und Verlaufsdiagramm wurde um 50 Pixel reduziert.
- Beide Verteilungskreise wurden weitere 10 Pixel nach oben verschoben (translateY(-60px)). Der innere Abstand zwischen den Kreisen und den Verlaufsdiagrammen wurde gegenüber Version 3.1.32 um weitere 30 Pixel reduziert.
Mehrere Rollladensteuerungen eines Raums werden in der Raumansicht als gemeinsame Gruppensteuerung dargestellt. Öffnen, Stoppen und Schließen steuern alle sichtbaren Rollläden des Raums gleichzeitig. Über „Einzelsteuerungen anzeigen“ öffnet sich ein separates Popup mit den individuellen Positionsreglern und Bedienelementen. Die Gruppensteuerung verwendet Home-Assistant-Cover-Services mit einer validierten Liste von Entity-IDs.
Raumkacheln zeigen Licht- und Schalter-Icons dauerhaft grau, wenn passende Geräte vorhanden, aber ausgeschaltet sind. Die Icon-Abstände wurden verkleinert. Rollladen- und Kamera-Icons erscheinen nur bei vorhandenen Geräten; Rollläden leuchten gelb, sobald mindestens ein Rollladen geschlossen ist, Kameras bei aktivem Status (on/streaming/recording bzw. `is_streaming=true`).
- Layout der Widgets **Leistungsverteilung** und **Energieverteilung** angepasst: Ringdiagramm oben links, Verlaufsdiagramm direkt darunter und Verbraucherliste rechts daneben über die gemeinsame Höhe.
- Die Verlaufsdiagramme bleiben unter dem Ring in der linken Spalte; die Legende wird nicht mehr oberhalb des Verlaufs über die gesamte Widgetbreite angeordnet.
- Auf schmalen Displays werden Ring, Verlauf und Liste responsiv untereinander dargestellt.
Layout der Leistungsverteilung und Energieverteilung fest auf die gewünschte Anordnung ausgerichtet: Ring oben links, Verlaufsdiagramm darunter links und die Geräteliste über die gesamte rechte Höhe. Auf schmalen Displays werden die Bereiche untereinander angeordnet.
- Die Energieverteilung verwendet für den Zeitraum **Tag** jetzt dieselbe Statistikabfrage, denselben Cache und dieselbe kumulative Verbrauchsberechnung wie die Raumkacheln (`_ensureRoomDailyEnergyStatistics` und `_cumulativeEnergyConsumptionWh`). Für Monat und Jahr wird weiterhin dieselbe kumulative Delta-Funktion mit dem jeweiligen Zeitraum verwendet.
- Die Statistikabfrage der Energieverteilung wird auf die ausgewählten Geräte-Energiesensoren begrenzt; Haus-Gesamtverbrauch und Geräteliste bleiben getrennte Datenpfade.
- Beide Verteilungsringe werden oben bündig ausgerichtet. Die SVG-Radien wurden von 70 auf 91 Einheiten (+30 %) vergrößert.
- Der obere Bereich aus Ring und Geräteliste wird nicht mehr künstlich gestreckt. Grid-Zeilen, Abstände und Diagrammabstand sind auf den tatsächlichen Inhalt reduziert, damit kein unnötiger Leerraum zwischen Verteilung und Verlauf entsteht.
- Layout der Verteilungswidgets wieder auf die Anordnung aus 1.png zurückgestellt: Ring links oben, Geräteliste rechts oben und Verlaufsdiagramm darunter über die gesamte Widgetbreite. Die maximale Höhe/Breite der Ringdarstellung wurde um 40 % reduziert; die Liste ist auf eine kompaktere Höhe begrenzt.
- Energieverteilung ergänzt um **Nicht einzeln erfasst**. Der Wert entspricht der positiven Differenz zwischen Haus-Gesamtverbrauch und der Summe der Beträge der einzeln erfassten Geräte. Der Eintrag erscheint als graues Ringsegment und immer als letzter Listeneintrag.
- Geräte in beiden Verteilungslisten werden absteigend nach dem Betrag ihres Messwerts sortiert. **Nicht einzeln erfasst** bleibt unabhängig von der Sortierung am Ende der Liste.
- Die Kachel **Solarerzeugung** verwendet jetzt den unter **Einstellungen → Energie → Hausverbrauch** konfigurierten Hausverbrauch-Leistungssensor. Die übrigen Energiefluss- und Autarkie-Berechnungen behalten ihre bisherigen Sensorzuordnungen.
- Negative Leistungswerte werden in der Liste der Leistungsverteilung mit Vorzeichen angezeigt. Die Ringanteile verwenden weiterhin den Betrag, damit negative Werte keine ungültige SVG-Geometrie erzeugen.
- Negative Energie-Deltas werden nicht mehr verworfen. Die Energieverteilung zeigt damit auch negative kWh-Werte an; die Ringanteile basieren auf dem Betrag des jeweiligen Werts, während die Wertanzeige das Vorzeichen beibehält.
- Die gemeinsame kumulative Statistikfunktion akzeptiert jetzt auch negative Differenzen, sodass die Raum-Tageswerte und die Energieverteilung dieselbe Vorzeichenbehandlung verwenden.
- Fehler in `_energyView()` behoben: Die Statistikfunktion für den Haus-Gesamtverbrauch erhält jetzt die tatsächlich deklarierte Variable `homePower`. Dadurch wird ein `ReferenceError` durch die nicht definierte Variable `housePower` vermieden.
- Regressionstests für die Hausverbrauchsvariable, die getrennten Statistikpfade für Geräte und Haus-Gesamtverbrauch sowie das Entfernen der Sammelpositionen ergänzt. Die Tests können mit `node --test tests/smart-home-pro.test.js` ausgeführt werden.
- Berechnung und Darstellung des Haus-Gesamtverbrauchs in der Mitte des Energierings sind vollständig in eigene Funktionen ausgelagert. Die Statistikabfrage, Auswertung und Cache-Verwaltung sind unabhängig von der Statistikberechnung der einzelnen Geräte in der Verbraucherliste.
- Die Verbraucherliste und die Ringsegmente zeigen nur noch einzeln ausgewählte Geräte. Die Sammelpositionen **Weitere Verbraucher** und **Nicht einzeln erfasst** wurden entfernt.
- Die Ringdiagramme in Leistungsverteilung und Energieverteilung sind oben bündig ausgerichtet; die Legenden bleiben daneben.
- Unter der Leistungsverteilung erscheint ein Stundenverlauf der Haus-Gesamtleistung für den aktuellen Tag. Die Anzeige basiert auf den Home-Assistant-`mean`-Langzeitstatistiken des ausgewählten Hausverbrauchs-Leistungssensors.
- Unter der Energieverteilung erscheint der Verlauf des integrierten Haus-Gesamtverbrauchs. Für Tag werden Stunden, für Monat Tage und für Jahr Monate dargestellt. Die Werte werden aus den `mean`-Statistiken des Hausverbrauchs-Leistungssensors zeitanteilig in kWh integriert.
- Fehlende oder noch ladende Verlaufsstatistiken werden im jeweiligen Widget kenntlich gemacht; sie verhindern nicht die Darstellung der Ringdiagramme.
- Leistungssensoren werden nur bei exakt `W` oder `kW` (oder Geräteklasse `power`) erkannt. Sensoren mit Einheiten wie `W/m²` werden aus der automatischen Leistungssensorgruppe ausgeschlossen. Ungültige Einheiten brechen die Statistikverarbeitung anderer Sensoren nicht mehr ab.
- Statistikdiagnosen für Energie- und Hausverbrauchssensoren werden als WARNING in das Home-Assistant-Systemprotokoll geschrieben. Pro Sensor werden Anzahl, erster und letzter Statistikpunkt sowie der berechnete Verbrauch protokolliert.
- Das Ringdiagramm der Leistungsverteilung bleibt auch dann sichtbar, wenn aktuell keine ausgewählten Einzelgeräte positive Leistung melden. Der Hausverbrauch in der Kreismitte wird unabhängig davon angezeigt, sofern der konfigurierte Hausverbrauchssensor einen gültigen Wert liefert.
- Die Ringdiagramme in den Widgets „Leistungsverteilung“ und „Energieverteilung“ werden größer dargestellt. Dafür wurde ihnen innerhalb der Widget-Inhalte mehr Breite zugewiesen und die maximale Kreisgröße erhöht. Auf kleinen Displays bleibt die Darstellung responsiv; auch dort wurde die maximale Größe leicht angehoben.
- Energiesensoren in der Energieverteilung werden separat und ausschließlich mit `sum`-Statistiken abgefragt – identisch zur Statistikabfrage der Raumkacheln.
- Die `mean`-Abfrage für den konfigurierten Hausverbrauchs-Leistungssensor erfolgt separat, damit sie die Energiesensor-Abfrage nicht beeinflusst.
- Die beiden Kennzahlen-Badges für aktuelle Leistung und Verbrauch wurden aus der Kopfzeile der Raum-Popups entfernt. Die separaten Leistungs- und Energieanzeigen im Popup-Inhalt bleiben unverändert.
- Raumkacheln und Energieverteilung verwenden jetzt dieselbe zentrale Funktion zur Auswertung kumulativer Home-Assistant-`sum`-Langzeitstatistiken. Beide vergleichen den letzten Zählerstand vor Periodenbeginn mit dem letzten verfügbaren Zählerstand innerhalb des Zeitraums und rechnen Wh/kWh/MWh identisch um. Die Energieverteilung nutzt weiterhin 5-Minuten-Statistiken für den Tag und Tagesstatistiken für Monat/Jahr; der Hausverbrauchs-Leistungssensor wird weiterhin separat aus `mean`-Statistiken integriert.
- Das Badge **Internetgeschwindigkeit** in der Kopfzeile öffnet beim Anklicken den nativen Home-Assistant-Detaildialog des ausgewählten Sensors.
- Das Wetter-Popup wurde um eine stündliche Vorhersage mit Temperatur-Säulendiagramm und Regenwahrscheinlichkeit ergänzt.
- Zusätzliche Wetterkennzahlen zeigen Windgeschwindigkeit und – sofern verfügbar – Windrichtung, Regenwahrscheinlichkeit, Luftfeuchtigkeit und Luftdruck.
- Die Tagesvorhersage bleibt als kompakter Mehrtages-Ausblick erhalten; nicht von der Wetterintegration gelieferte Werte werden als „–“ angezeigt.
- Raumkacheln und Energieverteilung verwenden dieselbe zentrale Berechnungsfunktion für kumulative `sum`-Langzeitstatistiken. Für den Tag werden 5-Minuten-Statistiken verwendet, für Monat und Jahr Tagesstatistiken; der letzte Zählerstand vor Periodenbeginn wird vom letzten verfügbaren Zählerstand im Zeitraum abgezogen. Der konfigurierte Hausverbrauchs-Leistungssensor wird weiterhin separat aus `mean`-Leistungsstatistiken in kWh integriert.
- Einzelsteuerung der Rollläden in Raumseiten und
  Raum-Popups modernisiert. Jede `cover`-Kachel zeigt Status und – sofern
  vorhanden – die aktuelle Position in Prozent, bietet einen Slider zur
  direkten Positionswahl sowie große Schaltflächen für **Öffnen**,
  **Stopp** und **Schließen**. Die Positionswahl nutzt
  `cover.set_cover_position`; fehlende Positionsattribute blenden nur den
  Slider aus, nicht die drei Fahrbefehle.
- Die Mitte des Rings **Leistungsverteilung** zeigt den aktuellen Wert des in den Einstellungen ausgewählten Hausverbrauchs-Leistungssensors statt der Summe der ausgewählten Einzelgeräte.
- Leistungsverteilung und Energieverteilung zeigen die Anteile als Liste rechts neben dem Ringdiagramm.
- Beschriftungen und Verbindungslinien rund um die Kreise wurden entfernt. Auf schmalen Displays wechselt die Darstellung untereinander.
- Zwischenversion mit separaten Entitätsauswahlen für Tages-, Monats-, Jahres- und Overall-Hausverbrauch. Diese Einstellungen wurden in Version 3.1.7 entfernt und durch die Leistungsquelle **Hausverbrauch** ersetzt.
- Der Energiekreis trennt **Weitere Verbraucher** und **Nicht einzeln erfasst**.
- **Weitere Verbraucher** summiert nur ausgewählte, sichtbare Geräte mit jeweils höchstens 1 % Anteil am Haus-Gesamtverbrauch; der Mouse-over listet alle enthaltenen Geräte und ihre Werte auf.
- **Nicht einzeln erfasst** ist der Haus-Gesamtverbrauch abzüglich der Summe aller ausgewählten und sichtbaren Energiesensoren.
- Raumseiten und Raum-Popups besitzen einen eigenen Bereich **Rollladensteuerung** für `cover`-Entitäten, rechts neben dem Heizungsbereich.
- Rollläden können dort über **Öffnen**, **Stopp** und **Schließen** bedient werden; eine verfügbare Position wird angezeigt.
- Der separate Einstellungsbereich **Gesamtverbrauch Haus** wurde entfernt.
- Die Energieverteilung nutzt jetzt die unter **Leistungsquellen → Hausverbrauch** ausgewählte Leistungsentität als Gesamtverbrauchs-Bezugsgröße.
- Für Tag, Monat und Jahr wird der Hausverbrauch aus den Langzeitstatistik-Mittelwerten des Leistungssensors (W/kW) über den jeweiligen Zeitraum in kWh integriert. Dafür sind passende Home-Assistant-Statistiken erforderlich.
- Energieverteilung verwendet den eingestellten Tages-, Monats- oder Jahres-Hausverbrauch als Gesamtwert und Bezugsgröße; falls kein Zeitraum-Sensor gesetzt ist, wird der Overall-Zähler verwendet.
- In der Energieverteilung werden Geräte nur einzeln beschriftet, wenn ihr Verbrauch mehr als 1 % des Haus-Gesamtverbrauchs beträgt.
- Die Energieverteilung verwendet dieselbe ausgewählte Geräteliste wie die Leistungsverteilung. Jedes ausgewählte Gerät bleibt rechts in der Liste sichtbar, auch wenn kein Energiesensor vorhanden ist oder im gewählten Zeitraum kein positiver Verbrauchswert vorliegt.
- Im Mouse-over eines Geräts wird bei fehlenden Messdaten ausdrücklich **Kein Energiesensor vorhanden** oder **Kein positiver Verbrauchswert im gewählten Zeitraum** angezeigt. Während des Ladens bzw. bei Statistikfehlern wird dies entsprechend als Ladezustand bzw. Statistikfehler gekennzeichnet.
- Geräte ohne positiven Verbrauchswert fließen nicht in die Ringsegmente und nicht in die Summe der gemessenen Einzelverbräuche ein.
- Die übrigen ausgewählten Geräte werden als **Weitere Verbraucher** zusammengefasst. Der Sammelanteil enthält außerdem die Differenz zum eingestellten Haus-Gesamtverbrauch, damit der Ring den Gesamtverbrauch abbildet.
- Hintergrund und Badge-Fläche der Internetgeschwindigkeitsanzeige in der Kopfzeile entfernt.
- Titeltext aus der Kopfzeile entfernt; das Logo und die übrigen Kopfzeilenelemente bleiben erhalten.
- Die Kopfzeilen-Buttons **Geräte neu laden**, **Geräte ein/ausschalten** und **Offene Fenster und Türen** haben einheitliche Abmessungen.
- Die Kachel **Hausverbrauch** aus dem Bereich **Weitere Informationen** entfernt.
- Abschnitt **Zusammenfassung** in **Weitere Informationen** umbenannt.
- Widgets **Aktuelle Leistungsverteilung** und **Energieverbrauch** in **Leistungsverteilung** und **Energieverteilung** umbenannt.
- Leistungsverteilung zeigt Gerätenamen und Messwerte rund um den Kreis; Verbindungslinien verweisen auf den jeweiligen Kreisanteil.
- Beide Verteilungsdiagramme verwenden eine gemeinsame, gerätebasierte Auswahl unter **Einstellungen → Energie**.
- Jedes Gerät erscheint in der Auswahlliste nur einmal, auch wenn mehrere Leistungs- oder Energiesensoren vorhanden sind.
- Die Leistungsverteilung verwendet ausschließlich Leistungssensoren ausgewählter Geräte; die Energieverteilung ausschließlich Energiesensoren ausgewählter Geräte.
- Der separate Bereich **Leistungssensoren** mit Einzelkacheln auf der Energieseite sowie die dazugehörige Auswahl **Zusätzliche Leistungssensoren** wurden entfernt.
- Mehrere Sensoren desselben Geräts werden im jeweiligen Diagramm zu einem Gerätewert zusammengefasst.
- Vorhandene getrennte Sensor-Auswahlen werden bei der ersten Verwendung nach Möglichkeit in die gemeinsame Geräteauswahl überführt.
- Status- und Raumkacheln; Raumkacheln per Ziehen und Ablegen sortierbar.
- Statussymbole für eingeschaltete Lichter und Schalter sowie offene Türen
  und Fenster.
- Leistung, Tages-Energie und Temperatur auf den Raumkacheln, jeweils mit
  Absprung zum Home-Assistant-Detaildialog.
- Tages-Energie stammt ausschließlich aus den Statistiken der
  Energiesensoren.
- Raumseiten mit Kategoriefiltern; Licht und Schalter nebeneinander.
- Raum-Popups mit Kameravorschau, Geräteliste und Ein-/Ausblenden.
- Aktualisieren-Button, Power-Button für eine Gerätegruppe und
  Warnanzeige für offene Türen und Fenster.
- Internetgeschwindigkeit in schlichter Darstellung ohne Rahmen.
- Wetter mit stündlicher Vorhersage als Säulendiagramm, Tagesausblick,
  Windgeschwindigkeit/-richtung, Regenwahrscheinlichkeit, Luftfeuchtigkeit
  und Luftdruck sowie NINA-Warnungen samt betroffener Regionen; Kalender
  mit Terminen der nächsten 14 Tage.
- Internetgeschwindigkeits-Badge öffnet per Klick den nativen
  Home-Assistant-Detaildialog des ausgewählten Sensors.
- Vollbildmodus.
- Energiefluss mit Hintergrundbildern, Illustrationen, animierten
  Verbindungen, farbigen Rahmen und Akkustandsanzeige.
- **Leistungsverteilung** und **Energieverteilung** als Ringdiagramme mit
  umschaltbarer Prozent- und Wertanzeige; Anteile bis 2 % werden als
  **Weitere Verbraucher** zusammengefasst.
- Gemeinsame gerätebasierte Auswahl für beide Verteilungsdiagramme; jedes
  Gerät wird nur einmal angeboten und je Diagramm nur mit passendem
  Sensor verwendet.
- **Weitere Informationen** für Tag, Monat und Jahr mit Vergleich zu Vortag,
  Vormonat oder Vorjahr. Die Auswahl **Aktuell** wurde entfernt.
- Fuhrpark mit Fahrzeugkarten; der Kopfbereich „Deine Fahrzeuge“ wurde
  entfernt.
- Aufklappbare Einstellungsblöcke in vier Registern.
- Titel und Sichtbarkeit der Raumkacheln unter **Allgemein**.
- Synchronisierung über den Home-Assistant-Benutzerspeicher mit lokaler
  Rückfallkopie.
- Eigene Hintergrundbilder für Raum-, Übersichts- und
  Kacheln im Bereich „Weitere Informationen“ wurden entfernt.
- Sicherheitsprüfungen für Kameraadressen, gespeicherte Einstellungen und
  Dienstaufrufe.
- Weniger Glasunschärfe auf kleinen Displays; reduzierte Bewegung wird
  berücksichtigt.
- Internes CSS bereinigt und zusammengefasst, ohne Änderung am Aussehen.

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
- Das Zusammenfassungs-Widget bündelt Solarerzeugung, Hausverbrauch, Netzbezug, Autarkie und Wallbox. Die Batterie-Kachel wurde entfernt. Für Tag, Monat und Jahr zeigen die Kacheln zusätzlich den Wert des Vortages, Vormonats oder Vorjahres und die prozentuale Veränderung.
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
- Leistungssensor-, Übersichts-, Raum-, Fahrzeug- und Raumseiten-Kacheln verwenden dieselbe dezente Rahmenfarbe wie die Kacheln im Bereich „Weitere Informationen“ der Energieseite.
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

### Solarerzeugung-Kachel
Die Kachel **Solarerzeugung** liest ihren aktuellen Leistungswert und ihre Langzeitstatistiken aus dem in den Energieeinstellungen ausgewählten Hausverbrauch-Leistungssensor. Die separate Energieflussanzeige und die Autarkieberechnung behalten weiterhin ihre eigenen konfigurierten Solar- und Netzsensoren.