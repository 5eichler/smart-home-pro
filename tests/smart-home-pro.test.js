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

test("Bildverarbeitung akzeptiert leeren MIME-Typ mit JPG-Endung und verkleinert bis zum Limit", async () => {
  const canvasWidths = [];
  sandbox.FileReader = class FileReaderStub {
    readAsDataURL() {
      this.result = "data:image/jpeg;base64,ZmFrZQ==";
      queueMicrotask(() => this.onload());
    }
  };
  sandbox.Image = class ImageStub {
    set src(value) {
      this.width = 2000;
      this.height = 1000;
      queueMicrotask(() => this.onload());
    }
  };
  sandbox.document.createElement = tag => {
    assert.equal(tag, "canvas");
    return {
      width: 0,
      height: 0,
      getContext: () => ({ drawImage() {} }),
      toDataURL() {
        canvasWidths.push(this.width);
        return `data:image/jpeg;base64,${"A".repeat(this.width > 1100 ? 145000 : 128)}`;
      },
    };
  };

  const card = makeCard();
  const result = await card._readTileBackgroundFile({ name: "background.jpg", type: "", size: 1024 });
  assert.match(result, /^data:image\/jpeg;base64,/);
  assert.ok(result.length <= 145000);
  assert.deepEqual(canvasWidths, [1400, 1400, 1400, 1400, 1400, 1050]);
  await assert.rejects(card._readTileBackgroundFile({ name: "background.svg", type: "image/svg+xml", size: 1024 }), /JPG-, PNG- oder WebP/);
});
