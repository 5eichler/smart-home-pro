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

test("Hintergrundbilder werden als Home-Assistant-Medien referenziert und sicher aufgelöst", async () => {
  const card = makeCard();
  card._resolvedBackgroundMediaUrls = new Map();
  card._pendingBackgroundMediaResolutions = new Map();
  const calls = [];
  card._hass = {
    callWS: async message => {
      calls.push(message);
      return { url: "/media/local/wohnzimmer.jpg", mime_type: "image/jpeg" };
    },
  };

  const mediaId = "media-source://media_source/local/wohnzimmer.jpg";
  assert.equal(card._isBackgroundMediaId(mediaId), true);
  assert.equal(card._isBackgroundMediaId("media-source://media_source/remote/wohnzimmer.jpg"), false);
  assert.equal(card._isBackgroundImageMedia({ title: "wohnzimmer.jpg" }), true);
  assert.equal(card._isBackgroundImageMedia({ title: "film.mp4", mime_type: "video/mp4" }), false);

  const url = await card._resolveBackgroundMediaUrl(mediaId);
  assert.equal(url, "http://home-assistant.local/media/local/wohnzimmer.jpg");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].type, "media_source/resolve_media");
  assert.equal(calls[0].media_content_id, mediaId);
  assert.match(card._backgroundStyle("--room-widget-background", mediaId), /\/media\/local\/wohnzimmer.jpg/);
  await assert.rejects(card._resolveBackgroundMediaUrl("media-source://media_source/remote/secret.jpg"), /Ungültige Media-Quelle/);
});

test("Hintergrundbilder bleiben auf Energie-Zusammenfassungskacheln beschränkt", () => {
  const card = makeCard();
  const tileMediaId = "media-source://media_source/local/solar.png";
  card._settings = {
    roomCustomBackgrounds: { living: "media-source://media_source/local/wohnzimmer.jpg" },
    tileBackgrounds: { "summary:solar": tileMediaId, "overview:climate": "media-source://media_source/local/klima.png" },
  };
  card._resolvedBackgroundMediaUrls = new Map([
    [tileMediaId, "http://home-assistant.local/media/local/solar.png"],
  ]);

  assert.doesNotMatch(card._tileBackgroundStyle("summary", "solar", "summary-solar.svg"), /wohnzimmer\.jpg|klima\.png/);
  assert.match(card._tileBackgroundStyle("summary", "solar", "summary-solar.svg"), /solar\.png/);
  assert.doesNotMatch(card._tileBackgroundStyle("overview", "climate", "overview-climate.svg"), /klima\.png/);
  assert.match(card._backgroundForegroundImageMarkup(tileMediaId), /<img[^>]+src="http:\/\/home-assistant\.local\/media\/local\/solar\.png"/);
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
