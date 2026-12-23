# Smart Home Pro - Version 3.0.2

> **Das Bedienungshandbuch für dein Home-Assistant-Dashboard**
>
> Räume, Geräte, Energie und Fahrzeuge auf einen Blick – direkt in Home Assistant.

**Inhaltsverzeichnis**

- [Installation](#installation)
- [Erste Schritte](#erste-schritte)
- [Dashboard bedienen](#dashboard-bedienen)
- [Räume und Raum-Popups](#räume-und-raum-popups)
- [Energie einrichten und nutzen](#energie-einrichten-und-nutzen)
- [Fahrzeuge](#fahrzeuge)
- [Einstellungen](#einstellungen)
- [Speicherung und Datenschutz](#speicherung-und-datenschutz)
- [Fehlerbehebung](#fehlerbehebung)
- [Versionshinweise](#versionshinweise)

## Installation
1. Entpacke das ZIP-Paket.
2. Kopiere `smart-home-pro.js` nach `/config/www/smart-home-pro.js` und ersetze die vorhandene Datei.
3. Lege den Ordner `smart-home-pro-assets` neben `smart-home-pro.js` ab. Bei `/config/www/smart-home-pro.js` ist das `/config/www/smart-home-pro-assets/` (falls bereits vorhanden, vorhandene Bilddateien beibehalten/ergänzen).
4. Dashboard in Safari mit `⌥ Option + ⌘ Command + R` hart neu laden.

Die Lovelace-Kartenkonfiguration bleibt unverändert:

```yaml
type: custom:smart-home-pro-card
title: Smart Home Pro
```

## Erste Schritte

Smart Home Pro liest Bereiche, Geräte und Entitäten aus Home Assistant. Ordne deine Geräte und Entitäten dort den passenden **Bereichen** zu, damit sie in den richtigen Raumkacheln und Popups erscheinen. Nach dem Laden der Karte werden die verfügbaren Bereiche automatisch angezeigt.

Wenn Bereiche oder Geräte noch fehlen, wähle **Aktualisieren** neben dem Dashboard-Titel oder öffne **Einstellungen → Allgemein → Register neu laden**.

## Dashboard bedienen

| Bereich | Bedienung |
| --- | --- |
| **Übersicht** | Statuskacheln für Klima, Licht, Schalter und offene Türen/Fenster; darunter die Raumkacheln. |
| **Raum** | Über die Seitenleiste gelangst du zur Raumseite mit den zugeordneten Entitäten. Klicke eine Raumkachel in der Übersicht an, um das Raum-Popup zu öffnen. |
| **Energie** | Energiefluss, ausgewählte zusätzliche Leistungssensoren und die Verbrauchszusammenfassung. |
| **Fahrzeuge** | Fahrzeuggeräte auswählen und ausgewählte Fahrzeugdaten anzeigen. |
| **Einstellungen** | Darstellung, Sichtbarkeit, Bedienrechte und Energiequellen verwalten. |

Weitere Bedienelemente:

- **Kopfzeile:** Wetter, Uhr und Datum öffnen ihre jeweiligen Detail-Popups. Wetterwarnungen und nahe Kalendertermine werden hervorgehoben, wenn die zugehörigen Integrationen Daten liefern.
- **Alarm für offene Kontakte:** Das rote Badge erscheint, wenn im Übersichtsbereich sichtbare Türen oder Fenster offen sind. Ein Klick zeigt genau diese offenen Kontakte.
- **Geräte-Details:** Klicke eine Geräte- oder Sensorfläche beziehungsweise **Details**, um den Home-Assistant-Dialog für die Entität zu öffnen.
- **Seitenleiste:** Auf breiten Bildschirmen kannst du sie einklappen. Der Vollbild-Button erweitert das Dashboard; mit **Esc** verlässt du den Vollbildmodus.

## Räume und Raum-Popups

Klicke in der Übersicht auf eine Raumkachel, um das Popup mit den wichtigsten Widgets dieses Raums zu öffnen:

- **Steuerung:** Lichter und Schalter lassen sich direkt bedienen. Bei Klimageräten kannst du Temperatur und – sofern verfügbar – Betriebsmodus anpassen.
- **Kameras:** Zugeordnete Kamera-Entitäten erscheinen mit Livebild-Vorschau. Das Bild wird regelmäßig aktualisiert. Für eine Vorschau muss die Kamera in Home Assistant ein `entity_picture` bereitstellen.
- **Fenster und Türen:** Kontaktzustände werden übersichtlich dargestellt; offene Kontakte sind hervorgehoben.
- **Leistung und Energie:** Zeigt verfügbare Leistungs- und Energiesummen passender Raumgeräte.
- **Alle Geräte:** Aufklappen, um zugeordnete Entitäten und ihren Zustand zu sehen. In der Liste lassen sich Entitäten ein- und ausblenden.

Mit **Anordnen** kannst du Widgets über die Auf- und Ab-Schaltflächen sortieren. Die Reihenfolge wird für jeden Raum separat gespeichert. Raumkacheln in der Übersicht lassen sich außerdem per Ziehen und Ablegen umsortieren.

## Energie einrichten und nutzen

Öffne **Einstellungen → Energie** und wähle – sofern vorhanden – die passenden Home-Assistant-Sensoren für **Solar**, **Netz**, **Hausverbrauch**, **Batterie-Leistung**, **Wallbox** und **Batterie-Ladestand**. Die Richtung der Leistungswerte wird anhand des Vorzeichens des Sensors bestimmt. Falls Netzbezug/Einspeisung oder Laden/Entladen vertauscht erscheinen, aktiviere **Vorzeichen umkehren** beim betreffenden Sensor.

Unter **Zusätzliche Leistungssensoren** kannst du weitere Sensoren auf der Energieseite anzeigen lassen. Aktiviere **Anzeigen**, um eine Kachel einzublenden. Ein eigener Titel ist optional; ohne Überschreibung wird der Gerätename verwendet. Das Badge leuchtet gelb, wenn die gemessene Leistung größer als null ist.

Die Zusammenfassung bietet die Zeiträume **Aktuell**, **Tag**, **Monat** und **Jahr**. Für historische Werte benötigt Home Assistant passende Langzeitstatistiken. Auf der Energieseite kannst du zusätzlich den Ladestand der Batterie samt Füllstand ablesen.

Sensoren werden anhand der Geräteklasse **Leistung/Energie** oder der Einheiten **W/kW** beziehungsweise **Wh/kWh** erkannt. Die Karte bezieht ihre Energiezuordnung aus den Einstellungen der Karte und nicht aus Home-Assistant-Energieeinstellungen.

## Fahrzeuge

Öffne **Fahrzeuge** und wähle über **+** ein Fahrzeuggerät aus. Verfügbare Werte wie Reichweite, Akkustand, Kilometerstand und Zentralverriegelung werden automatisch anhand der zugehörigen Entitäten zusammengestellt. Über **Alle Entitäten anzeigen** erhältst du die Geräteliste; mit dem Minus-Button entfernst du ein Fahrzeug wieder aus dem Dashboard.

## Einstellungen

Die Einstellungen sind in vier Bereiche gegliedert:

### Allgemein

- **Kompakte Karten:** Verringert Abstände im Dashboard.
- **Raumwidget-Titel:** Überschreibt den Namen auf einer Raumkachel. Ein leeres Feld stellt den ursprünglichen Namen wieder her.
- **Raumkacheln ausblenden:** Entfernt eine Kachel aus der Übersicht; der Raum bleibt über die Seitenleiste erreichbar.
- **Wetter- und NINA-Auswahl:** Legt Wetter- und Warnsensor fest. Aktive NINA-Warnungen können Überschrift und betroffene Regionen enthalten.
- **Register neu laden:** Liest Bereiche, Geräte und Entitäten erneut ein.

### Geräte ausblenden

Klappe Räume und Geräte auf, um einzelne Entitäten oder ganze Geräte im Smart-Home-Pro-Dashboard auszublenden. **Alle wieder einblenden** setzt diese Auswahl zurück. Home-Assistant-Geräte und deren Zustände werden dabei nicht verändert.

### Bedienung

Lege für jedes Licht und jeden Schalter fest, ob es über Smart Home Pro geschaltet werden darf. Ein gesperrtes Gerät bleibt sichtbar; seine Bedienung ist deaktiviert.

### Energie

Wähle die Energiequellen, stelle bei Bedarf die Vorzeichenrichtung um und verwalte zusätzliche Leistungssensoren und deren Anzeigenamen.

## Speicherung und Datenschutz

Persönliche Einstellungen – etwa Widget-Reihenfolge, Sensorwahl, Sichtbarkeit und Titel – werden lokal im Browser für die jeweilige Home-Assistant-Adresse gespeichert. Sie werden nicht automatisch zwischen Browsern oder Geräten synchronisiert. Beim Aktualisieren der Karte bleiben die lokalen Werte erhalten; gelöschte Browser-/Website-Daten können sie jedoch entfernen.

## Fehlerbehebung

| Problem | Prüfen |
| --- | --- |
| Räume oder Geräte fehlen | Home-Assistant-Bereichszuordnung kontrollieren und anschließend **Aktualisieren** wählen. |
| Kamera zeigt kein Bild | Prüfen, ob die Kamera einem Bereich zugeordnet und sichtbar ist und Home Assistant ein `entity_picture` bereitstellt. |
| Energiequelle wird nicht angeboten | Einheit und Geräteklasse des Sensors prüfen; unterstützt werden Leistung in W/kW und Energie in Wh/kWh. |
| Energieflussrichtung ist vertauscht | Beim entsprechenden Sensor unter **Einstellungen → Energie** **Vorzeichen umkehren** aktivieren. |
| Historische Zusammenfassung ist leer | Prüfen, ob Home Assistant für den Sensor Langzeitstatistiken aufzeichnet. |
| Einstellungen sind nach Browserwechsel weg | Lokale Einstellungen sind browser- und HA-adressbezogen und werden nicht zwischen Geräten synchronisiert. |

### Protokolle

Smart Home Pro schreibt wichtige Startinformationen und Fehler über Home Assistant in das Systemprotokoll. Öffne **Einstellungen → System → Protokolle** und suche nach `smart_home_pro` oder `Smart Home Pro`. Wiederholte identische Meldungen werden höchstens alle fünf Minuten geschrieben, damit Fehler nicht unnötig viele Einträge erzeugen.

Falls Home Assistant den Schreibdienst `system_log.write` nicht bereitstellt oder den Aufruf ablehnt, bleibt die Meldung in der Browser-Konsole des Dashboards sichtbar.

## Versionshinweise

### Version 3.0.x
- Wichtige Startinformationen und Fehler werden im Home-Assistant-Systemprotokoll unter `smart_home_pro` erfasst.
- Die Raum-Popups zeigen zugeordnete Kameras mit regelmäßig aktualisierten Livebild-Vorschauen; verfügbare Widgets lassen sich pro Raum anordnen.
- Badges der zusätzlichen Leistungssensoren leuchten gelb, sobald ihre Leistung positiv ist; der Zustand wird live aktualisiert.
- Energiefluss-Kacheln verwenden eigene SVG-Illustrationen; der Akkustand wird groß mit Füllbalken angezeigt und bei Zustandsupdates live aktualisiert.
- Bei offenen, im Übersichts-Widget sichtbaren Türen oder Fenstern erscheint ein rotes Kopfzeilen-Badge; ein Klick zeigt ausschließlich diese offenen Kontakte.
- Die Eingabe eigener Raum- und Leistungssensor-Titel behält den Fokus während Home-Assistant-Zustandsupdates.
- Das Wetter-Popup zeigt für aktive NINA-Warnungen deren Überschriften und betroffene Regionen an.

### Version 2.6.x und älter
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

## Persistenz
Alle Karteneinstellungen werden im localStorage des jeweiligen Browsers und zusätzlich in einer versionsstabilen Sicherung gespeichert. Beim Start werden ältere einzelne Einstellungs-Schlüssel übernommen; Updates der JavaScript-Datei überschreiben die gespeicherten Werte nicht. Die Einstellungen bleiben erhalten, solange Browserdaten/Website-Daten nicht gelöscht werden und dieselbe HA-Adresse bzw. derselbe Browser verwendet wird. Bei mehreren Geräten oder Browsern erfolgt keine automatische Synchronisierung.

## Hinweise
Leistungssensoren, Batterie-Ladestand und die im Energiefluss angezeigten Energiegeräte werden direkt in den Karteneinstellungen ausgewählt und lokal gespeichert. Die Karte ruft keine Energieeinstellungen aus Home Assistant ab. Die Richtung bei Batterie und Netz richtet sich nach dem Vorzeichen des Sensors; falls deine Integration eine andere Vorzeichenkonvention verwendet, kann das Vorzeichen beim jeweiligen Leistungssensor in den Karteneinstellungen umgekehrt werden. Die Darstellung wurde syntaktisch geprüft, aber nicht live gegen deine Home-Assistant-Instanz getestet.


Version 2.1.0: neue Kopfzeile mit cyanfarbenem Logo, Übersichts-Popups für Licht/Schalter/Kontakte, konfigurierbare Energie-Einzelgeräte sowie fünf neue Energie-Hintergrundbilder.


