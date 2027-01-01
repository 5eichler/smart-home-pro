const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const sourcePath = path.resolve(__dirname, "../dist/", "smart-home-pro.js");
const source = fs.readFileSync(sourcePath, "utf8");

function methodBody(name, nextName) {
  const start = source.indexOf(`  ${name}(`);
  assert.notEqual(start, -1, `Methode ${name} muss vorhanden sein`);
  const end = source.indexOf(`\n  ${nextName}(`, start);
  assert.notEqual(end, -1, `Folgemethode ${nextName} muss vorhanden sein`);
  return source.slice(start, end);
}

test("Energie-Seite verwendet die definierte Hausverbrauchsvariable", () => {
  const body = methodBody("_energyView", "_selectedEnergyDevices");
  assert.match(body, /const homePower = this\._energyPowerEntity\(null,\s*"home"\)/);
  assert.match(body, /_ensureEnergyHouseTotalStatistics\(this\._energyBreakdownPeriod,\s*homePower\)/);
  assert.doesNotMatch(body, /\bhousePower\b/, "Nicht deklarierte Variable housePower darf nicht referenziert werden");
});

test("Haus-Gesamtverbrauch hat eine eigene Statistikfunktion", () => {
  const body = methodBody("_ensureEnergyHouseTotalStatistics", "_ensureDistributionTrendStatistics");
  assert.match(body, /statistic_ids:\s*\[id\]/);
  assert.match(body, /types:\s*\["mean"\]/);
  assert.match(body, /energy-house-total:/);
});

test("Geräte-Statistikabfrage ist vom Haus-Gesamtverbrauch getrennt", () => {
  const body = methodBody("_ensureEnergyBreakdownStatistics", "_ensureEnergyHouseTotalStatistics");
  assert.match(body, /types:\s*\["sum"\]/);
  assert.doesNotMatch(body, /homePowerId/);
  assert.doesNotMatch(body, /types:\s*\["mean"\]/);
});

test("Sammelpositionen sind aus der Energieverteilung entfernt", () => {
  const body = methodBody("_energyBreakdownMarkup", "_energyView");
  assert.doesNotMatch(body, /label:\s*"Weitere Verbraucher"/);
  assert.doesNotMatch(body, /label:\s*"Nicht einzeln erfasst"/);
  assert.match(body, /const total = houseTotal;/);
});

test("JavaScript-Datei hat die erwartete Version", () => {
  assert.match(source, /const CARD_VERSION = "3\.1\.23";/);
});
