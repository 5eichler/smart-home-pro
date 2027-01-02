const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const { pathToFileURL } = require("node:url");

const cardPath = path.resolve(__dirname, "../dist/smart-home-pro.js");
const source = fs.readFileSync(cardPath, "utf8");
const sandbox = {
  HTMLElement: class HTMLElement {},
  customElements: { define() {} },
  window: { customCards: [], location: { origin: "http://home-assistant.local" } },
  document: { createElement() { return {}; } },
  URL,
};
vm.createContext(sandbox);
vm.runInContext(
  `${source.replace("import.meta.url", JSON.stringify(pathToFileURL(cardPath).href))}\nglobalThis.__SmartHomeProCard = SmartHomeProCard;`,
  sandbox,
  { filename: cardPath },
);

const SmartHomeProCard = sandbox.__SmartHomeProCard;
const makeCard = () => Object.create(SmartHomeProCard.prototype);

test("entity IDs werden nach dem Home-Assistant-Format validiert", () => {
  const card = makeCard();
  assert.equal(card._isValidEntityId("sensor.living_room_temperature"), true);
  assert.equal(card._isValidEntityId("light.kitchen-spot"), false);
  assert.equal(card._isValidEntityId("sensor."), false);
  assert.equal(card._isValidEntityId("javascript:alert(1)"), false);
});

test("Entity-ID-Sammlungen filtern ungültige Einträge und Duplikate", () => {
  const card = makeCard();
  const result = [...card._sanitizeEntityIdSet(["light.hall", "invalid", "light.hall", "sensor.temp"])];
  assert.deepEqual(result, ["light.hall", "sensor.temp"]);
});

test("State-Änderungen berücksichtigen nur sichtbare, registrierte Entitäten", () => {
  const card = makeCard();
  card._hiddenEntities = new Set(["sensor.hidden"]);
  card._hiddenDevices = new Set(["hidden-device"]);
  card._entities = [
    { entity_id: "light.changed" },
    { entity_id: "sensor.added" },
    { entity_id: "sensor.hidden" },
    { entity_id: "sensor.hidden_device", device_id: "hidden-device" },
    { entity_id: "sensor.disabled", disabled_by: "user" },
    { entity_id: "sensor.unchanged" },
  ];
  const previousStates = {
    "light.changed": { state: "off" },
    "sensor.hidden": { state: "1" },
    "sensor.hidden_device": { state: "1" },
    "sensor.disabled": { state: "1" },
    "sensor.unchanged": { state: "1" },
  };
  const currentStates = {
    "light.changed": { state: "on" },
    "sensor.added": { state: "1" },
    "sensor.hidden": { state: "2" },
    "sensor.hidden_device": { state: "2" },
    "sensor.disabled": { state: "2" },
    "sensor.unchanged": previousStates["sensor.unchanged"],
  };

  assert.deepEqual(
    card._changedEntities(previousStates, currentStates).map(entity => entity.entity_id),
    ["light.changed", "sensor.added"],
  );
});

test("Übersichts-Verbrauchswerte lassen sich auf betroffene Räume begrenzen", () => {
  const card = makeCard();
  const updatedAreas = [];
  const cards = ["kitchen", "living"].map(areaId => ({
    dataset: { areaCard: areaId },
    querySelector: () => null,
  }));
  card.shadowRoot = {
    querySelectorAll(selector) {
      return selector === ".area-card[data-area-card]" ? cards : [];
    },
  };
  card._areaEntities = areaId => {
    updatedAreas.push(areaId);
    return [];
  };
  card._roomDailyConsumptionText = () => "Keine Statistik";

  card._updateRoomDailyConsumptionValues(new Set(["living"]));

  assert.deepEqual(updatedAreas, ["living"]);
});

test("Service-Aufrufe erlauben nur die freigegebenen Dienste und Payloads", async () => {
  const card = makeCard();
  const calls = [];
  card._hass = { callService: (...args) => { calls.push(args); return Promise.resolve(); } };

  await card._callAllowedService("light", "turn_on", { entity_id: "light.hall", extra: "ignored" });
  assert.equal(calls[0][0], "light");
  assert.equal(calls[0][1], "turn_on");
  assert.equal(calls[0][2].entity_id, "light.hall");
  assert.equal("extra" in calls[0][2], false);

  await assert.rejects(card._callAllowedService("light", "delete", { entity_id: "light.hall" }), /Nicht freigegebener Dienst/);
  await assert.rejects(card._callAllowedService("switch", "turn_on", { entity_id: "light.hall" }), /stimmen nicht überein/);
  await assert.rejects(card._callAllowedService("climate", "set_temperature", { entity_id: "climate.bath", temperature: 150 }), /Ungültige Solltemperatur/);
});

test("Hintergrund-URLs erlauben nur sichere Quellen", () => {
  const card = makeCard();
  assert.match(card._backgroundStyle("--room-widget-background", "https://example.com/image.jpg"), /^--room-widget-background:url\("https:\/\//);
  assert.equal(card._backgroundStyle("--room-widget-background", "javascript:alert(1)"), "--room-widget-background:none");
  assert.equal(card._backgroundStyle("background-image", "https://example.com/image.jpg"), "");
  assert.match(card._backgroundStyle("--room-widget-background", "data:image/jpeg;base64,ZmFrZQ=="), /data:image\/jpeg;base64/);
});

test("Wetterbedingungen werden für Kopfzeile und Popup ins Deutsche übersetzt", () => {
  const card = makeCard();
  card._weatherEntity = () => ({
    state: "partlycloudy",
    attributes: { temperature: 18, temperature_unit: "°C" },
  });

  assert.equal(card._weatherText(), "Teilweise bewölkt · 18°C");
  assert.equal(card._weatherConditionText("lightning_rainy"), "Gewitter mit Regen");
  assert.equal(card._weatherConditionText("unavailable"), "Nicht verfügbar");
  assert.equal(card._weatherConditionText("custom-condition"), "custom-condition");
});

test("Raum-, Übersichts- und Zusammenfassungskacheln verwenden keine Kachel-Hintergrundbilder", () => {
  assert.doesNotMatch(source, /_tileBackgroundStyle|_backgroundForegroundImageMarkup|data-background-media-open/);
  const removedDefaults = [
    "room-bathroom.svg", "room-bedroom.svg", "room-garage.svg", "room-kitchen.svg", "room-living.svg", "room-office.svg", "room-widget-default.svg",
    "bathroom.webp", "bedroom.webp", "garage.webp", "kitchen.webp", "living.webp", "office.webp",
    "overview-climate.svg", "overview-contacts.svg", "overview-light.svg", "overview-switch.svg",
    "summary-autarky.svg", "summary-battery.svg", "summary-grid.svg", "summary-home.svg",
    "summary-solar.svg", "summary-wallbox.svg",
  ];
  for (const asset of removedDefaults) {
    assert.equal(fs.existsSync(path.join(__dirname, "../dist/smart-home-pro-assets", asset)), false, `${asset} sollte entfernt sein`);
  }
});

test("Raumübersicht zeigt alle nicht ausgeblendeten Raumkacheln", () => {
  const card = makeCard();
  card._hiddenRooms = new Set(["garage"]);
  card._roomOrder = { order: ["kitchen", "living"] };
  card._settings = { roomCustomBackgrounds: {} };
  card._prepareRoomDailyStatistics = () => {};
  card._areaEntities = () => [];
  card._roomScene = () => "living";
  card._roomContactSummary = () => ({ openCount: 0, label: "" });
  card._isPowerEntity = () => false;
  card._roomDailyConsumptionText = () => "";
  card._roomWidgetTitle = area => area.name;
  card._roomTemperatureBadgeMarkup = () => "";
  card._categoryFor = () => "";
  card._isContactEntity = () => false;
  card._isContactOpen = () => false;
  card._icon = () => "";
  card._esc = value => String(value);
  card._backgroundTileStyle = () => "";
  card._backgroundForegroundImageMarkup = () => "";
  const view = card._overviewView([
    { area_id: "living", name: "Wohnzimmer" },
    { area_id: "garage", name: "Garage" },
    { area_id: "kitchen", name: "Küche" },
  ], [], []);

  assert.match(view, /data-area-card="kitchen"/);
  assert.match(view, /data-area-card="living"/);
  assert.doesNotMatch(view, /data-area-card="garage"/);
});