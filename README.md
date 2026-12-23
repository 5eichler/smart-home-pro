# Smart Home Pro – Version 3.0.1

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

## Version 3.0.x
- Bei offenen, im Übersichts-Widget sichtbaren Türen oder Fenstern erscheint ein rotes Kopfzeilen-Badge; ein Klick zeigt ausschließlich diese offenen Kontakte.
- Die Eingabe eigener Raum- und Leistungssensor-Titel behält den Fokus während Home-Assistant-Zustandsupdates.
- Energiefluss-Kacheln verwenden eigene SVG-Illustrationen; der Akkustand wird groß mit Füllbalken angezeigt und bei Zustandsupdates live aktualisiert.
- Das Wetter-Popup zeigt für aktive NINA-Warnungen deren Überschriften und betroffene Regionen an.
- Raum-Popups zeigen zugeordnete Kameras mit regelmäßig aktualisierten Livebild-Vorschauen; verfügbare Widgets lassen sich pro Raum über „Anordnen“ verschieben. Die Reihenfolge wird lokal gespeichert.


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

## Persistenz
Alle Karteneinstellungen werden im localStorage des jeweiligen Browsers und zusätzlich in einer versionsstabilen Sicherung gespeichert. Beim Start werden ältere einzelne Einstellungs-Schlüssel übernommen; Updates der JavaScript-Datei überschreiben die gespeicherten Werte nicht. Die Einstellungen bleiben erhalten, solange Browserdaten/Website-Daten nicht gelöscht werden und dieselbe HA-Adresse bzw. derselbe Browser verwendet wird. Bei mehreren Geräten oder Browsern erfolgt keine automatische Synchronisierung.

## Hinweise
Leistungssensoren, Batterie-Ladestand und die im Energiefluss angezeigten Energiegeräte werden direkt in den Karteneinstellungen ausgewählt und lokal gespeichert. Die Karte ruft keine Energieeinstellungen aus Home Assistant ab. Die Richtung bei Batterie und Netz richtet sich nach dem Vorzeichen des Sensors; falls deine Integration eine andere Vorzeichenkonvention verwendet, kann das Vorzeichen beim jeweiligen Leistungssensor in den Karteneinstellungen umgekehrt werden. Die Darstellung wurde syntaktisch geprüft, aber nicht live gegen deine Home-Assistant-Instanz getestet.


Version 2.1.0: neue Kopfzeile mit cyanfarbenem Logo, Übersichts-Popups für Licht/Schalter/Kontakte, konfigurierbare Energie-Einzelgeräte sowie fünf neue Energie-Hintergrundbilder.


