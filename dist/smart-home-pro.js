/* Smart Home Pro – dynamic Home Assistant Lovelace card
 * Reads areas, devices and entity assignments from Home Assistant registries.
 * No access token or external service required.
 */
const CARD_VERSION = "3.0.79";

const CATEGORY_DEFS = [
  { id: "light", label: "Licht", icon: "mdi:lightbulb-group", domains: ["light"] },
  { id: "switch", label: "Schalter", icon: "mdi:power-socket-eu", domains: ["switch", "input_boolean"] },
  { id: "climate", label: "Heizung & Klima", icon: "mdi:thermostat", domains: ["climate", "humidifier", "fan"] },
  { id: "energy", label: "PV & Energie", icon: "mdi:solar-power", domains: ["sensor", "number"] },
  { id: "sensor", label: "Sensoren", icon: "mdi:motion-sensor", domains: ["binary_sensor", "sensor"] },
  { id: "cover", label: "Rollläden", icon: "mdi:blinds", domains: ["cover"] },
  { id: "media", label: "Medien", icon: "mdi:cast", domains: ["media_player"] },
  { id: "other", label: "Weitere Geräte", icon: "mdi:devices", domains: [] },
];

const ENERGY_WORDS = /pv|solar|sonnen|batter|akku|energie|energy|leistung|verbrauch|einspeis|netzbezug|wallbox|laden|charging|power|kwh|kw\b/i;
const WEATHER_DOMAINS = ["weather"];
const ROOM_CAMERA_REFRESH_INTERVAL_MS = 10000;
// Resolve assets relative to the URL from which this ES module was loaded.
// This works with HACS URLs, including URLs that contain cache/version query parameters.
const CARD_SCRIPT_URL = import.meta.url;
const ASSET_DIRECTORY_URL = new URL(
  "./smart-home-pro-assets/",
  CARD_SCRIPT_URL
).href;


class SmartHomeProCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._homeAssistantLogThrottle = new Map();
    this._pendingHomeAssistantLogs = [];
    this._systemLogWriteFailureReported = false;
    this._registryLoadLogged = false;
    this._config = {};
    this._areas = [];
    this._devices = [];
    this._entities = [];
    this._entityById = new Map();
    this._deviceById = new Map();
    this._entitiesByArea = new Map();
    this._contactEntities = [];
    this._settingsSyncKey = "smart_home_pro_preferences_v1";
    this._settingsSyncReady = false;
    this._settingsSyncApplying = false;
    this._settingsSyncTimer = null;
    this._settingsSyncUnsubscribe = null;
    this._settingsSyncWriteQueue = Promise.resolve();
    this._selected = "overview";
    this._category = "all";
    this._page = "home";
    this._persistentSettingsStorageKey = "smart-home-pro-persistent-settings";
    this._persistentSettingsBackupKey = "smart-home-pro-persistent-settings-backup";
    this._settingsStorageKey = "smart-home-pro-settings-v1";
    this._settings = { compact: false, sidebarCollapsed: false };
    this._settingsTab = "general";
    try {
      const savedSettings = JSON.parse(this._readPersistentValue(this._settingsStorageKey) || "{}");
      this._settings = { ...this._settings, ...(savedSettings.settings || {}) };
      if (!this._settings.roomTitles || typeof this._settings.roomTitles !== "object" || Array.isArray(this._settings.roomTitles)) this._settings.roomTitles = {};
      this._settings.roomTitles = Object.fromEntries(Object.entries(this._settings.roomTitles).slice(0, 200).filter(([key, value]) => /^[a-z0-9_-]{1,128}$/i.test(key) && typeof value === "string").map(([key, value]) => [key, value.slice(0, 80)]));
      this._settings.roomBackgrounds = {};
      this._settings.roomCustomBackgrounds = {};
      this._settings.tileBackgrounds = {};
      this._settings.compact = this._settings.compact === true;
      this._settings.sidebarCollapsed = this._settings.sidebarCollapsed === true;
      this._settings.disabledToggleEntities = [...this._sanitizeEntityIdSet(this._settings.disabledToggleEntities)];
      this._settings.powerButtonEntities = [...this._sanitizeEntityIdSet(this._settings.powerButtonEntities)].filter(id => ["light", "switch", "input_boolean"].includes(id.split(".")[0])).slice(0, 100);
      this._settingsTab = ["general", "visibility", "controls", "energy"].includes(savedSettings.tab) ? savedSettings.tab : "general";
    } catch (err) { this._logHomeAssistant("warning", "Gespeicherte Einstellungen konnten nicht gelesen werden", err); }
    this._hiddenEntities = new Set();
    this._hiddenDevices = new Set();
    this._hiddenRooms = new Set();
    try {
      const savedRooms = JSON.parse(this._readPersistentValue("smart-home-pro-hidden-rooms-v1") || "[]");
      this._hiddenRooms = this._sanitizeStringSet(savedRooms);
    } catch (err) {
      this._logHomeAssistant("warning", "Einstellungen zum Ausblenden von Raumkacheln konnten nicht gelesen werden", err);
    }
    this._collapsedHideDevices = new Set();
    try {
      const savedCollapsed = JSON.parse(this._readPersistentValue("smart-home-pro-hide-collapsed-v1") || "[]");
      this._collapsedHideDevices = this._sanitizeStringSet(savedCollapsed);
    } catch (err) { /* optionale UI-Präferenz */ }
    this._expandedHideRooms = new Set();
    try {
      const savedExpandedRooms = JSON.parse(this._readPersistentValue("smart-home-pro-hide-expanded-rooms-v1") || "[]");
      this._expandedHideRooms = this._sanitizeStringSet(savedExpandedRooms);
    } catch (err) { /* optionale UI-Präferenz */ }
    this._hiddenStorageKey = "smart-home-pro-hidden-v1";
    try {
      const saved = JSON.parse(this._readPersistentValue(this._hiddenStorageKey) || "{}");
      this._hiddenEntities = this._sanitizeEntityIdSet(saved.entities);
      this._hiddenDevices = this._sanitizeStringSet(saved.devices);
    } catch (err) {
      this._logHomeAssistant("warning", "Einstellungen zum Ausblenden von Geräten konnten nicht gelesen werden", err);
    }
    this._activeRoomPopup = null;
    this._expandedRoomDeviceLists = new Set();
    try {
      const savedExpandedRoomLists = JSON.parse(this._readPersistentValue("smart-home-pro-room-device-list-expanded-v1") || "[]");
      this._expandedRoomDeviceLists = this._sanitizeStringSet(savedExpandedRoomLists);
    } catch (err) { /* optionale UI-Präferenz */ }
    this._expandedOverviewDeviceLists = new Set();
    try {
      const savedExpandedOverviewLists = JSON.parse(this._readPersistentValue("smart-home-pro-overview-device-list-expanded-v1") || "[]");
      this._expandedOverviewDeviceLists = this._sanitizeStringSet(savedExpandedOverviewLists);
    } catch (err) { /* optionale UI-Präferenz */ }
    this._activeOverviewPopup = null;
    this._headerPopup = null;
    this._headerForecast = [];
    this._calendarEvents = [];
    const storedWeatherEntity = this._readPersistentValue("smart-home-pro-weather-entity-v1") || "";
    this._headerWeatherEntity = this._isValidEntityId(storedWeatherEntity) && storedWeatherEntity.startsWith("weather.") ? storedWeatherEntity : "";
    const storedInternetSpeedEntity = this._readPersistentValue("smart-home-pro-internet-speed-entity-v1") || "";
    this._internetSpeedEntity = this._isValidEntityId(storedInternetSpeedEntity) && storedInternetSpeedEntity.startsWith("sensor.") ? storedInternetSpeedEntity : "";
    const storedNinaEntity = this._readPersistentValue("smart-home-pro-nina-entity-v1") || "";
    this._ninaEntity = this._isValidEntityId(storedNinaEntity) ? storedNinaEntity : "";
    this._ninaWarningDetails = [];
    this._ninaDetailsRequestId = 0;
    this._roomOrderKey = "smart-home-pro-room-order-v1";
    try {
      const storedOrder = JSON.parse(this._readPersistentValue(this._roomOrderKey) || "{}");
      this._roomOrder = storedOrder && typeof storedOrder === "object" && !Array.isArray(storedOrder)
        ? Object.fromEntries(Object.entries(storedOrder).slice(0, 200).filter(([key, value]) => /^[a-z0-9_-]{1,128}$/i.test(key) && Array.isArray(value)).map(([key, value]) => [key, value.slice(0, 200).filter(id => typeof id === "string" && /^[a-z0-9_-]{1,128}$/i.test(id))]))
        : {};
    } catch(e) { this._roomOrder = {}; }
    this._roomWidgetOrderKey = "smart-home-pro-room-widget-order-v1";
    try {
      const savedWidgetOrder = JSON.parse(this._readPersistentValue(this._roomWidgetOrderKey) || "{}");
      this._roomWidgetOrder = savedWidgetOrder && typeof savedWidgetOrder === "object" && !Array.isArray(savedWidgetOrder)
        ? Object.fromEntries(Object.entries(savedWidgetOrder).slice(0, 200).filter(([key, value]) => /^[a-z0-9_-]{1,128}$/i.test(key) && Array.isArray(value)).map(([key, value]) => [key, value.slice(0, 100).filter(id => typeof id === "string" && /^[a-z0-9_-]{1,128}$/i.test(id))]))
        : {};
    } catch (err) {
      this._logHomeAssistant("warning", "Gespeicherte Raum-Widget-Reihenfolge konnte nicht gelesen werden", err);
      this._roomWidgetOrder = {};
    }
    this._editingRoomWidgetOrder = false;
    this._roomCameraTimer = null;
    this._vehiclePopupDevice = null;
    this._headerDataLoaded = false;
    this._vehicleStorageKey = "smart-home-pro-vehicles-v1";
    try { this._vehicleDeviceIds = this._sanitizeStringSet(JSON.parse(this._readPersistentValue(this._vehicleStorageKey) || "[]")); } catch(e) { this._vehicleDeviceIds = new Set(); }
    this._page = "home";
    this._energyConfigStorageKey = "smart-home-pro-energy-entity-config-v1";
    this._energyConfigBackupKey = "smart-home-pro-energy-config-backup";
    this._energyConfig = { solar: "", grid: "", battery: "", home: "", wallbox: "", battery_soc: "", invert: {} };
    try {
      const primary = JSON.parse(this._readPersistentValue(this._energyConfigStorageKey) || "null");
      const backup = JSON.parse(this._readPersistentValue(this._energyConfigBackupKey) || "null");
      const mergedEnergyConfig = { ...(backup || {}), ...(primary || {}) };
      this._energyConfig = {
        solar: typeof mergedEnergyConfig.solar === "string" ? mergedEnergyConfig.solar : "",
        grid: typeof mergedEnergyConfig.grid === "string" ? mergedEnergyConfig.grid : "",
        battery: typeof mergedEnergyConfig.battery === "string" ? mergedEnergyConfig.battery : "",
        home: typeof mergedEnergyConfig.home === "string" ? mergedEnergyConfig.home : "",
        wallbox: typeof mergedEnergyConfig.wallbox === "string" ? mergedEnergyConfig.wallbox : "",
        battery_soc: typeof mergedEnergyConfig.battery_soc === "string" ? mergedEnergyConfig.battery_soc : "",
        names: mergedEnergyConfig.names && typeof mergedEnergyConfig.names === "object" && !Array.isArray(mergedEnergyConfig.names) ? mergedEnergyConfig.names : {},
        invert: { ...(backup?.invert || {}), ...(primary?.invert || {}) },
      };
      for (const role of ["solar", "grid", "battery", "home", "wallbox", "battery_soc"]) {
        if (!this._isValidEntityId(this._energyConfig[role])) this._energyConfig[role] = "";
      }
      this._energyConfig.invert = this._energyConfig.invert && typeof this._energyConfig.invert === "object" && !Array.isArray(this._energyConfig.invert)
        ? Object.fromEntries(Object.entries(this._energyConfig.invert).slice(0, 100).filter(([key, value]) => this._isValidEntityId(key) && typeof value === "boolean"))
        : {};
      this._energyConfig.names = this._sanitizeEntityMap(this._energyConfig.names);
      if (primary) this._writePersistentValue(this._energyConfigBackupKey, JSON.stringify(primary));
    } catch(e) {}
    this._energyDeviceStorageKey = "smart-home-pro-energy-devices-v1";
    this._energyDisplayIds = new Set();
    this._distributionDeviceStorageKey = "smart-home-pro-distribution-devices-v1";
    this._distributionDeviceIds = new Set();
    this._distributionSelectionConfigured = false;
    this._energySummaryPeriodStorageKey = "smart-home-pro-energy-summary-periods-v1";
    this._energySummaryPeriod = "day";
    this._energyPowerPeriodStorageKey = "smart-home-pro-energy-power-period-v1";
    this._energyPowerPeriod = "day";
    this._energyBreakdownPeriodStorageKey = "smart-home-pro-energy-breakdown-period-v1";
    this._energyBreakdownModeStorageKey = "smart-home-pro-energy-breakdown-mode-v1";
    this._energyBreakdownDeviceStorageKey = "smart-home-pro-energy-breakdown-devices-v1";
    this._energyBreakdownDeviceIds = new Set();
    this._energyBreakdownSelectionConfigured = false;
    this._energyBreakdownPeriod = "day";
    this._energyBreakdownMode = "percent";
    this._powerDistributionMode = "percent";
    try {
      const savedPeriod = JSON.parse(this._readPersistentValue(this._energySummaryPeriodStorageKey) || "null");
      const legacyPeriods = savedPeriod && typeof savedPeriod === "object" ? Object.values(savedPeriod).filter(value => ["day", "month", "year"].includes(value)) : [];
      if (["day", "month", "year"].includes(savedPeriod)) this._energySummaryPeriod = savedPeriod;
      else if (legacyPeriods.length && legacyPeriods.every(value => value === legacyPeriods[0])) this._energySummaryPeriod = legacyPeriods[0];
      const savedPowerPeriod = JSON.parse(this._readPersistentValue(this._energyPowerPeriodStorageKey) || "null");
      if (["day", "month", "year"].includes(savedPowerPeriod)) this._energyPowerPeriod = savedPowerPeriod;
      const savedBreakdownPeriod = JSON.parse(this._readPersistentValue(this._energyBreakdownPeriodStorageKey) || "null");
      if (["day", "month", "year"].includes(savedBreakdownPeriod)) this._energyBreakdownPeriod = savedBreakdownPeriod;
      const savedBreakdownMode = JSON.parse(this._readPersistentValue(this._energyBreakdownModeStorageKey) || "null");
      if (["percent", "value"].includes(savedBreakdownMode)) this._energyBreakdownMode = savedBreakdownMode;
    } catch (err) { this._logHomeAssistant("warning", "Gespeicherter Zeitraum der Energieanzeige konnte nicht gelesen werden", err); }
    this._energySummaryStatsCache = new Map();
    this._energySummaryStatsLoading = new Set();
    this._energySummaryStatsErrors = new Map();
    this._roomDailyEnergyStatsCache = new Map();
    this._roomDailyEnergyStatsLoading = new Set();
    this._roomDailyEnergyStatsErrors = new Map();
    this._roomDailyEnergyStatisticsKey = null;
    this._roomDailyPowerStatisticsKey = null;
    try {
      const savedEnergyIds = JSON.parse(this._readPersistentValue(this._energyDeviceStorageKey) || "null");
      if (Array.isArray(savedEnergyIds)) this._energyDisplayIds = this._sanitizeEntityIdSet(savedEnergyIds);
    } catch (err) { this._logHomeAssistant("warning", "Gespeicherte Auswahl zusätzlicher Leistungssensoren konnte nicht gelesen werden", err); }
    try {
      const savedDistributionIds = JSON.parse(this._readPersistentValue(this._distributionDeviceStorageKey) || "null");
      if (Array.isArray(savedDistributionIds)) {
        this._distributionDeviceIds = this._sanitizeEntityIdSet(savedDistributionIds);
        this._distributionSelectionConfigured = true;
      }
    } catch (err) { this._logHomeAssistant("warning", "Gespeicherte Auswahl für die Leistungsverteilung konnte nicht gelesen werden", err); }
    this._lastRegistryLoad = 0;
    this._dashboardRefreshRunning = false;
    this._timer = null;
    this._distributionRefreshTimer = null;
    this._fullscreenChangeHandler = () => this._render();
    this._migratePersistentSettings();
  }

  _isValidEntityId(value) {
    return typeof value === "string" && /^[a-z_][a-z0-9_]*\.[a-z0-9_]+$/i.test(value) && value.length <= 255;
  }

  _sanitizeStringSet(value, maxItems = 1000) {
    if (!Array.isArray(value)) return new Set();
    return new Set(value.slice(0, maxItems).filter(item =>
      typeof item === "string" && item.length <= 255 && /^[a-z0-9_.:-]+$/i.test(item)
    ));
  }

  _sanitizeEntityIdSet(value, maxItems = 1000) {
    if (!Array.isArray(value)) return new Set();
    return new Set(value.slice(0, maxItems).filter(item => this._isValidEntityId(item)));
  }

  _sanitizeEntityMap(value, maxItems = 500) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).slice(0, maxItems).filter(([key, val]) =>
      this._isValidEntityId(key) && typeof val === "string" && val.length <= 120
    ));
  }

  _safeCameraUrl(value) {
    if (typeof value !== "string" || !value.trim() || value.length > 4096) return "";
    try {
      const raw = value.trim();
      // Camera proxy paths are same-origin. Reject protocol-relative URLs, credentials,
      // data/blob/javascript schemes, and any remote host.
      if (raw.startsWith("//")) return "";
      const url = new URL(raw, window.location.href);
      if (!(["http:", "https:"].includes(url.protocol)) || url.origin !== window.location.origin) return "";
      if (url.username || url.password) return "";
      if (!url.pathname.startsWith("/api/" ) && !url.pathname.startsWith("/local/")) return "";
      return url.href;
    } catch (err) {
      return "";
    }
  }

  async _callAllowedService(domain, service, data = {}) {
    if (!this._hass?.callService) throw new Error("Home Assistant ist nicht verfügbar.");
    const allowed = {
      system_log: ["write"],
      climate: ["set_temperature", "set_hvac_mode"],
      light: ["turn_on", "turn_off"],
      switch: ["turn_on", "turn_off"],
      input_boolean: ["turn_on", "turn_off"],
    };
    if (!allowed[domain]?.includes(service)) throw new Error(`Nicht freigegebener Dienst: ${domain}.${service}`);
    const input = data && typeof data === "object" && !Array.isArray(data) ? data : {};
    let payload;
    if (domain === "system_log") {
      payload = { logger: "smart_home_pro", level: ["debug", "info", "warning", "error"].includes(input.level) ? input.level : "warning", message: String(input.message || "").slice(0, 1000) };
    } else {
      if (!this._isValidEntityId(input.entity_id)) throw new Error("Ungültige Entity-ID.");
      if (input.entity_id.split(".")[0] !== domain) throw new Error("Service-Domain und Entity-Domain stimmen nicht überein.");
      payload = { entity_id: input.entity_id };
      if (domain === "climate" && service === "set_temperature") {
        const temperature = Number(input.temperature);
        if (!Number.isFinite(temperature) || temperature < -50 || temperature > 100) throw new Error("Ungültige Solltemperatur.");
        payload.temperature = temperature;
      }
      if (domain === "climate" && service === "set_hvac_mode") {
        if (typeof input.hvac_mode !== "string" || !/^[a-z0-9_ -]{1,40}$/i.test(input.hvac_mode)) throw new Error("Ungültiger Klimamodus.");
        payload.hvac_mode = input.hvac_mode;
      }
    }
    return this._hass.callService(domain, service, payload);
  }

  _logHomeAssistant(level, message, error = null) {
    const detail = error
      ? String(error instanceof Error ? error.message : error).slice(0, 800)
      : "";
    const logMessage = `Smart Home Pro: ${message}${detail ? ` — ${detail}` : ""}`;
    if (!this._hass?.callService) {
      if (!this._pendingHomeAssistantLogs.some(entry => entry.logMessage === logMessage)) {
        this._pendingHomeAssistantLogs.push({ level, logMessage });
      }
      return;
    }
    this._writeHomeAssistantLog(level, logMessage);
  }

  _writeHomeAssistantLog(level, logMessage) {
    if (!this._hass?.callService) return;
    const key = `${level}:${logMessage}`;
    const now = Date.now();
    const previous = this._homeAssistantLogThrottle.get(key);
    if (previous && now - previous < 300000) return;
    this._homeAssistantLogThrottle.set(key, now);
    if (this._homeAssistantLogThrottle.size > 100) {
      for (const [entry, timestamp] of this._homeAssistantLogThrottle) {
        if (now - timestamp >= 300000) this._homeAssistantLogThrottle.delete(entry);
      }
    }

    try {
      Promise.resolve(this._callAllowedService("system_log", "write", {
        level,
        logger: "smart_home_pro",
        message: logMessage,
      })).catch(writeError => {
        if (this._systemLogWriteFailureReported) return;
        this._systemLogWriteFailureReported = true;
      });
    } catch (writeError) {
      if (this._systemLogWriteFailureReported) return;
      this._systemLogWriteFailureReported = true;
    }
  }

  _flushPendingHomeAssistantLogs() {
    const pending = this._pendingHomeAssistantLogs.splice(0);
    pending.forEach(entry => this._writeHomeAssistantLog(entry.level, entry.logMessage));
  }

  _readPersistentValue(key) {
    try {
      const current = window.localStorage.getItem(key);
      if (current !== null) return current.length <= 2000000 ? current : null;
    } catch (err) {
      this._logHomeAssistant("warning", `Einstellung "${key}" konnte nicht gelesen werden`, err);
    }
    for (const storageKey of [this._persistentSettingsStorageKey, this._persistentSettingsBackupKey]) {
      try {
        const raw = window.localStorage.getItem(storageKey) || "{}";
        if (raw.length > 2000000) continue;
        const stored = JSON.parse(raw);
        if (typeof stored.values?.[key] === "string" && stored.values[key].length <= 2000000) return stored.values[key];
      } catch (err) {
        this._logHomeAssistant("warning", `Sicherung "${storageKey}" konnte nicht gelesen werden`, err);
      }
    }
    return null;
  }

  _writePersistentValue(key, value) {
    // Reject invalid keys/values before touching either the primary store or backup.
    if (typeof key !== "string" || !/^[a-z0-9_-]{1,120}$/i.test(key) ||
        typeof value !== "string" || value.length > 2000000) return;
    try {
      window.localStorage.setItem(key, value);
    } catch (err) {
      this._logHomeAssistant("warning", `Einstellung "${key}" konnte nicht gespeichert werden`, err);
    }
    try {
      const values = {};
      for (const storageKey of [this._persistentSettingsStorageKey, this._persistentSettingsBackupKey]) {
        const raw = window.localStorage.getItem(storageKey) || "{}";
        if (raw.length > 2000000) continue;
        const stored = JSON.parse(raw);
        if (stored.values && typeof stored.values === "object" && !Array.isArray(stored.values)) {
          for (const [storedKey, storedValue] of Object.entries(stored.values)) {
            if (typeof storedKey === "string" && /^[a-z0-9_-]{1,120}$/i.test(storedKey) && typeof storedValue === "string" && storedValue.length <= 2000000) values[storedKey] = storedValue;
          }
        }
      }
      values[key] = value;
      const snapshot = JSON.stringify({ version: 1, values });
      if (snapshot.length <= 2000000) {
        window.localStorage.setItem(this._persistentSettingsStorageKey, snapshot);
        window.localStorage.setItem(this._persistentSettingsBackupKey, snapshot);
      }
    } catch (err) {
      this._logHomeAssistant("warning", "Sicherung der Einstellungen konnte nicht aktualisiert werden", err);
    }
    if (this._settingsSyncReady && !this._settingsSyncApplying) this._scheduleSettingsSync();
  }

  _readLocalSettingsSnapshot() {
    try {
      const raw = window.localStorage.getItem(this._persistentSettingsStorageKey) || window.localStorage.getItem(this._persistentSettingsBackupKey) || "{}";
      if (raw.length > 2000000) return { version: 1, values: {} };
      const parsed = JSON.parse(raw);
      const values = parsed?.values && typeof parsed.values === "object" && !Array.isArray(parsed.values) ? parsed.values : {};
      return { version: 1, values: Object.fromEntries(Object.entries(values).filter(([key, value]) => /^[a-z0-9_-]{1,120}$/i.test(key) && typeof value === "string" && value.length <= 2000000)) };
    } catch (_) { return { version: 1, values: {} }; }
  }

  _applySettingsSnapshot(snapshot) {
    const values = snapshot?.values;
    if (!values || typeof values !== "object" || Array.isArray(values)) return false;
    const clean = Object.fromEntries(Object.entries(values).slice(0, 40).filter(([key, value]) => /^[a-z0-9_-]{1,120}$/i.test(key) && typeof value === "string" && value.length <= 2000000));
    this._settingsSyncApplying = true;
    try {
      for (const [key, value] of Object.entries(clean)) window.localStorage.setItem(key, value);
      const parse = (key, fallback) => { try { return JSON.parse(clean[key] ?? window.localStorage.getItem(key) ?? JSON.stringify(fallback)); } catch (_) { return fallback; } };
      const savedSettings = parse(this._settingsStorageKey, {});
      const rawSettings = savedSettings?.settings && typeof savedSettings.settings === "object" && !Array.isArray(savedSettings.settings) ? savedSettings.settings : {};
      this._settings = { compact: rawSettings.compact === true, sidebarCollapsed: rawSettings.sidebarCollapsed === true, ...rawSettings };
      this._settings.roomTitles = Object.fromEntries(Object.entries(this._settings.roomTitles || {}).slice(0, 200).filter(([k,v]) => /^[a-z0-9_-]{1,128}$/i.test(k) && typeof v === "string").map(([k,v]) => [k,v.slice(0,80)]));
      this._settings.roomBackgrounds = {};
      this._settings.roomCustomBackgrounds = {};
      this._settings.tileBackgrounds = {};
      this._settings.disabledToggleEntities = [...this._sanitizeEntityIdSet(this._settings.disabledToggleEntities)];
      this._settings.powerButtonEntities = [...this._sanitizeEntityIdSet(this._settings.powerButtonEntities)].filter(id => ["light", "switch", "input_boolean"].includes(id.split(".")[0])).slice(0, 100);
      this._settingsTab = ["general", "visibility", "controls", "energy"].includes(savedSettings?.tab) ? savedSettings.tab : this._settingsTab;
      const hidden = parse(this._hiddenStorageKey, {});
      this._hiddenEntities = this._sanitizeEntityIdSet(hidden?.entities);
      this._hiddenDevices = this._sanitizeStringSet(hidden?.devices);
      this._hiddenRooms = this._sanitizeStringSet(parse("smart-home-pro-hidden-rooms-v1", []));
      this._collapsedHideDevices = this._sanitizeStringSet(parse("smart-home-pro-hide-collapsed-v1", []));
      this._expandedHideRooms = this._sanitizeStringSet(parse("smart-home-pro-hide-expanded-rooms-v1", []));
      this._expandedRoomDeviceLists = this._sanitizeStringSet(parse("smart-home-pro-room-device-list-expanded-v1", []));
      this._expandedOverviewDeviceLists = this._sanitizeStringSet(parse("smart-home-pro-overview-device-list-expanded-v1", []));
      this._headerWeatherEntity = this._isValidEntityId(clean["smart-home-pro-weather-entity-v1"] || this._headerWeatherEntity) && (clean["smart-home-pro-weather-entity-v1"] || this._headerWeatherEntity).startsWith("weather.") ? (clean["smart-home-pro-weather-entity-v1"] || this._headerWeatherEntity) : "";
      const nina = clean["smart-home-pro-nina-entity-v1"] || this._ninaEntity;
      if (this._isValidEntityId(nina)) this._ninaEntity = nina;
      const roomOrder = parse(this._roomOrderKey, {});
      this._roomOrder = roomOrder && typeof roomOrder === "object" && !Array.isArray(roomOrder)
        ? Object.fromEntries(Object.entries(roomOrder).slice(0,200).filter(([k,v]) => /^[a-z0-9_-]{1,128}$/i.test(k) && Array.isArray(v)).map(([k,v]) => [k,v.slice(0,200).filter(id => typeof id === "string" && /^[a-z0-9_-]{1,128}$/i.test(id))])) : {};
      const widgetOrder = parse(this._roomWidgetOrderKey, {});
      this._roomWidgetOrder = widgetOrder && typeof widgetOrder === "object" && !Array.isArray(widgetOrder)
        ? Object.fromEntries(Object.entries(widgetOrder).slice(0,200).filter(([k,v]) => /^[a-z0-9_-]{1,128}$/i.test(k) && Array.isArray(v)).map(([k,v]) => [k,v.slice(0,100).filter(id => typeof id === "string" && /^[a-z0-9_-]{1,128}$/i.test(id))])) : {};
      this._vehicleDeviceIds = this._sanitizeStringSet(parse(this._vehicleStorageKey, []));
      const energy = parse(this._energyConfigStorageKey, this._energyConfig);
      if (energy && typeof energy === "object" && !Array.isArray(energy)) {
        const next = { ...this._energyConfig, ...energy };
        for (const role of ["solar", "grid", "battery", "home", "wallbox", "battery_soc"]) if (!this._isValidEntityId(next[role])) next[role] = "";
        next.invert = next.invert && typeof next.invert === "object" && !Array.isArray(next.invert) ? Object.fromEntries(Object.entries(next.invert).slice(0,100).filter(([k,v]) => this._isValidEntityId(k) && typeof v === "boolean")) : {};
        next.names = this._sanitizeEntityMap(next.names);
        this._energyConfig = next;
      }
      this._energyDisplayIds = this._sanitizeEntityIdSet(parse(this._energyDeviceStorageKey, []));
      const distributionIds = parse(this._distributionDeviceStorageKey, null);
      this._distributionSelectionConfigured = Array.isArray(distributionIds);
      this._distributionDeviceIds = this._sanitizeEntityIdSet(distributionIds);
      const period = parse(this._energySummaryPeriodStorageKey, this._energySummaryPeriod);
      if (["day", "month", "year"].includes(period)) this._energySummaryPeriod = period;
      const powerPeriod = parse(this._energyPowerPeriodStorageKey, this._energyPowerPeriod);
      if (["day", "month", "year"].includes(powerPeriod)) this._energyPowerPeriod = powerPeriod;
      const breakdownPeriod = parse(this._energyBreakdownPeriodStorageKey, this._energyBreakdownPeriod);
      if (["day", "month", "year"].includes(breakdownPeriod)) this._energyBreakdownPeriod = breakdownPeriod;
      const breakdownMode = parse(this._energyBreakdownModeStorageKey, this._energyBreakdownMode);
      if (["percent", "value"].includes(breakdownMode)) this._energyBreakdownMode = breakdownMode;
      const breakdownDeviceIds = parse(this._energyBreakdownDeviceStorageKey, null);
      this._energyBreakdownSelectionConfigured = Array.isArray(breakdownDeviceIds);
      this._energyBreakdownDeviceIds = this._sanitizeEntityIdSet(breakdownDeviceIds);
      this._roomOrder = this._roomOrder || {};
      return true;
    } catch (err) {
      this._logHomeAssistant("warning", "Synchronisierte Einstellungen konnten nicht übernommen werden", err);
      return false;
    } finally { this._settingsSyncApplying = false; }
  }

  _scheduleSettingsSync() {
    if (!this._settingsSyncReady || !this._hass?.callWS || this._settingsSyncApplying) return;
    if (this._settingsSyncTimer) window.clearTimeout(this._settingsSyncTimer);
    this._settingsSyncTimer = window.setTimeout(() => {
      this._settingsSyncTimer = null;
      const snapshot = this._readLocalSettingsSnapshot();
      if (JSON.stringify(snapshot).length > 2000000) return;
      this._settingsSyncWriteQueue = this._settingsSyncWriteQueue
        .catch(() => {})
        .then(() => this._hass?.callWS({ type: "frontend/set_user_data", key: this._settingsSyncKey, value: snapshot }))
        .catch(err => this._logHomeAssistant("warning", "Einstellungen konnten nicht mit dem Home-Assistant-Benutzerkonto synchronisiert werden", err));
    }, 500);
  }

  async _initSettingsSync() {
    if (this._settingsSyncStarted || !this._hass?.callWS) return;
    this._settingsSyncStarted = true;
    try {
      const response = await this._hass.callWS({ type: "frontend/get_user_data", key: this._settingsSyncKey });
      const remote = response?.value;
      if (remote?.values && typeof remote.values === "object" && !Array.isArray(remote.values)) {
        this._applySettingsSnapshot(remote);
      } else {
        // First activation: migrate this browser's existing preferences to the HA user store.
        this._settingsSyncReady = true;
        this._scheduleSettingsSync();
      }
      this._settingsSyncReady = true;
      if (this._hass?.connection?.subscribeMessage) {
        const unsubscribe = await this._hass.connection.subscribeMessage(message => {
          const incoming = message?.value;
          if (incoming?.values && typeof incoming.values === "object") {
            this._applySettingsSnapshot(incoming);
            if (this._page !== "settings") this._render();
          }
        }, { type: "frontend/subscribe_user_data", key: this._settingsSyncKey });
        if (typeof unsubscribe === "function") this._settingsSyncUnsubscribe = unsubscribe;
      }
      if (this._page !== "settings") this._render();
    } catch (err) {
      // Older HA releases may not expose frontend user storage; local storage remains functional.
      this._settingsSyncReady = false;
      this._logHomeAssistant("warning", "Benutzersynchronisierung nicht verfügbar; lokale Speicherung bleibt aktiv", err);
    }
  }

  _migratePersistentSettings() {
    const keys = [
      this._settingsStorageKey,
      "smart-home-pro-hide-collapsed-v1",
      "smart-home-pro-hide-expanded-rooms-v1",
      "smart-home-pro-hidden-rooms-v1",
      "smart-home-pro-room-device-list-expanded-v1",
      "smart-home-pro-overview-device-list-expanded-v1",
      "smart-home-pro-room-device-list-expanded-v1",
      this._hiddenStorageKey,
      "smart-home-pro-weather-entity-v1",
      "smart-home-pro-nina-entity-v1",
      this._roomOrderKey,
      this._roomWidgetOrderKey,
      this._vehicleStorageKey,
      this._energyConfigStorageKey,
      this._energyConfigBackupKey,
      this._energyDeviceStorageKey,
      this._distributionDeviceStorageKey,
      this._energySummaryPeriodStorageKey,
      this._energyPowerPeriodStorageKey,
      this._energyBreakdownPeriodStorageKey,
      this._energyBreakdownModeStorageKey,
    ];
    try {
      const values = {};
      for (const storageKey of [this._persistentSettingsBackupKey, this._persistentSettingsStorageKey]) {
        const raw = window.localStorage.getItem(storageKey) || "{}";
        if (raw.length > 2000000) continue;
        const stored = JSON.parse(raw);
        if (stored.values && typeof stored.values === "object" && !Array.isArray(stored.values)) {
          for (const [storedKey, storedValue] of Object.entries(stored.values)) {
            if (typeof storedKey === "string" && storedKey.length <= 120 && typeof storedValue === "string" && storedValue.length <= 2000000) values[storedKey] = storedValue;
          }
        }
      }
      for (const key of keys) {
        const value = window.localStorage.getItem(key);
        if (value !== null && value.length <= 2000000) values[key] = value;
      }
      const snapshot = JSON.stringify({ version: 1, values });
      window.localStorage.setItem(this._persistentSettingsStorageKey, snapshot);
      window.localStorage.setItem(this._persistentSettingsBackupKey, snapshot);
    } catch (err) {
      this._logHomeAssistant("warning", "Vorhandene Einstellungen konnten nicht gesichert werden", err);
    }
  }

  setConfig(config) {
    this._config = {
      title: "Smart Home Pro",
      weather_entity: "",
      user_name: "",
      ...config,
    };
    this._render();
  }

  connectedCallback() {
    document.addEventListener("fullscreenchange", this._fullscreenChangeHandler);
    this._syncRoomCameraRefresh();
    if (!this._distributionRefreshTimer) this._distributionRefreshTimer = window.setInterval(() => this._updatePowerDistributionWidget(), 60000);
  }

  set hass(hass) {
    const previousStates = this._hass?.states;
    const previousNinaState = previousStates?.[this._ninaEntity];
    this._hass = hass;
    this._initSettingsSync();
    this._flushPendingHomeAssistantLogs();
    this._syncToggleControlStates(previousStates);
    const currentNinaState = hass.states?.[this._ninaEntity];
    const ninaDeviceId = this._entityById.get(this._ninaEntity)?.device_id;
    const ninaWarningEntities = ninaDeviceId
      ? this._entities.filter(entity => entity.device_id === ninaDeviceId && entity.entity_id.startsWith("binary_sensor."))
      : [];
    const ninaWarningChanged = ninaWarningEntities.some(entity => {
      const previous = previousStates?.[entity.entity_id];
      const current = hass.states?.[entity.entity_id];
      return previous?.state !== current?.state || previous?.attributes?.id !== current?.attributes?.id;
    }) || (previousNinaState && currentNinaState &&
      (previousNinaState.state !== currentNinaState.state || previousNinaState.attributes?.id !== currentNinaState.attributes?.id));
    if (ninaWarningChanged) {
      this._ninaWarningDetails = [];
      this.shadowRoot?.querySelector('[data-header-popup="weather"]')?.classList.toggle("alert-active", this._hasNinaWarning());
      if (this._headerPopup === "weather") this._loadNinaWarningDetails();
    }
    this._updateOpenContactAlert();
    this._updateInternetSpeedDisplay();
    if (!this._loaded && hass) {
      this._loaded = true;
      this._loadRegistries();
      this._loadHeaderData();
      this._timer = window.setInterval(() => this._updateClock(), 30000);
      this._missingRetryTimer = window.setInterval(() => this._retryMissingEntityData(), 60000);
    }

    if (this._activeOverviewPopup === "open-contact") {
      this._render();
      return;
    }

    // Home Assistant ruft den hass-Setter bei praktisch jeder Zustandsänderung auf.
    // Die Einstellungsansicht benötigt dafür keinen vollständigen Neuaufbau:
    // _render() sichert Fokus, Eingabewert und Scrollposition bei notwendigen
    // Neudarstellungen zusätzlich ab. So bleiben Eingaben auch bei HA-Updates stabil.
    if (this._page === "settings") return;

    // Auf der Raumübersicht sind die Kacheln jedoch statisch; ein kompletter
    // innerHTML-Neuaufbau würde ihre Hintergrundbilder ständig neu dekodieren
    // und kann dadurch wie ein Blinken wirken. Die Übersicht wird daher nicht
    // bei jedem Entity-Update neu aufgebaut. Navigation/Benutzeraktionen rendern
    // weiterhin regulär; Uhrzeit wird separat aktualisiert.
    if (this._page === "energy") {
      this._updateEnergyFlowAnimations();
      this._updateEnergySummaryValues();
      this._updateEnergyPowerBadges();
      return;
    }
    if (this._page === "home" && this._selected === "overview") {
      this._updateOverviewActivityIcons();
      return;
    }
    if (this._page === "vehicles") return;

    this._scheduleStateRender();
  }

  _scheduleStateRender() {
    if (this._stateRenderTimer) window.clearTimeout(this._stateRenderTimer);
    this._stateRenderTimer = window.setTimeout(() => {
      this._stateRenderTimer = null;
      if (this.isConnected && this._page !== "settings") this._render();
    }, 60);
  }

  async _retryMissingEntityData() {
    if (!this._hass || this._missingRetryRunning) return;
    const missing = (this._entities || []).some(e => {
      const st = this._hass.states?.[e.entity_id];
      return !st || ["unknown", "unavailable", ""].includes(String(st.state || "").toLowerCase());
    });
    if (!missing) return;
    this._missingRetryRunning = true;
    try {
      await this._loadRegistries();
      if (!this._headerDataLoaded) await this._loadHeaderData();
      if (this._page !== "settings") this._render();
    } catch (err) { this._logHomeAssistant("warning", "Erneuter Abruf fehlender Entitätsdaten fehlgeschlagen", err); }
    finally { this._missingRetryRunning = false; }
  }

  disconnectedCallback() {
    if (this._energyFlowResizeObserver) { this._energyFlowResizeObserver.disconnect(); this._energyFlowResizeObserver = null; }
    if (this._timer) window.clearInterval(this._timer);
    if (this._distributionRefreshTimer) { window.clearInterval(this._distributionRefreshTimer); this._distributionRefreshTimer = null; }
    if (this._missingRetryTimer) window.clearInterval(this._missingRetryTimer);
    if (this._roomCameraTimer) window.clearInterval(this._roomCameraTimer);
    if (this._settingsSyncTimer) window.clearTimeout(this._settingsSyncTimer);
    if (this._stateRenderTimer) window.clearTimeout(this._stateRenderTimer);
    if (this._settingsSyncUnsubscribe) { try { this._settingsSyncUnsubscribe(); } catch (_) {} this._settingsSyncUnsubscribe = null; }
    this._settingsSyncStarted = false;
    this._roomCameraTimer = null;
    document.removeEventListener("fullscreenchange", this._fullscreenChangeHandler);
  }

  async _loadRegistries() {
    if (!this._hass) return;
    try {
      const [areas, devices, entities] = await Promise.all([
        this._hass.callWS({ type: "config/area_registry/list" }),
        this._hass.callWS({ type: "config/device_registry/list" }),
        this._hass.callWS({ type: "config/entity_registry/list" }),
      ]);
      this._areas = areas || [];
      this._devices = devices || [];
      this._entities = entities || [];
      this._rebuildEntityIndexes();
      this._lastRegistryLoad = Date.now();
      this._registryError = "";
      if (!this._registryLoadLogged) {
        this._registryLoadLogged = true;
        this._logHomeAssistant("info", `Home-Assistant-Register geladen: ${this._areas.length} Bereiche, ${this._devices.length} Geräte, ${this._entities.length} Entitäten`);
      }
      if (this._headerDataLoaded && this._ninaEntity) this._loadNinaWarningDetails();
      if (this._page !== "settings") this._render();
    } catch (err) {
      this._registryError = "Die Bereichs- und Geräteregister konnten nicht geladen werden. Prüfe, ob das Dashboard mit einem angemeldeten Home-Assistant-Benutzer geöffnet ist.";
      this._logHomeAssistant("error", "Bereichs-, Geräte- oder Entitätsregister konnten nicht geladen werden", err);
      if (this._page !== "settings") this._render();
    }
  }

  async _refreshDashboardData() {
    if (!this._hass || this._dashboardRefreshRunning) return;
    this._dashboardRefreshRunning = true;
    this._render();
    try {
      await Promise.all([
        this._loadRegistries(),
        this._loadHeaderData(),
      ]);
    } catch (err) {
      this._logHomeAssistant("error", "Dashboarddaten konnten nicht neu geladen werden", err);
    } finally {
      this._dashboardRefreshRunning = false;
      this._render();
    }
  }

  _rebuildEntityIndexes() {
    this._entityById = new Map();
    this._deviceById = new Map((this._devices || []).map(device => [device.id, device]));
    this._entitiesByArea = new Map();
    this._contactEntities = [];
    for (const entity of this._entities || []) {
      this._entityById.set(entity.entity_id, entity);
      if (entity.disabled_by) continue;
      const areaId = entity.area_id || (entity.device_id ? this._deviceById.get(entity.device_id)?.area_id : null);
      if (areaId) {
        if (!this._entitiesByArea.has(areaId)) this._entitiesByArea.set(areaId, []);
        this._entitiesByArea.get(areaId).push(entity);
      }
      if (entity.entity_id.startsWith("binary_sensor.")) this._contactEntities.push(entity);
    }
  }

  _areaEntities(areaId, { includeHidden = false } = {}) {
    const source = this._entitiesByArea.get(areaId) || [];
    const states = this._hass?.states || {};
    const result = [];
    for (const entity of source) {
      if (!includeHidden && this._isHidden(entity)) continue;
      const stateObj = states[entity.entity_id];
      if (stateObj) result.push({ ...entity, stateObj });
    }
    return result;
  }

  _isHidden(entity) {
    return this._hiddenEntities.has(entity.entity_id) || (entity.device_id && this._hiddenDevices.has(entity.device_id));
  }

  _isToggleDisabled(entityId) {
    const domain = entityId.split(".")[0];
    return ["light", "switch", "input_boolean"].includes(domain) &&
      this._settings.disabledToggleEntities?.includes(entityId) === true;
  }

  _powerButtonEntities() {
    return [...new Set(this._settings.powerButtonEntities || [])]
      .filter(id => this._isValidEntityId(id) && ["light", "switch", "input_boolean"].includes(id.split(".")[0]) && this._hass?.states?.[id] && !this._isToggleDisabled(id));
  }

  _powerButtonIsOn() {
    return this._powerButtonEntities().some(id => this._hass.states[id]?.state === "on");
  }

  async _togglePowerButtonGroup(button) {
    const entities = this._powerButtonEntities();
    if (!entities.length) return;
    const turnOn = !this._powerButtonIsOn();
    const service = turnOn ? "turn_on" : "turn_off";
    if (button) { button.disabled = true; button.classList.add("is-loading"); }
    const results = await Promise.allSettled(entities.map(entityId =>
      this._callAllowedService(entityId.split(".")[0], service, { entity_id: entityId })
    ));
    const failed = results.filter(result => result.status === "rejected");
    if (failed.length) this._logHomeAssistant("warning", `${failed.length} von ${entities.length} Geräten konnten nicht ${turnOn ? "eingeschaltet" : "ausgeschaltet"} werden`, failed[0].reason);
    if (button) { button.disabled = false; button.classList.remove("is-loading"); }
    this._render();
  }

  _persistSettings() {
    this._writePersistentValue(this._settingsStorageKey, JSON.stringify({ settings: this._settings, tab: this._settingsTab }));
  }

  _persistCollapsedHideDevices() {
    this._writePersistentValue("smart-home-pro-hide-collapsed-v1", JSON.stringify([...this._collapsedHideDevices]));
  }

  _persistExpandedHideRooms() {
    this._writePersistentValue("smart-home-pro-hide-expanded-rooms-v1", JSON.stringify([...this._expandedHideRooms]));
  }

  _persistExpandedRoomDeviceLists() {
    this._writePersistentValue("smart-home-pro-room-device-list-expanded-v1", JSON.stringify([...this._expandedRoomDeviceLists]));
  }

  _persistExpandedOverviewDeviceLists() {
    this._writePersistentValue("smart-home-pro-overview-device-list-expanded-v1", JSON.stringify([...this._expandedOverviewDeviceLists]));
  }

  _persistHidden() {
    this._writePersistentValue(this._hiddenStorageKey, JSON.stringify({
      entities: [...this._hiddenEntities], devices: [...this._hiddenDevices],
    }));
  }

  _persistHiddenRooms() {
    this._writePersistentValue("smart-home-pro-hidden-rooms-v1", JSON.stringify([...this._hiddenRooms]));
  }

  _setHiddenDevice(deviceId, hidden) {
    const entities = this._entities.filter(entity => entity.device_id === deviceId);
    if (hidden) {
      this._hiddenDevices.add(deviceId);
      entities.forEach(entity => this._hiddenEntities.add(entity.entity_id));
    } else {
      this._hiddenDevices.delete(deviceId);
      entities.forEach(entity => this._hiddenEntities.delete(entity.entity_id));
    }
  }

  _setHiddenEntity(entityId, hidden) {
    const entity = this._entities.find(item => item.entity_id === entityId);
    const deviceEntities = entity?.device_id
      ? this._entities.filter(item => item.device_id === entity.device_id)
      : [];
    if (entity?.device_id && this._hiddenDevices.has(entity.device_id)) {
      deviceEntities.forEach(item => this._hiddenEntities.add(item.entity_id));
      this._hiddenDevices.delete(entity.device_id);
    }
    if (hidden) this._hiddenEntities.add(entityId);
    else this._hiddenEntities.delete(entityId);
    if (entity?.device_id && deviceEntities.length) {
      if (deviceEntities.every(item => this._hiddenEntities.has(item.entity_id))) this._hiddenDevices.add(entity.device_id);
      else this._hiddenDevices.delete(entity.device_id);
    }
  }

  _entityAreaId(entity) {
    const device = entity.device_id ? this._devices.find(d => d.id === entity.device_id) : null;
    return entity.area_id || device?.area_id || null;
  }

  _categoryFor(entity) {
    const domain = entity.entity_id.split(".")[0];
    const label = `${entity.entity_id} ${entity.original_name || ""} ${entity.name || ""}`;
    if (domain === "sensor" || domain === "number") {
      if (ENERGY_WORDS.test(label)) return "energy";
    }
    if (domain === "binary_sensor" || domain === "sensor") return "sensor";
    const def = CATEGORY_DEFS.find(c => c.domains.includes(domain));
    return def?.id || "other";
  }

  _allAssignedEntities({ includeHidden = false } = {}) {
    return this._entities.filter(e => !e.disabled_by && (includeHidden || !this._isHidden(e)) && this._hass?.states?.[e.entity_id])
      .map(e => ({ ...e, stateObj: this._hass.states[e.entity_id] }));
  }

  _friendly(entity) {
    return entity.stateObj?.attributes?.friendly_name || entity.name || entity.original_name || entity.entity_id;
  }

  _entityDeviceName(entity) {
    const device = entity?.device_id ? (this._deviceById.get(entity.device_id) || this._devices.find(item => item.id === entity.device_id)) : null;
    return device?.name_by_user || device?.name || this._energyConfig?.names?.[entity?.entity_id] || this._friendly(entity);
  }

  _energyDisplayName(entity) {
    return this._energyConfig?.names?.[entity.entity_id]?.trim() || this._entityDeviceName(entity);
  }

  _choiceControl(id, label, value, options, placeholder = "Auswählen …", triggerIcon = "") {
    const selected = options.find(option => String(option.value) === String(value));
    const currentLabel = selected?.label || placeholder;
    const optionRows = options.map(option => `<button type="button" class="choice-pool-option" data-choice-value="${this._esc(option.value)}" data-choice-label="${this._esc(option.label)}" data-choice-detail="${this._esc(option.detail || "")}" ${String(option.value) === String(value) ? 'aria-selected="true"' : ""}><span>${this._esc(option.label)}</span>${option.detail ? `<small>${this._esc(option.detail)}</small>` : ""}</button>`).join("");
    const triggerContent = triggerIcon ? this._icon(triggerIcon,22) : `<span>${this._esc(currentLabel)}</span>${this._icon("mdi:chevron-down",19)}`;
    return `<div class="choice-control" data-choice-action="${this._esc(id)}"><button type="button" class="choice-trigger ${triggerIcon ? "choice-trigger-icon" : ""}" data-choice-open data-choice-label="${this._esc(label)}" aria-label="${this._esc(label)}" title="${this._esc(label)}" aria-haspopup="dialog" ${options.length ? "" : "disabled"}>${triggerContent}</button><div class="choice-pool" hidden>${optionRows}</div></div>`;
  }

  _openChoicePopup(trigger) {
    const pool = trigger.parentElement.querySelector(".choice-pool");
    if (!pool) return;
    this.shadowRoot.querySelector(".choice-overlay")?.remove();
    const options = [...pool.querySelectorAll(".choice-pool-option")];
    const search = options.length > 7 ? `<label class="choice-search"><ha-icon icon="mdi:magnify"></ha-icon><input type="search" placeholder="Suchen …" aria-label="Auswahlliste durchsuchen"></label>` : "";
    const optionRows = options.map(option => `<button type="button" class="choice-option ${option.getAttribute("aria-selected") === "true" ? "selected" : ""}" data-choice-value="${this._esc(option.dataset.choiceValue)}" data-choice-label="${this._esc(option.dataset.choiceLabel)}" data-choice-detail="${this._esc(option.dataset.choiceDetail || "")}"><span>${this._esc(option.dataset.choiceLabel)}</span>${option.dataset.choiceDetail ? `<small>${this._esc(option.dataset.choiceDetail)}</small>` : ""}${option.getAttribute("aria-selected") === "true" ? this._icon("mdi:check",18) : ""}</button>`).join("");
    const overlay = document.createElement("div");
    overlay.className = "choice-overlay";
    overlay.innerHTML = `<section class="choice-dialog" role="dialog" aria-modal="true" aria-label="${this._esc(trigger.dataset.choiceLabel)}"><header><div><small>Auswahl</small><strong>${this._esc(trigger.dataset.choiceLabel)}</strong></div><button class="choice-close" type="button" aria-label="Schließen">${this._icon("mdi:close",21)}</button></header>${search}<div class="choice-options">${optionRows || `<p class="choice-empty">Keine Auswahlmöglichkeiten vorhanden.</p>`}</div></section>`;
    this.shadowRoot.appendChild(overlay);
    const close = () => overlay.remove();
    overlay.addEventListener("click", event => {
      if (event.target.closest(".choice-close")) close();
    });
    overlay.querySelector(".choice-search input")?.addEventListener("input", event => {
      const query = event.target.value.trim().toLocaleLowerCase();
      overlay.querySelectorAll(".choice-option").forEach(option => {
        option.hidden = !`${option.dataset.choiceLabel} ${option.dataset.choiceDetail}`.toLocaleLowerCase().includes(query);
      });
    });
    overlay.querySelectorAll(".choice-option").forEach(option => option.addEventListener("click", () => {
      close();
      this._applyChoice(trigger.parentElement.dataset.choiceAction, option.dataset.choiceValue);
    }));
    (overlay.querySelector(".choice-search input") || overlay.querySelector(".choice-option") || overlay.querySelector(".choice-close"))?.focus();
  }

  _applyChoice(action, value) {
    if (action.startsWith("energy:")) {
      const key = action.slice("energy:".length);
      this._energyConfig[key] = value;
      this._persistEnergyConfig();
      this._render();
    } else if (action === "internet-speed") {
      this._internetSpeedEntity = this._isValidEntityId(value) && value.startsWith("sensor.") ? value : "";
      this._writePersistentValue("smart-home-pro-internet-speed-entity-v1", this._internetSpeedEntity);
      this._render();
    } else if (action === "weather") {
      this._headerWeatherEntity = value;
      this._writePersistentValue("smart-home-pro-weather-entity-v1", value);
      this._headerDataLoaded = false;
      this._render();
    } else if (action === "nina") {
      this._ninaEntity = value;
      this._ninaWarningDetails = [];
      this._ninaDetailsRequestId++;
      this._headerDataLoaded = false;
      this._writePersistentValue("smart-home-pro-nina-entity-v1", value);
      this._render();
    } else if (action === "vehicle-add") {
      if (value && !this._vehicleDeviceIds.has(value)) {
        this._vehicleDeviceIds.add(value);
        this._writePersistentValue(this._vehicleStorageKey, JSON.stringify([...this._vehicleDeviceIds]));
        this._render();
      }
    } else if (action === "energy-summary-period") {
      if (["day", "month", "year"].includes(value)) {
        this._energySummaryPeriod = value;
        this._writePersistentValue(this._energySummaryPeriodStorageKey, JSON.stringify(value));
        this._render();
      }
    } else if (action === "energy-power-period") {
      if (["day", "month", "year"].includes(value)) {
        this._energyPowerPeriod = value;
        this._writePersistentValue(this._energyPowerPeriodStorageKey, JSON.stringify(value));
        this._render();
      }
    } else if (action === "power-distribution-mode") {
      if (["percent", "value"].includes(value)) {
        this._powerDistributionMode = value;
        this._render();
      }
    } else if (action === "energy-breakdown-period") {
      if (["day", "month", "year"].includes(value)) {
        this._energyBreakdownPeriod = value;
        this._writePersistentValue(this._energyBreakdownPeriodStorageKey, JSON.stringify(value));
        this._render();
      }
    } else if (action === "energy-breakdown-mode") {
      if (["percent", "value"].includes(value)) {
        this._energyBreakdownMode = value;
        this._writePersistentValue(this._energyBreakdownModeStorageKey, JSON.stringify(value));
        this._render();
      }
    } else if (action.startsWith("climate:")) {
      const entityId = action.slice("climate:".length);
      this._callAllowedService("climate", "set_hvac_mode", { entity_id: entityId, hvac_mode: value })
        .catch(err => this._logHomeAssistant("error", `Klimamodus für ${entityId} konnte nicht gesetzt werden`, err));
    }
  }

  _areaName(areaId) {
    return this._areas.find(a => a.area_id === areaId)?.name || "";
  }

  _roomWidgetTitle(area) {
    const override = this._settings.roomTitles?.[area.area_id];
    return typeof override === "string" && override.trim() ? override.trim() : area.name;
  }

  _backgroundStyle(property, asset) {
    if (typeof property !== "string" || !/^--[a-z0-9-]+$/i.test(property)) return "";
    let value = String(asset || "");
    if (!value) return `${property}:none`;
    let url;
    if (value.length <= 145000 && /^data:image\/(jpeg|png|webp);base64,[a-z0-9+/]*={0,2}$/i.test(value)) {
      url = value;
    } else {
      try {
        let parsed;
        if (/^https?:\/\//i.test(value)) parsed = new URL(value);
        else if (/^\/(local|hacsfiles|media)\//i.test(value)) parsed = new URL(value, window.location.origin);
        else {
          if (!value || value.startsWith("/") || value.startsWith("\\")) return `${property}:none`;
          parsed = new URL(value, ASSET_DIRECTORY_URL);
          const assetBase = new URL(ASSET_DIRECTORY_URL);
          if (parsed.origin !== assetBase.origin || !parsed.pathname.startsWith(assetBase.pathname)) return `${property}:none`;
        }
        if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) return `${property}:none`;
        url = parsed.href;
      } catch (_) {
        return `${property}:none`;
      }
    }
    const cssUrl = url.replace(/["\\\n\r\f]/g, character => `\\${character.codePointAt(0).toString(16)} `);
    return `${property}:url("${this._esc(cssUrl)}")`;
  }

  _iconFor(entity) {
    const domain = entity.entity_id.split(".")[0];
    const state = entity.stateObj?.state;
    if (entity.stateObj?.attributes?.icon) return entity.stateObj.attributes.icon;
    if (domain === "light") return state === "on" ? "mdi:lightbulb-on" : "mdi:lightbulb";
    if (domain === "switch" || domain === "input_boolean") return "mdi:power";
    if (domain === "climate") return "mdi:thermostat";
    if (domain === "cover") return "mdi:blinds";
    if (domain === "media_player") return "mdi:cast";
    if (domain === "sensor") return "mdi:chart-line";
    if (domain === "binary_sensor") return "mdi:checkbox-marked-circle-outline";
    return "mdi:devices";
  }

  _stateText(entity) {
    const s = entity.stateObj;
    if (!s) return "Nicht verfügbar";
    const unit = s.attributes.unit_of_measurement || "";
    const state = s.state;
    const translated = { on: "Ein", off: "Aus", unavailable: "Nicht verfügbar", unknown: "Unbekannt", home: "Zuhause", not_home: "Nicht zuhause" };
    return `${translated[state] || state}${unit ? " " + unit : ""}`;
  }

  _icon(icon, size = 22) {
    return `<ha-icon icon="${this._esc(icon)}" style="--mdc-icon-size:${size}px"></ha-icon>`;
  }

  _esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  _weatherEntity() {
    const selected = this._headerWeatherEntity || this._config.weather_entity;
    if (selected && this._hass.states[selected]) return this._hass.states[selected];
    return Object.values(this._hass.states).find(s => WEATHER_DOMAINS.includes(s.entity_id.split(".")[0]));
  }

  _weatherText() {
    const w = this._weatherEntity();
    if (!w) return "Wetter nicht konfiguriert";
    const temp = w.attributes.temperature;
    const unit = w.attributes.temperature_unit || "°";
    return `${w.state}${temp !== undefined ? ` · ${temp}${unit}` : ""}`;
  }

  _getShadowNodePath(node) {
    if (!node || !this.shadowRoot) return null;
    const path = [];
    let current = node;
    while (current && current !== this.shadowRoot) {
      const parent = current.parentNode;
      if (!parent) return null;
      path.unshift(Array.prototype.indexOf.call(parent.childNodes, current));
      current = parent;
    }
    return current === this.shadowRoot ? path : null;
  }

  _getShadowNodeFromPath(path) {
    if (!Array.isArray(path) || !this.shadowRoot) return null;
    let current = this.shadowRoot;
    for (const index of path) {
      current = current?.childNodes?.[index] || null;
      if (!current) return null;
    }
    return current;
  }

  _captureSettingsUiState() {
    if (this._page !== "settings" || !this.shadowRoot) return null;

    const active = this.shadowRoot.activeElement;
    const focus = active && active !== this.shadowRoot
      ? {
          path: this._getShadowNodePath(active),
          attribute: [...active.attributes].find(attribute => /^data-[a-z0-9-]+$/i.test(attribute.name))?.name || null,
          attributeValue: [...active.attributes].find(attribute => /^data-[a-z0-9-]+$/i.test(attribute.name))?.value,
          tagName: active.tagName,
          value: ["INPUT", "TEXTAREA", "SELECT"].includes(active.tagName) && !(active.tagName === "INPUT" && active.type === "file") ? active.value : undefined,
          checked: active.tagName === "INPUT" && ["checkbox", "radio"].includes(active.type) ? active.checked : undefined,
          selectionStart: typeof active.selectionStart === "number" ? active.selectionStart : null,
          selectionEnd: typeof active.selectionEnd === "number" ? active.selectionEnd : null,
          selectionDirection: active.selectionDirection || "none",
        }
      : null;

    const scrollPositions = [];
    this.shadowRoot.querySelectorAll("*").forEach(element => {
      if (element.scrollTop > 0 || element.scrollLeft > 0) {
        const path = this._getShadowNodePath(element);
        if (path) scrollPositions.push({ path, top: element.scrollTop, left: element.scrollLeft });
      }
    });

    const openDisclosures = [...this.shadowRoot.querySelectorAll(".settings-disclosure[open]")]
      .map(disclosure => disclosure.dataset.settingsDisclosure)
      .filter(Boolean);
    return { focus, scrollPositions, openDisclosures };
  }

  _restoreSettingsUiState(state) {
    if (!state || this._page !== "settings" || !this.shadowRoot) return;

    const openDisclosures = new Set(state.openDisclosures || []);
    this.shadowRoot.querySelectorAll(".settings-disclosure[data-settings-disclosure]").forEach(disclosure => {
      disclosure.open = openDisclosures.has(disclosure.dataset.settingsDisclosure);
    });

    for (const saved of state.scrollPositions || []) {
      const element = this._getShadowNodeFromPath(saved.path);
      if (!element) continue;
      element.scrollTop = saved.top;
      element.scrollLeft = saved.left;
    }

    const savedFocus = state.focus;
    if (!savedFocus) return;
    let element = null;
    if (savedFocus.attribute && /^data-[a-z0-9-]+$/i.test(savedFocus.attribute)) {
      element = [...this.shadowRoot.querySelectorAll(`[${savedFocus.attribute}]`)]
        .find(candidate => candidate.getAttribute(savedFocus.attribute) === savedFocus.attributeValue && candidate.tagName === savedFocus.tagName) || null;
    }
    if (!element && savedFocus.path) element = this._getShadowNodeFromPath(savedFocus.path);
    if (!element || element.tagName !== savedFocus.tagName) return;

    if (savedFocus.value !== undefined && "value" in element) element.value = savedFocus.value;
    if (savedFocus.checked !== undefined && "checked" in element) element.checked = savedFocus.checked;

    try {
      element.focus({ preventScroll: true });
      if (savedFocus.selectionStart !== null && typeof element.setSelectionRange === "function") {
        element.setSelectionRange(savedFocus.selectionStart, savedFocus.selectionEnd, savedFocus.selectionDirection);
      }
    } catch (_) {
      // Einige native/HA-Steuerelemente unterstützen keine programmatische Fokus- oder Cursor-Wiederherstellung.
    }
  }

  _render() {
    if (!this.shadowRoot || !this._hass) return;
    const settingsUiState = this._captureSettingsUiState();
    if (this.shadowRoot.activeElement?.matches?.("[data-room-title], [data-energy-name]")) return;
    if (this.shadowRoot.querySelector(".choice-overlay")) return;
    const assetDirectoryUrl = ASSET_DIRECTORY_URL;
    const now = new Date();
    const areas = [...this._areas].sort((a,b) => a.name.localeCompare(b.name, "de"));
    const area = areas.find(a => a.area_id === this._selected);
    const all = this._allAssignedEntities();
    const unassigned = all.filter(e => !this._entityAreaId(e));
    const selectedEntities = area ? this._areaEntities(area.area_id) : [];
    const visibleEntities = selectedEntities.filter(e => this._category === "all" || this._categoryFor(e) === this._category);
    const categories = CATEGORY_DEFS.filter(c => selectedEntities.some(e => this._categoryFor(e) === c.id));
    const openContacts = this._openOverviewContacts();
    const title = this._page === "settings" ? "Dashboard-Einstellungen" : this._page === "energy" ? "Energie" : area ? area.name : "Übersicht";
    const isFullscreen = document.fullscreenElement === this;
    const roomViewAttributes = this._page === "home" && area
      ? `data-room-view="${this._esc(area.area_id)}"`
      : this._page === "home" && this._selected === "overview"
        ? "data-overview-view"
      : this._page === "energy"
        ? "data-energy-view"
      : this._page === "vehicles"
        ? "data-vehicles-view"
      : "";

    let content = "";
    if (this._page === "settings") {
      content = this._settingsView();
    } else if (this._page === "energy") {
      content = this._energyView();
    } else if (this._page === "vehicles") {
      content = this._vehiclesView();
    } else if (this._selected === "overview") {
      content = this._overviewView(areas, all, unassigned);
    } else {
      content = `
        <div class="section-head">
          <div><h2>${this._esc(area?.name || "Raum")}</h2><p>${selectedEntities.length} verfügbare Entitäten · automatisch aus Home Assistant</p></div>
          <div class="filters">
            <button class="${this._category === "all" ? "active" : ""}" data-category="all">Alle</button>
            ${categories.map(c => `<button class="${this._category === c.id ? "active" : ""}" data-category="${c.id}">${this._icon(c.icon,16)} ${c.label}</button>`).join("")}
          </div>
        </div>
        ${this._roomSections(selectedEntities, visibleEntities)}
      `;
    }

    this.shadowRoot.innerHTML = `
      <style>${this._styles(assetDirectoryUrl)}</style>
      <div class="app ${this._settings.compact ? "compact" : ""} ${this._settings.sidebarCollapsed ? "sidebar-collapsed" : ""}">
        <header class="topbar">
          <div class="brand"><span class="brand-mark"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M5 22.5 24 7l19 15.5v19H5z" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linejoin="round"/><path d="M19 41V27h10v14M26 13l-7 12h6l-3 9 10-14h-7z" fill="currentColor" stroke="none"/></svg></span><strong>${this._esc(this._config.title)}</strong><button class="dashboard-refresh ${this._dashboardRefreshRunning ? "is-loading" : ""}" type="button" data-dashboard-refresh title="${this._dashboardRefreshRunning ? "Daten werden neu geladen" : "Alle Geräte und Entitäten neu laden"}" aria-label="Alle Geräte und Entitäten neu laden" ${this._dashboardRefreshRunning ? "disabled" : ""}>${this._icon("mdi:refresh",19)}</button><button type="button" class="power-group-button ${this._powerButtonIsOn() ? "is-on" : ""}" data-power-group-toggle aria-label="${this._powerButtonIsOn() ? "Konfigurierte Geräte ausschalten" : "Konfigurierte Geräte einschalten"}" aria-pressed="${this._powerButtonIsOn()}" title="${this._powerButtonEntities().length ? (this._powerButtonIsOn() ? "Konfigurierte Geräte ausschalten" : "Konfigurierte Geräte einschalten") : "Geräte in den Einstellungen auswählen"}">${this._icon("mdi:power",19)}</button><button type="button" class="open-contact-alert ${openContacts.length ? "is-danger" : "is-safe"}" data-open-contact-alert aria-label="${openContacts.length ? `${openContacts.length} offene Türen oder Fenster anzeigen` : "Keine offenen Türen oder Fenster"}" title="${openContacts.length ? `${openContacts.length} offene Türen oder Fenster` : "Keine offenen Türen oder Fenster"}"><span>${this._icon("mdi:alert-circle-outline",19)}</span><b data-open-contact-count ${openContacts.length ? "" : "hidden"}>${openContacts.length}</b></button></div>
          <div class="top-info"><span class="internet-speed-indicator" data-internet-speed title="Download-Geschwindigkeit aus dem ausgewählten Home-Assistant-Sensor">${this._icon("mdi:speedometer",20)} <span data-internet-speed-value>${this._esc(this._internetSpeedText())}</span></span><button class="weather header-pop-trigger ${this._hasNinaWarning()?"alert-active":""}" data-header-popup="weather">${this._icon("mdi:weather-partly-cloudy",21)} ${this._esc(this._weatherText())}</button><button class="clock header-pop-trigger" data-header-popup="clock">${this._icon("mdi:clock-outline",20)} <span class="clock-value">${now.toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"})}</span></button><button class="date header-pop-trigger ${this._hasNearCalendarEvent()?"alert-active":""}" data-header-popup="calendar">${this._icon("mdi:calendar-month-outline",20)} <span class="date-value">${now.toLocaleDateString("de-DE",{weekday:"short",day:"2-digit",month:"short"})}</span></button><button class="gear" title="Einstellungen" data-page="settings">${this._icon("mdi:cog",23)}</button><button class="fullscreen-toggle" type="button" data-fullscreen-toggle title="${isFullscreen ? "Vollbild verlassen" : "Dashboard im Vollbild anzeigen"}" aria-label="${isFullscreen ? "Vollbild verlassen" : "Dashboard im Vollbild anzeigen"}" aria-pressed="${isFullscreen}">${this._icon(isFullscreen ? "mdi:fullscreen-exit" : "mdi:fullscreen",23)}</button></div>
        </header>
        <div class="body">
          <aside class="sidebar">
            <button class="nav sidebar-collapse-toggle" type="button" data-sidebar-toggle aria-label="${this._settings.sidebarCollapsed ? "Seitenleiste ausklappen" : "Seitenleiste einklappen"}" title="${this._settings.sidebarCollapsed ? "Seitenleiste ausklappen" : "Seitenleiste einklappen"}">${this._icon(this._settings.sidebarCollapsed ? "mdi:chevron-double-right" : "mdi:chevron-double-left")}<span>${this._settings.sidebarCollapsed ? "Ausklappen" : "Einklappen"}</span></button>
            <button class="nav ${this._page === "home" && this._selected === "overview" ? "selected" : ""}" data-select="overview" aria-label="Übersicht" title="Übersicht">${this._icon("mdi:view-dashboard")}<span>Übersicht</span></button>
            <button class="nav ${this._page === "energy" ? "selected" : ""}" data-page="energy" aria-label="Energie" title="Energie">${this._icon("mdi:solar-power")}<span>Energie</span></button>
            <button class="nav ${this._page === "vehicles" ? "selected" : ""}" data-page="vehicles" aria-label="Fahrzeuge" title="Fahrzeuge">${this._icon("mdi:car-multiple")}<span>Fahrzeuge</span></button>
            <div class="nav-divider" role="separator" aria-hidden="true"></div>
            <div class="nav-label">RÄUME</div>
            ${areas.map(a => `<button class="nav room ${this._page === "home" && this._selected === a.area_id ? "selected" : ""}" data-select="${this._esc(a.area_id)}" aria-label="${this._esc(a.name)}" title="${this._esc(a.name)}">${this._icon(a.icon || "mdi:door")}<span>${this._esc(a.name)}</span><small>${this._areaEntities(a.area_id).length}</small></button>`).join("")}
            <div class="nav-spacer"></div>
            <div class="nav-divider nav-divider-settings" role="separator" aria-hidden="true"></div>
            <button class="nav ${this._page === "settings" ? "selected" : ""}" data-page="settings" aria-label="Einstellungen" title="Einstellungen">${this._icon("mdi:cog-outline")}<span>Einstellungen</span></button>
          </aside>
          <main class="main" ${roomViewAttributes}>
            ${this._page !== "energy" && this._page !== "vehicles" ? `<div class="page-title"><div><h1>${this._esc(title)}</h1>${this._page === "settings" ? `<p>Darstellung und Verhalten anpassen</p>` : this._page === "home" && this._selected !== "overview" ? `<p>Geräte und Funktionen in deinem Zuhause</p>` : ""}</div></div>` : ""}
            ${this._registryError ? `<div class="warning">${this._esc(this._registryError)}</div>` : ""}
            ${content}
          </main>
        </div>
        ${this._activeRoomPopup ? this._roomPopup(this._activeRoomPopup) : ""}
        ${this._activeOverviewPopup ? this._overviewPopup(this._activeOverviewPopup) : ""}
        ${this._headerPopup ? this._headerPopupView() : ""}
        <footer class="version-footer">Smart Home Pro · Version ${CARD_VERSION}</footer>
      </div>
    `;
    this._makeSettingsCardsCollapsible();
    this._bind();
    this._syncEnergyFlowWires();
    this._syncRoomCameraRefresh();
    this._restoreSettingsUiState(settingsUiState);
  }

  _makeSettingsCardsCollapsible() {
    this.shadowRoot.querySelectorAll(".settings-tab-content .settings-card").forEach((card, index) => {
      const heading = [...card.children].find(child => child.tagName === "H2");
      if (!heading) return;

      const disclosure = document.createElement("details");
      for (const attribute of card.attributes) disclosure.setAttribute(attribute.name, attribute.value);
      disclosure.classList.add("settings-disclosure");
      disclosure.dataset.settingsDisclosure = `${this._settingsTab}:${index}`;

      const summary = document.createElement("summary");
      summary.className = "settings-disclosure-heading";
      summary.append(heading);

      const content = document.createElement("div");
      content.className = "settings-disclosure-content";
      while (card.firstChild) content.append(card.firstChild);

      disclosure.append(summary, content);
      card.replaceWith(disclosure);
    });
  }

  _roomPopup(areaId) {
    this._prepareRoomDailyStatistics();
    const area = this._areas.find(a => a.area_id === areaId);
    const allEntities = this._areaEntities(areaId, { includeHidden: true });
    const entities = allEntities.filter(e => !this._isHidden(e));
    const domain = e => (e.entity_id || "").split(".")[0];
    const cameras = entities.filter(e => domain(e) === "camera");
    const climates = entities.filter(e => ["climate", "humidifier", "fan"].includes(domain(e)));
    const lights = entities.filter(e => domain(e) === "light");
    const switches = entities.filter(e => ["switch", "input_boolean"].includes(domain(e)));
    const contacts = entities.filter(e => e.entity_id.startsWith("binary_sensor.") && ["door", "window", "opening"].includes(e.stateObj?.attributes?.device_class));
    const widgets = [];
    if (cameras.length) widgets.push({
      id: "cameras",
      title: "Kamera",
      content: `<div class="room-camera-grid">${cameras.map(camera => this._roomCameraCard(camera)).join("")}</div>`,
    });
    if (climates.length) widgets.push({
      id: "climate",
      title: "Heizung",
      content: `<div class="popup-device-grid">${climates.map(e => this._popupControl(e)).join("")}</div>`,
    });
    if (lights.length) widgets.push({
      id: "lights",
      title: "Licht",
      content: `<div class="popup-device-grid">${lights.map(e => this._popupControl(e)).join("")}</div>`,
    });
    if (switches.length) widgets.push({
      id: "switches",
      title: "Schalter",
      content: `<div class="popup-device-grid">${switches.map(e => this._popupControl(e)).join("")}</div>`,
    });
    if (contacts.length) widgets.push({
      id: "contacts",
      title: "Fenster und Türen",
      content: `<div class="contact-device-grid">${contacts.map(e=>this._contactDeviceCard(e)).join("")}</div>`,
    });
    const performanceEnergy = this._roomPerformanceEnergyMarkup(areaId, entities);
    if (performanceEnergy) widgets.push({ id: "performance-energy", title: "Leistung & Energie", content: performanceEnergy });
    if (allEntities.length) {
      const expanded = this._expandedRoomDeviceLists.has(areaId);
      const allDeviceRows = expanded ? `<div class="popup-all-list">${allEntities.map(e => { const hidden=this._isHidden(e); return `<div class="popup-list-row ${hidden?"is-hidden":""}" data-entity="${this._esc(e.entity_id)}"><span>${this._icon(this._iconFor(e),18)} <strong>${this._esc(this._friendly(e))}</strong></span><span>${hidden?"Ausgeblendet · ":""}${this._esc(this._stateText(e))}</span><button class="room-device-visibility" data-room-visibility="${this._esc(e.entity_id)}" aria-label="${hidden?"Gerät einblenden":"Gerät ausblenden"}: ${this._esc(this._friendly(e))}">${this._icon(hidden?"mdi:eye":"mdi:eye-off",17)}<span>${hidden?"Einblenden":"Ausblenden"}</span></button><button class="detail-action" data-entity="${this._esc(e.entity_id)}">Details</button></div>`; }).join("")}</div>` : "";
      widgets.push({
        id: "all-devices",
        title: "Alle Geräte",
        header: `<button class="room-device-list-toggle" data-room-device-list-toggle aria-expanded="${expanded}"><span>Alle Geräte <small>${entities.length} sichtbar · ${allEntities.length} gesamt</small></span>${this._icon(expanded?"mdi:chevron-up":"mdi:chevron-down",20)}</button>`,
        content: allDeviceRows,
      });
    }
    // Die Reihenfolge ist bewusst fest vorgegeben: Kamera, Heizung, Licht, Schalter.
    // Gespeicherte ältere Widget-Reihenfolgen werden nicht mehr angewendet.
    const orderedWidgets = widgets;
    const widgetMarkup = orderedWidgets.map((widget,index) => this._roomPopupWidgetMarkup(areaId, widget, index, orderedWidgets.length)).join("");
    const editButton = orderedWidgets.length > 1 ? `<button type="button" class="room-widget-order-toggle ${this._editingRoomWidgetOrder ? "active" : ""}" data-room-widget-edit aria-label="${this._editingRoomWidgetOrder ? "Anordnung abschließen" : "Reihenfolge der Raum-Widgets anpassen"}" aria-pressed="${this._editingRoomWidgetOrder}">${this._icon(this._editingRoomWidgetOrder ? "mdi:check" : "mdi:sort-variant",17)}<span>${this._editingRoomWidgetOrder ? "Fertig" : "Anordnen"}</span></button>` : "";
    return `<div class="room-modal-backdrop"><section class="room-modal" data-room-area="${this._esc(areaId)}" role="dialog" aria-modal="true">
      <header class="room-modal-head"><div><h2>${this._esc(area?.name || "Raum")}</h2><p>${this._roomHeaderEnergy(entities)}</p></div><div class="room-popup-actions">${editButton}<button class="modal-close" data-close-room aria-label="Schließen">${this._icon("mdi:close",22)}</button></div></header>
      ${widgetMarkup || `<div class="empty">Keine Geräte in diesem Raum.</div>`}
    </section></div>`;
  }

  _roomCameraImage(entity) {
    const image = entity?.stateObj?.attributes?.entity_picture;
    return this._safeCameraUrl(image);
  }

  _roomCameraCard(camera) {
    const name = this._friendly(camera);
    const image = this._roomCameraImage(camera);
    const preview = image
      ? `<img src="${this._esc(image)}" alt="Livebild: ${this._esc(name)}" loading="lazy">`
      : `<div class="room-camera-unavailable">${this._icon("mdi:camera-off-outline",30)}<span>Livebild nicht verfügbar</span></div>`;
    return `<article class="room-camera-card"><div class="room-camera-preview" data-room-camera-preview="${this._esc(camera.entity_id)}">${preview}</div><div class="room-camera-info"><strong>${this._esc(name)}</strong><button class="detail-action" data-entity="${this._esc(camera.entity_id)}">Details</button></div></article>`;
  }

  _orderedRoomPopupWidgets(areaId, widgets) {
    const savedOrder = this._roomWidgetOrder?.[areaId];
    if (!Array.isArray(savedOrder)) return widgets;
    const positions = new Map(savedOrder.map((id, index) => [id, index]));
    return widgets.map((widget, index) => ({ widget, index })).sort((a, b) => {
      const aPosition = positions.get(a.widget.id);
      const bPosition = positions.get(b.widget.id);
      if (aPosition === undefined && bPosition === undefined) return a.index - b.index;
      if (aPosition === undefined) return 1;
      if (bPosition === undefined) return -1;
      return aPosition - bPosition || a.index - b.index;
    }).map(entry => entry.widget);
  }

  _roomPopupWidgetMarkup(areaId, widget, index, total) {
    const header = widget.header || `<h3>${this._esc(widget.title)}</h3>`;
    const controls = this._editingRoomWidgetOrder ? `<div class="room-widget-move"><button type="button" data-room-widget-move="up" data-room-widget-id="${this._esc(widget.id)}" data-room-id="${this._esc(areaId)}" aria-label="${this._esc(widget.title)} nach oben verschieben" ${index === 0 ? "disabled" : ""}>${this._icon("mdi:arrow-up",17)}</button><button type="button" data-room-widget-move="down" data-room-widget-id="${this._esc(widget.id)}" data-room-id="${this._esc(areaId)}" aria-label="${this._esc(widget.title)} nach unten verschieben" ${index === total - 1 ? "disabled" : ""}>${this._icon("mdi:arrow-down",17)}</button></div>` : "";
    return `<section class="popup-section room-popup-widget" data-room-widget="${this._esc(widget.id)}"><div class="room-widget-head">${header}${controls}</div>${widget.content}</section>`;
  }

  _syncRoomCameraRefresh() {
    const hasCameraPreview = Boolean(this._activeRoomPopup && this.shadowRoot?.querySelector("[data-room-camera-preview]"));
    if (hasCameraPreview && !this._roomCameraTimer) {
      this._roomCameraTimer = window.setInterval(() => this._updateRoomCameraPreviews(), ROOM_CAMERA_REFRESH_INTERVAL_MS);
    } else if (!hasCameraPreview && this._roomCameraTimer) {
      window.clearInterval(this._roomCameraTimer);
      this._roomCameraTimer = null;
    }
  }

  _updateRoomCameraPreviews() {
    if (!this._activeRoomPopup || !this._hass || document.visibilityState === "hidden") return;
    this.shadowRoot.querySelectorAll("[data-room-camera-preview]").forEach(frame => {
      const entityId = frame.dataset.roomCameraPreview;
      const state = this._hass.states?.[entityId];
      const imageUrl = this._safeCameraUrl(state?.attributes?.entity_picture);
      if (!imageUrl) return;
      let image = frame.querySelector("img");
      if (!image) {
        frame.replaceChildren();
        image = document.createElement("img");
        image.alt = `Livebild: ${state.attributes.friendly_name || entityId}`;
        image.loading = "lazy";
        frame.appendChild(image);
      }
      const safeUrl = new URL(imageUrl);
      safeUrl.searchParams.set("_", String(Date.now()));
      image.referrerPolicy = "no-referrer";
      image.src = safeUrl.href;
    });
  }

  _roomPerformanceEnergyMarkup(areaId, entities) {
    const visible = (entities || []).filter(entity => !this._isHidden(entity));
    const powerEntities = visible.filter(entity => this._isPowerEntity(entity));
    const energyEntities = visible.filter(entity => this._isEnergyEntity(entity));
    if (!powerEntities.length && !energyEntities.length) return "";
    const powerW = powerEntities.reduce((total, entity) => {
      const value = Number(entity.stateObj?.state);
      if (!Number.isFinite(value)) return total;
      const unit = String(entity.stateObj?.attributes?.unit_of_measurement || "").toLowerCase();
      return total + (unit === "kw" ? value * 1000 : value);
    }, 0);
    const dailyText = this._roomDailyConsumptionText(visible);
    return `<div class="room-performance-energy" data-room-performance-energy="${this._esc(areaId)}"><div class="room-performance-metric"><span>${this._icon("mdi:flash",19)}<small>Aktuelle Leistung</small></span><strong data-room-performance-power>${powerW.toLocaleString("de-DE", { maximumFractionDigits: 0 })} W</strong></div><div class="room-performance-metric"><span>${this._icon("mdi:counter",19)}<small>Tages-Energie</small></span><strong data-room-performance-daily>${this._esc(dailyText)}</strong></div></div>`;
  }

  _roomHeaderEnergy(entities){
    const power=entities.filter(e=>this._isPowerEntity(e));
    const energy=entities.filter(e=>this._isEnergyEntity(e));
    const sum=(arr)=>arr.reduce((n,e)=>{const v=Number(e.stateObj?.state); if(!Number.isFinite(v)) return n; const u=(e.stateObj?.attributes?.unit_of_measurement||"").toLowerCase(); return n+(u==="kw"?v*1000:v);},0);
    const p=sum(power), kwh=energy.reduce((n,e)=>{const v=Number(e.stateObj?.state); if(!Number.isFinite(v))return n; const u=(e.stateObj?.attributes?.unit_of_measurement||"").toLowerCase(); return n+(u==="wh"?v/1000:v);},0);
    return `<span class="room-head-metrics"><span>${this._icon("mdi:flash",15)} ${p.toLocaleString("de-DE",{maximumFractionDigits:0})} W</span><span>${this._icon("mdi:counter",15)} ${kwh.toLocaleString("de-DE",{maximumFractionDigits:2})} kWh</span></span>`;
  }
  _popupControl(e) {
    const id = e.entity_id, domain = id.split(".")[0], state = e.stateObj || {}, attrs = state.attributes || {};
    if (domain === "climate") {
      const target = Number(attrs.temperature ?? attrs.target_temp_high ?? 20);
      const rawMin = Number(attrs.min_temp ?? 5), rawMax = Number(attrs.max_temp ?? 30);
      const min = Number.isFinite(rawMin) ? rawMin : 5, max = Number.isFinite(rawMax) && rawMax > min ? rawMax : min + 25;
      const current = attrs.current_temperature;
      const unit = attrs.temperature_unit || "°C";
      const modes = (attrs.hvac_modes || []).filter(m => m !== "off");
      const boundedTarget = Math.max(min, Math.min(max, Number.isFinite(target) ? target : 20));
      const ratio = Math.max(0, Math.min(1, (boundedTarget - min) / Math.max(0.1, max - min)));
      const dotAngle = (135 + ratio * 270) * Math.PI / 180;
      const dotX = 50 + 29.7 * Math.cos(dotAngle), dotY = 50 + 29.7 * Math.sin(dotAngle);
      return `<article class="popup-device climate-control" data-entity="${this._esc(id)}"><div class="popup-device-top"><span class="popup-device-icon">${this._icon("mdi:thermostat",25)}</span><span class="popup-pill">${this._esc(attrs.hvac_action || state.state || "—")}</span></div><strong>${this._esc(this._friendly(e))}</strong><div class="climate-dial-row"><div class="climate-dial" role="slider" tabindex="0" aria-label="Solltemperatur" aria-valuemin="${min}" aria-valuemax="${max}" aria-valuenow="${boundedTarget}" data-climate-temp="${this._esc(id)}" data-min="${min}" data-max="${max}" data-value="${boundedTarget}" style="--dial-progress:${(ratio * 75).toFixed(2)}%;--dial-dot-x:${dotX.toFixed(3)}%;--dial-dot-y:${dotY.toFixed(3)}%"><span class="climate-dial-inner"><small>Solltemperatur</small><b data-temp-value="${this._esc(id)}">${boundedTarget.toLocaleString("de-DE",{maximumFractionDigits:1})}${this._esc(unit)}</b></span></div><div class="climate-current"><small>Raumtemperatur</small><strong>${current == null ? "–" : `${this._esc(current)}${this._esc(unit)}`}</strong><span>${this._esc(attrs.hvac_action || state.state || "Bereit")}</span></div></div><div class="climate-actions"><button class="detail-action" data-climate-adjust="${this._esc(id)}" data-delta="-0.5" aria-label="Solltemperatur senken">−</button><button class="detail-action" data-climate-adjust="${this._esc(id)}" data-delta="0.5" aria-label="Solltemperatur erhöhen">+</button>${modes.length ? this._choiceControl(`climate:${id}`, "Klimamodus", state.state, modes.map(mode=>({value:mode,label:mode})), "Modus auswählen …") : ""}<button class="quick-action" data-climate-off="${this._esc(id)}">Aus</button></div></article>`;
    }
    const on = state.state === "on";
    const disabled = this._isToggleDisabled(id);
    return `<article class="popup-device ${on?"is-on":""}" data-entity="${this._esc(id)}"><div class="popup-device-top"><span class="popup-device-icon">${this._icon(this._iconFor(e),25)}</span><button class="toggle-switch ${on?"checked":""}" data-toggle="${this._esc(id)}" aria-label="${disabled?"Bedienung deaktiviert":on?"Ausschalten":"Einschalten"}" aria-pressed="${on}" ${disabled?'disabled title="Bedienung in den Einstellungen deaktiviert"':""}><i></i></button></div><strong>${this._esc(this._friendly(e))}</strong></article>`;
  }

  _contactIcon(entity, opened) {
    const identity = `${entity.entity_id} ${this._friendly(entity)}`;
    const isDoor = entity.stateObj?.attributes?.device_class === "door" ||
      (entity.stateObj?.attributes?.device_class !== "window" && /door|tuer|tür|garage/i.test(identity));
    if (isDoor) return opened ? "mdi:door-open" : "mdi:door-closed";
    return opened ? "mdi:window-open" : "mdi:window-closed";
  }

  _isContactEntity(entity) {
    const domain = entity.entity_id.split(".")[0];
    const deviceClass = entity.stateObj?.attributes?.device_class || "";
    return domain === "binary_sensor" &&
      (["door", "window", "opening"].includes(deviceClass) ||
        /tuer|tür|door|fenster|window/i.test(`${entity.entity_id} ${this._friendly(entity)}`));
  }

  _isContactOpen(entity) {
    return ["on", "open"].includes(String(entity.stateObj?.state).toLowerCase());
  }

  _openOverviewContacts() {
    return this._allAssignedEntities().filter(entity => this._isContactEntity(entity) && this._isContactOpen(entity));
  }

  _updateOpenContactAlert() {
    if (!this.shadowRoot) return;
    const states = this._hass?.states || {};
    const openContacts = [];
    for (const entity of this._contactEntities) {
      if (this._isHidden(entity)) continue;
      const stateObj = states[entity.entity_id];
      if (stateObj && this._isContactEntity({ ...entity, stateObj }) && this._isContactOpen({ ...entity, stateObj })) openContacts.push(entity);
    }
    const alert = this.shadowRoot.querySelector("[data-open-contact-alert]");
    if (alert) {
      const count = openContacts.length;
      alert.classList.toggle("is-danger", count > 0);
      alert.classList.toggle("is-safe", count === 0);
      alert.title = count > 0 ? `${count} offene Türen oder Fenster` : "Keine offenen Türen oder Fenster";
      alert.setAttribute("aria-label", count > 0 ? `${count} offene Türen oder Fenster anzeigen` : "Keine offenen Türen oder Fenster");
      const countNode = alert.querySelector("[data-open-contact-count]");
      if (countNode) {
        countNode.textContent = String(count);
        countNode.hidden = count === 0;
      }
      const icon = alert.querySelector("ha-icon");
      if (icon) icon.setAttribute("icon", count > 0 ? "mdi:alert-circle" : "mdi:alert-circle-outline");
    }
    const overviewTile = this.shadowRoot.querySelector(".mini-contact");
    if (overviewTile) {
      overviewTile.classList.toggle("is-warning", openContacts.length > 0);
      const icon = overviewTile.querySelector(".mini-icon ha-icon");
      if (icon) icon.setAttribute("icon", openContacts.length ? "mdi:door-open" : "mdi:door-closed");
      const countNode = overviewTile.querySelector("[data-overview-open-count]");
      if (countNode) countNode.textContent = String(openContacts.length);
    }
  }

  _contactDeviceCard(entity) {
    const opened = ["on", "open"].includes(String(entity.stateObj?.state).toLowerCase());
    const title = this._friendly(entity);
    return `<button class="contact-device ${opened ? "is-open" : ""}" data-entity="${this._esc(entity.entity_id)}" aria-label="${this._esc(title)}"><span class="contact-device-icon">${this._icon(this._contactIcon(entity, opened),25)}</span><strong>${this._esc(title)}</strong></button>`;
  }

  _setToggleControlState(control, isOn) {
    if (!control.classList.contains("toggle-switch")) return;
    control.classList.toggle("checked", isOn);
    control.setAttribute("aria-label", isOn ? "Ausschalten" : "Einschalten");
    control.setAttribute("aria-pressed", String(isOn));
    const card = control.closest(".popup-device");
    if (!card) return;
    card.classList.toggle("is-on", isOn);
    const status = card.querySelector("small");
    if (status) status.textContent = isOn ? "Eingeschaltet" : "Ausgeschaltet";
  }

  _syncToggleControlStates(previousStates) {
    if (!this.shadowRoot || !this._hass) return;
    this.shadowRoot.querySelectorAll(".toggle-switch[data-toggle]").forEach(control => {
      const entityId = control.dataset.toggle;
      const state = this._hass.states?.[entityId]?.state;
      if (!["on", "off"].includes(state)) return;
      if (previousStates && previousStates[entityId]?.state === state) return;
      this._setToggleControlState(control, state === "on");
    });
  }

  _isPowerEntity(e) { const a=e.stateObj?.attributes||{}; return e.entity_id.startsWith("sensor.") && (a.device_class==="power" || /\b(w|kw)\b/i.test(a.unit_of_measurement||"")); }
  _isEnergyEntity(e) { const a=e.stateObj?.attributes||{}; return e.entity_id.startsWith("sensor.") && (a.device_class==="energy" || /kwh|wh/i.test(a.unit_of_measurement||"")); }
  _roomEnergySummary(entities) {
    const power=entities.filter(e=>this._isPowerEntity(e)), energy=entities.filter(e=>this._isEnergyEntity(e));
    const named=(re)=>power.find(e=>re.test(`${e.entity_id} ${this._friendly(e)}`));
    const pv=named(/pv|solar|photovoltaik/i), grid=named(/netz|grid|einspeis|bezug/i), battery=named(/batter|akku|speicher/i), home=named(/haus|home|verbrauch/i);

    return `<div class="room-energy-grid">${power.map(e=>`<div class="energy-stat" data-entity="${this._esc(e.entity_id)}"><small>${this._esc(this._friendly(e))} · Leistung</small><strong>${this._esc(this._stateText(e))}</strong></div>`).join("")}${energy.map(e=>`<div class="energy-stat" data-entity="${this._esc(e.entity_id)}"><small>${this._esc(this._friendly(e))} · Energie</small><strong>${this._esc(this._stateText(e))}</strong></div>`).join("")}</div>`;
  }

  _energyRoomGroups() {
    const byArea = new Map();
    for (const e of this._allAssignedEntities()) if (this._isPowerEntity(e) || this._isEnergyEntity(e)) {
      const areaId=this._entityAreaId(e), key=areaId || "unassigned";
      if(!byArea.has(key)) byArea.set(key,[]); byArea.get(key).push(e);
    }
    return [...byArea.entries()].sort((a,b)=>this._areaName(a[0]).localeCompare(this._areaName(b[0]),"de")).map(([id,es])=>`<section class="energy-room-group"><h3>${this._esc(this._areaName(id))}</h3><div class="energy-room-grid">${es.map(e=>`<div class="energy-stat" data-entity="${this._esc(e.entity_id)}"><small>${this._esc(this._friendly(e))}</small><strong>${this._esc(this._stateText(e))}</strong><span>${this._isPowerEntity(e)?"Aktuelle Leistungsaufnahme":"Energieverbrauch / Zählerstand"}</span></div>`).join("")}</div></section>`).join("") || `<div class="empty">Keine Leistungs- oder Energiesensoren in den Räumen gefunden. Sensoren benötigen die Geräteklasse „Leistung“ bzw. „Energie“ oder passende Einheiten (W/kW bzw. Wh/kWh).</div>`;
  }

  _roomSections(allEntities, filteredEntities) {
    this._prepareRoomDailyStatistics();
    if (!allEntities.length) return `<div class="empty">Diesem Bereich sind aktuell keine verfügbaren Geräte oder Entitäten zugeordnet.</div>`;
    const visibleIds = new Set(filteredEntities.map(entity => entity.entity_id));
    const entities = allEntities.filter(entity => this._category === "all" || visibleIds.has(entity.entity_id));
    if (!entities.length) return `<div class="empty">In dieser Kategorie wurden keine Geräte gefunden.</div>`;
    const domain = entity => (entity.entity_id || "").split(".")[0];
    const cameras = entities.filter(entity => domain(entity) === "camera");
    const climates = entities.filter(entity => ["climate", "humidifier", "fan"].includes(domain(entity)));
    const lights = entities.filter(entity => domain(entity) === "light");
    const switches = entities.filter(entity => ["switch", "input_boolean"].includes(domain(entity)));
    const contacts = entities.filter(entity => this._isContactEntity(entity));
    const excluded = new Set([...cameras, ...climates, ...lights, ...switches, ...contacts].map(entity => entity.entity_id));
    const grouped = this._roomDeviceGroups(entities.filter(entity => !excluded.has(entity.entity_id)));
    const section = (title, icon, count, content) => `<section class="room-section"><div class="room-section-head"><div class="room-section-icon">${this._icon(icon,22)}</div><div><h3>${title}</h3><small>${count} ${count === 1 ? "Gerät" : "Geräte"}</small></div></div>${content}</section>`;
    const parts = [];
    if (cameras.length) parts.push(section("Kamera", "mdi:camera", cameras.length, `<div class="room-camera-grid">${cameras.map(camera => this._roomCameraCard(camera)).join("")}</div>`));
    if (climates.length) parts.push(section("Heizung", "mdi:thermostat", climates.length, `<div class="popup-device-grid">${climates.map(entity => this._popupControl(entity)).join("")}</div>`));
    const lightSwitchSections = [];
    if (lights.length) lightSwitchSections.push(section("Licht", "mdi:lightbulb", lights.length, `<div class="popup-device-grid">${lights.map(entity => this._popupControl(entity)).join("")}</div>`));
    if (switches.length) lightSwitchSections.push(section("Schalter", "mdi:power", switches.length, `<div class="popup-device-grid">${switches.map(entity => this._popupControl(entity)).join("")}</div>`));
    if (lightSwitchSections.length) parts.push(`<div class="room-light-switch-row">${lightSwitchSections.join("")}</div>`);
    const performanceEnergy = this._roomPerformanceEnergyMarkup(this._selected, this._areaEntities(this._selected));
    if (performanceEnergy) parts.push(`<section class="room-section room-performance-section"><div class="room-section-head"><div class="room-section-icon">${this._icon("mdi:flash",22)}</div><div><h3>Leistung &amp; Energie</h3></div></div>${performanceEnergy}</section>`);
    if (contacts.length) parts.push(section("Fenster und Türen", "mdi:door", contacts.length, `<div class="contact-device-grid">${contacts.map(entity => this._contactDeviceCard(entity)).join("")}</div>`));
    if (grouped.length) parts.push(section("Weitere Geräte", "mdi:devices", grouped.length, `<div class="entity-grid room-device-grid">${grouped.map(group => this._roomDeviceCard(group)).join("")}</div>`));
    return parts.join("");
  }

  _setClimateDialValue(dial, rawValue) {
    const min = Number(dial.dataset.min), max = Number(dial.dataset.max);
    const value = Math.max(min, Math.min(max, Math.round(Number(rawValue) * 2) / 2));
    const ratio = Math.max(0, Math.min(1, (value - min) / Math.max(0.1, max - min)));
    dial.dataset.value = String(value);
    dial.style.setProperty("--dial-progress", `${(ratio * 75).toFixed(2)}%`);
    const dotAngle = (135 + ratio * 270) * Math.PI / 180;
    dial.style.setProperty("--dial-dot-x", `${(50 + 29.7 * Math.cos(dotAngle)).toFixed(3)}%`);
    dial.style.setProperty("--dial-dot-y", `${(50 + 29.7 * Math.sin(dotAngle)).toFixed(3)}%`);
    dial.setAttribute("aria-valuenow", String(value));
    const id = dial.dataset.climateTemp;
    const unit = this._hass?.states?.[id]?.attributes?.temperature_unit || "°C";
    const label = this.shadowRoot.querySelector(`[data-temp-value="${CSS.escape(id)}"]`);
    if (label) label.textContent = `${value.toLocaleString("de-DE", { maximumFractionDigits: 1 })}${unit}`;
  }

  _roomDeviceGroups(entities) {
    const groups = new Map();
    for (const entity of entities) {
      const key = entity.device_id ? `device:${entity.device_id}` : `entity:${entity.entity_id}`;
      if (!groups.has(key)) groups.set(key, { deviceId: entity.device_id || "", entities: [] });
      groups.get(key).entities.push(entity);
    }
    return [...groups.values()].map(group => {
      const device = group.deviceId ? this._deviceById.get(group.deviceId) || this._devices.find(item => item.id === group.deviceId) : null;
      const name = device?.name_by_user || device?.name || group.entities[0]?.name || group.entities[0]?.original_name || this._friendly(group.entities[0]);
      return { ...group, name, entities: group.entities.sort((a, b) => this._friendly(a).localeCompare(this._friendly(b), "de")) };
    }).sort((a, b) => a.name.localeCompare(b.name, "de"));
  }

  _roomDeviceCard(group) {
    const entities = group.entities;
    const active = entities.some(entity => ["on", "heat", "cool", "auto", "open", "playing"].includes(String(entity.stateObj?.state || "").toLowerCase()));
    const rows = entities.map(entity => {
      const domain = entity.entity_id.split(".")[0];
      const toggleable = ["light", "switch", "input_boolean"].includes(domain);
      const isOn = entity.stateObj?.state === "on";
      const disabled = this._isToggleDisabled(entity.entity_id);
      const unit = entity.stateObj?.attributes?.unit_of_measurement;
      const rowDetail = unit ? `${this._stateText(entity)}` : this._stateText(entity);
      return `<div class="room-device-entity"><button class="room-device-entity-details" data-entity="${this._esc(entity.entity_id)}" title="Details öffnen"><span class="entity-icon">${this._icon(this._iconFor(entity),18)}</span><span class="room-device-entity-name">${this._esc(this._friendly(entity))}</span><strong>${this._esc(rowDetail)}</strong></button>${toggleable ? `<button class="quick-action ${isOn ? "active" : ""}" data-toggle="${this._esc(entity.entity_id)}" ${disabled ? 'disabled title="Bedienung in den Einstellungen deaktiviert"' : ""}>${this._icon(isOn ? "mdi:power" : "mdi:power-standby",16)} ${isOn ? "Aus" : "Ein"}</button>` : ""}</div>`;
    }).join("");
    return `<article class="entity-card room-device-card ${active ? "is-on" : ""}" data-room-device="${this._esc(group.deviceId || entities[0]?.entity_id || "")}"><header class="room-device-card-head"><span class="entity-icon">${this._icon(this._iconFor(entities[0]),22)}</span><strong>${this._esc(group.name)}</strong><small>${entities.length} ${entities.length === 1 ? "Entität" : "Entitäten"}</small></header><div class="room-device-entities">${rows}</div></article>`;
  }

  _roomContactSummary(entities) {
    const contacts = (entities || []).filter(entity => this._isContactEntity(entity));
    const openContacts = contacts.filter(entity => this._isContactOpen(entity));
    const representative = openContacts[0] || contacts[0] || null;
    return {
      count: contacts.length,
      openCount: openContacts.length,
      icon: representative ? this._contactIcon(representative, openContacts.length > 0) : "",
      label: openContacts.length
        ? `${openContacts.length} offene Tür${openContacts.length === 1 ? "" : "en"} oder Fenster`
        : contacts.length ? "Türen und Fenster geschlossen" : "",
    };
  }

  _roomCurrentTemperature(entities) {
    const climateValues = (entities || [])
      .filter(entity => entity.entity_id.startsWith("climate."))
      .map(entity => ({
        entityId: entity.entity_id,
        value: Number(entity.stateObj?.attributes?.current_temperature),
        unit: entity.stateObj?.attributes?.temperature_unit || "°C",
      }))
      .filter(item => Number.isFinite(item.value) && item.value > -50 && item.value < 100);
    if (climateValues.length) return climateValues[0];

    const sensorValues = (entities || [])
      .filter(entity => entity.entity_id.startsWith("sensor.") &&
        entity.stateObj?.attributes?.device_class === "temperature")
      .map(entity => ({
        entityId: entity.entity_id,
        value: Number(entity.stateObj?.state),
        unit: entity.stateObj?.attributes?.unit_of_measurement || "°C",
      }))
      .filter(item => Number.isFinite(item.value) && item.value > -50 && item.value < 100);
    if (!sensorValues.length) return null;

    // Falls mehrere Temperatursensoren im Raum vorhanden sind, den Mittelwert anzeigen.
    const average = sensorValues.reduce((sum, item) => sum + item.value, 0) / sensorValues.length;
    return { value: average, unit: sensorValues[0].unit, entityId: sensorValues[0].entityId };
  }

  _roomTemperatureBadgeMarkup(entities) {
    const temperature = this._roomCurrentTemperature(entities);
    if (!temperature) return "";
    const unit = String(temperature.unit || "°C").slice(0, 8);
    return `<span class="area-temperature-badge" data-room-temperature data-room-badge-entity="${this._esc(temperature.entityId || "")}" role="button" tabindex="0" title="Temperaturdetails öffnen">${this._icon("mdi:thermometer",13)}<span>${temperature.value.toLocaleString("de-DE",{minimumFractionDigits:1,maximumFractionDigits:1})}${this._esc(unit)}</span></span>`;
  }

  _roomDailyRepresentativeEntity(entities) {
    const energy = (entities || []).find(entity => this._isEnergyEntity(entity));
    const power = (entities || []).find(entity => this._isPowerEntity(entity));
    return energy?.entity_id || power?.entity_id || "";
  }

  _overviewView(areas, all, unassigned) {
    const orderedAreas = this._roomOrderedAreas(areas).filter(a => !this._hiddenRooms.has(a.area_id));
    this._prepareRoomDailyStatistics();
    const cards = orderedAreas.map(a => {
      const es = this._areaEntities(a.area_id);
      const lightOn=es.some(e=>this._categoryFor(e)==="light"&&e.stateObj?.state==="on"), switchOn=es.some(e=>this._categoryFor(e)==="switch"&&e.stateObj?.state==="on");
      const contacts=this._roomContactSummary(es);
      const roomP=es.filter(e=>this._isPowerEntity(e)).reduce((n,e)=>{const v=Number(e.stateObj?.state)||0;return n+((e.stateObj?.attributes?.unit_of_measurement||"").toLowerCase()==="kw"?v*1000:v);},0);
      const dailyText=this._roomDailyConsumptionText(es);
      const dailyValue=Number(String(dailyText).replace(/\./g,"").replace(",",".").match(/-?\d+(?:\.\d+)?/)?.[0]);
      const contactIndicator=contacts.openCount?`<span class="area-device-indicator room-contact-indicator is-open" data-room-status-icon="contact" title="${this._esc(contacts.label)}" aria-label="${this._esc(contacts.label)}"><span class="entity-icon">${this._icon(contacts.icon,20)}</span></span>`:"";
      const powerEntityId=es.find(entity=>this._isPowerEntity(entity))?.entity_id || "";
      const dailyEntityId=this._roomDailyRepresentativeEntity(es);
      return `<button class="area-card" draggable="true" data-area-card="${this._esc(a.area_id)}" data-room-popup="${this._esc(a.area_id)}"><div class="area-card-content"><div class="area-device-icons">${lightOn?`<span class="area-device-indicator is-on" data-room-status-icon="light"><span class="entity-icon">${this._icon("mdi:lightbulb-on",20)}</span></span>`:""}${switchOn?`<span class="area-device-indicator is-on" data-room-status-icon="switch"><span class="entity-icon">${this._icon("mdi:power",20)}</span></span>`:""}${contactIndicator}</div><div class="area-heading"><div class="area-icon">${this._icon(a.icon || "mdi:door",23)}</div><div class="area-title">${this._esc(this._roomWidgetTitle(a))}</div></div><div class="area-energy">${roomP>0?`<span data-room-power data-room-badge-entity="${this._esc(powerEntityId)}" role="button" tabindex="0" title="Leistungsdetails öffnen">${this._icon("mdi:flash",13)} <span>${roomP.toLocaleString("de-DE",{maximumFractionDigits:0})} W</span></span>`:""}${dailyValue>0?`<span data-room-daily-badge data-room-badge-entity="${this._esc(dailyEntityId)}" role="button" tabindex="0" title="Verbrauchsdetails öffnen">${this._icon("mdi:counter",13)} <span data-room-daily-consumption="${this._esc(a.area_id)}">${dailyText}</span></span>`:""}</div>${this._roomTemperatureBadgeMarkup(es)}</div></button>`;
    }).join("");
    const visibleLights = all.filter(e => this._categoryFor(e) === "light");
    const visibleSwitches = all.filter(e => this._categoryFor(e) === "switch");
    const contacts = all.filter(e => this._isContactEntity(e));
    const open = contacts.filter(e => this._isContactOpen(e)).length;
    const activeLights=visibleLights.filter(e=>e.stateObj?.state==="on").length, activeSwitches=visibleSwitches.filter(e=>e.stateObj?.state==="on").length;
    const climates=all.filter(e=>e.entity_id.startsWith("climate.") && Number.isFinite(Number(e.stateObj?.attributes?.current_temperature)));
    const climateTemps=climates.map(e=>Number(e.stateObj.attributes.current_temperature));
    const climateActive=all.some(e=>e.entity_id.startsWith("climate.") && String(e.stateObj?.state||"").toLowerCase()!=="off");
    const climateMin=climateTemps.length?Math.min(...climateTemps):null, climateMax=climateTemps.length?Math.max(...climateTemps):null;
    return `<section class="overview-main-widget">
      <header class="overview-main-head"><h2>Übersicht</h2></header>
      <div class="overview-mini-grid">
      <button class="overview-mini mini-climate ${climateActive?"is-on":""}" data-overview-popup="climate"><span class="mini-icon">${this._icon("mdi:thermostat",23)}</span><span><small>Klima</small><strong>${climateMin===null?"–":climateMin.toLocaleString("de-DE",{maximumFractionDigits:1})+"°"} <em>bis</em> ${climateMax===null?"–":climateMax.toLocaleString("de-DE",{maximumFractionDigits:1})+"°"}</strong></span><span class="mini-chevron">${this._icon("mdi:chevron-right",19)}</span></button>
      <button class="overview-mini mini-light ${activeLights?"is-on":""}" data-overview-popup="light"><span class="mini-icon">${this._icon(activeLights?"mdi:lightbulb-on":"mdi:lightbulb",23)}</span><span><small>Licht</small><strong><span data-overview-active-count="light">${activeLights}</span> <em>/ ${visibleLights.length} eingeschaltet</em></strong></span><span class="mini-chevron">${this._icon("mdi:chevron-right",19)}</span></button>
      <button class="overview-mini mini-switch ${activeSwitches?"is-on":""}" data-overview-popup="switch"><span class="mini-icon">${this._icon("mdi:power",23)}</span><span><small>Schalter</small><strong><span data-overview-active-count="switch">${activeSwitches}</span> <em>/ ${visibleSwitches.length} eingeschaltet</em></strong></span><span class="mini-chevron">${this._icon("mdi:chevron-right",19)}</span></button>
      <button class="overview-mini mini-contact ${open ? "is-warning" : ""}" data-overview-popup="contact"><span class="mini-icon">${this._icon(open ? "mdi:door-open" : "mdi:door-closed",23)}</span><span><small>Türen & Fenster</small><strong><span data-overview-open-count>${open}</span> <em>offen / ${contacts.length} gesamt</em></strong></span><span class="mini-chevron">${this._icon("mdi:chevron-right",19)}</span></button>
      </div>
    </section>
    <section class="overview-main-widget overview-rooms-widget">
      <header class="overview-main-head"><h2>Räume</h2></header>
      ${areas.length ? `<div class="area-grid">${cards}</div>` : `<div class="empty">Es wurden noch keine Bereiche in Home Assistant gefunden.</div>`}
    </section>`;
  }

  _overviewPopup(kind) {
    const openOnly = kind === "open-contact";
    const matchesKind=e=>{
      const d=e.entity_id.split(".")[0];
      if(kind==="light") return d==="light";
      if(kind==="switch") return ["switch","input_boolean"].includes(d);
      if(kind==="climate") return d==="climate";
      return this._isContactEntity(e);
    };
    const allEntities=this._allAssignedEntities({includeHidden:!openOnly})
      .filter(matchesKind)
      .filter(entity => !openOnly || this._isContactOpen(entity));
    const entities=allEntities.filter(e=>!this._isHidden(e));
    const title=openOnly?"Offene Türen & Fenster":{light:"Lichter",switch:"Schalter",contact:"Türen & Fenster",climate:"Klima"}[kind]||"Geräte";
    const content=kind==="light"||kind==="switch"||kind==="climate"
      ? `<div class="popup-device-grid${kind==="climate"?" climate-device-grid":""}">${entities.map(e=>this._popupControl(e)).join("")}</div>`
      : `<div class="contact-device-grid">${entities.map(e=>{
          return this._contactDeviceCard(e);
        }).join("")}</div>`;
    const expanded=this._expandedOverviewDeviceLists.has(kind);
    const allDevicesList=allEntities.length?`<div class="popup-section"><button class="room-device-list-toggle" data-toggle-overview-device-list="${this._esc(kind)}" aria-expanded="${expanded}"><span>Alle Geräte <small>${entities.length} sichtbar · ${allEntities.length} gesamt</small></span>${this._icon(expanded?"mdi:chevron-up":"mdi:chevron-down",20)}</button>${expanded?`<div class="popup-all-list">${allEntities.map(e=>{const hidden=this._isHidden(e);return `<div class="popup-list-row ${hidden?"is-hidden":""}" data-entity="${this._esc(e.entity_id)}"><span>${this._icon(this._iconFor(e),18)} <strong>${this._esc(this._friendly(e))}</strong></span><span>${hidden?"Ausgeblendet · ":""}${this._esc(this._stateText(e))}</span><button class="room-device-visibility" data-overview-visibility="${this._esc(e.entity_id)}" aria-label="${hidden?"Gerät einblenden":"Gerät ausblenden"}: ${this._esc(this._friendly(e))}">${this._icon(hidden?"mdi:eye":"mdi:eye-off",17)}<span>${hidden?"Einblenden":"Ausblenden"}</span></button><button class="detail-action" data-entity="${this._esc(e.entity_id)}">Details</button></div>`;}).join("")}</div>`:""}</div>`:"";
    return `<div class="room-modal-backdrop"><section class="room-modal overview-modal" role="dialog" aria-modal="true"><header class="room-modal-head"><div><h2>${title}</h2></div><button class="modal-close" data-close-overview>${this._icon("mdi:close",22)}</button></header>${entities.length?content:`<div class="empty">Keine sichtbaren Geräte vorhanden.</div>`}${allDevicesList}</section></div>`;
  }

  _entityGrid(entities) {
    if (!entities.length) return `<div class="empty">Keine passenden Geräte oder Entitäten vorhanden.</div>`;
    return `<div class="entity-grid">${entities.map(e => {
      const domain = e.entity_id.split(".")[0];
      const state = e.stateObj?.state;
      const active = ["on","heat","cool","auto","open","playing"].includes(state);
      const quickToggle = ["light","switch","input_boolean"].includes(domain);
      const toggleDisabled = this._isToggleDisabled(e.entity_id);
      const area = this._areaName(this._entityAreaId(e));
      const quickLabel = state === "on" ? "Ausschalten" : "Einschalten";
      return `<article class="entity-card ${active ? "is-on" : ""}">
        <button class="entity-details" data-entity="${this._esc(e.entity_id)}" title="Details öffnen">
          <div class="entity-top"><span class="entity-icon">${this._icon(this._iconFor(e),24)}</span><span class="entity-state">${this._esc(this._stateText(e))}</span></div>
          <strong>${this._esc(this._friendly(e))}</strong>
          <small>${this._esc(area)} · ${this._esc(domain)}</small>
        </button>
        <div class="entity-actions">
          <button class="detail-action" data-entity="${this._esc(e.entity_id)}">${this._icon("mdi:information-outline",16)} Details</button>
          ${quickToggle ? `<button class="quick-action ${state === "on" ? "active" : ""}" data-toggle="${this._esc(e.entity_id)}" ${toggleDisabled?'disabled title="Bedienung in den Einstellungen deaktiviert"':""}>${this._icon(state === "on" ? "mdi:power" : "mdi:power-standby",16)} ${quickLabel}</button>` : `<span class="action-hint">${domain === "climate" ? "Temperatur & Modus in Details" : "Weitere Aktionen in Details"}</span>`}
        </div>
      </article>`;
    }).join("")}</div>`;
  }
  _energyEntityState(entityId) {
    if (!entityId) return null;
    const registryEntity = this._entities.find(e => e.entity_id === entityId);
    if (this._hiddenEntities.has(entityId) || (registryEntity && this._isHidden(registryEntity))) return null;
    return this._hass.states[entityId] || null;
  }

  _energyDeviceEntities() {
    return this._allAssignedEntities().filter(e => this._isPowerEntity(e) || this._isEnergyEntity(e));
  }

  _allPowerSensorEntities() {
    const registry = new Map(this._entities.map(entity => [entity.entity_id, entity]));
    return Object.values(this._hass?.states || {})
      .filter(state => state.entity_id?.startsWith("sensor.") && this._isPowerEntity({ entity_id: state.entity_id, stateObj: state }))
      .map(state => ({ ...(registry.get(state.entity_id) || {}), entity_id: state.entity_id, stateObj: state }))
      .sort((a, b) => this._energyDisplayName(a).localeCompare(this._energyDisplayName(b), "de"));
  }

  _energyPowerEntity(source, sourceType = source?.type || "") {
    const configuredId = this._energyConfig?.[sourceType];
    const candidates = [
      configuredId,
      source?.stat_rate,
      source?.power_config?.stat_rate,
      source?.power_config?.stat_rate_inverted,
      source?.power_config?.stat_rate_from,
      source?.power_config?.stat_rate_to,
      source?.power_entity,
    ].filter(Boolean);
    const found = candidates.map(id => ({ id, state: this._energyEntityState(id) })).find(x => x.state) || null;
    if (found && this._energyConfig?.invert?.[found.id]) { const n=Number(found.state.state); if(Number.isFinite(n)) return {...found,state:{...found.state,state:String(-n)}}; }
    return found;
  }

  _energyFormat(entity, fallbackUnit = "") {
    if (!entity?.state || ["unknown", "unavailable"].includes(entity.state.state)) return "–";
    const value = Number(entity.state.state);
    if (!Number.isFinite(value)) return this._esc(entity.state.state);
    const unit = entity.state.attributes.unit_of_measurement || fallbackUnit;
    const displayValue = /^(w|kw)$/i.test(String(unit)) ? Math.abs(value) : value;
    return `${displayValue.toLocaleString("de-DE", { maximumFractionDigits: 1 })}${unit ? " " + this._esc(unit) : ""}`;
  }

  _energyShare(source, total) { const a=Number(source?.state?.state ?? source?.state), b=Number(total?.state?.state ?? total?.state); return Number.isFinite(a)&&Number.isFinite(b)&&b!==0?Math.max(0,Math.min(100,Math.round(Math.abs(a)/Math.abs(b)*100))):0; }
  _energyAutarky(solar, grid) { const a=Number(solar?.state?.state ?? solar?.state), b=Number(grid?.state?.state ?? grid?.state); return Number.isFinite(a)&&Number.isFinite(b)&&a+b>0?Math.round(Math.abs(a)/(Math.abs(a)+Math.max(0,b))*100):0; }
  _energySelfUse(solar, grid) { const a=Number(solar?.state), b=Number(grid?.state); return Number.isFinite(a)&&Number.isFinite(b)&&a>0?Math.max(0,Math.min(100,Math.round((a-Math.max(0,-b))/a*100))):0; }

  _energyStatisticsWindow(period, now = new Date()) {
    const start = period === "day"
      ? new Date(now.getFullYear(), now.getMonth(), now.getDate())
      : period === "month"
        ? new Date(now.getFullYear(), now.getMonth(), 1)
        : new Date(now.getFullYear(), 0, 1);
    return { start, end: now, bucket: period === "day" ? "hour" : "day" };
  }

  _previousEnergyStatisticsWindow(period, currentStart) {
    const end = new Date(currentStart);
    const start = new Date(currentStart);
    if (period === "day") start.setDate(start.getDate() - 1);
    else if (period === "month") start.setMonth(start.getMonth() - 1);
    else start.setFullYear(start.getFullYear() - 1);
    return { start, end };
  }

  _roomDailyEnergyStatisticsWindow(now = new Date()) {
    // HA liefert Statistik-Zeitpunkte als UTC-Zeitstempel. Die lokale Mitternacht
    // wird hier als exakter Zeitpunkt verwendet; die Abfrage reicht zurück, damit
    // ein kumulierter Ausgangswert vor Tagesbeginn vorhanden ist.
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const queryStart = new Date(start.getTime() - 2 * 60 * 60 * 1000);
    return { start, queryStart, end: now, bucket: "5minute" };
  }

  _ensureRoomDailyEnergyStatistics(entities) {
    if (!this._hass?.callWS) return null;
    const window = this._roomDailyEnergyStatisticsWindow();
    const ids = [...new Set(entities.map(entity => entity.entity_id).filter(Boolean))].sort();
    if (!ids.length) return null;
    const key = `${window.start.getTime()}:${ids.join(",")}`;
    const cached = this._roomDailyEnergyStatsCache.get(key);
    if (cached?.expiresAt > Date.now()) return key;
    if (this._roomDailyEnergyStatsLoading.has(key)) return key;
    if (this._roomDailyEnergyStatsErrors.get(key)?.expiresAt > Date.now()) return key;
    this._roomDailyEnergyStatsCache.delete(key);
    this._roomDailyEnergyStatsErrors.delete(key);

    this._roomDailyEnergyStatsLoading.add(key);
    Promise.resolve().then(() => this._hass.callWS({
      type: "recorder/statistics_during_period",
      start_time: window.queryStart.toISOString(),
      end_time: window.end.toISOString(),
      statistic_ids: ids,
      period: window.bucket,
      // Nur "sum" verwenden: "state" ist kein verlässlicher Ersatz für
      // den kumulierten Energiezähler der Langzeitstatistik.
      types: ["sum"],
    })).then(result => {
      const values = new Map();
      const toTimestampMs = value => {
        if (typeof value === "number") return value < 1e12 ? value * 1000 : value;
        return Date.parse(value);
      };

      for (const id of ids) {
        const unit = String(this._hass.states[id]?.attributes?.unit_of_measurement || "").trim().toLowerCase();
        const multiplier = unit === "wh" ? 1 : unit === "kwh" ? 1000 : unit === "mwh" ? 1000000 : null;
        if (multiplier === null) continue;

        const stats = [...(result?.[id] || result?.statistics?.[id] || [])]
          .map(stat => ({ startMs: toTimestampMs(stat.start), sum: Number(stat.sum) }))
          .filter(stat => Number.isFinite(stat.startMs) && Number.isFinite(stat.sum))
          .sort((a, b) => a.startMs - b.startMs);

        // "sum" ist kumuliert. Vergleichen Sie den letzten Messpunkt vor
        // Mitternacht mit dem letzten verfügbaren Messpunkt ab Mitternacht.
        // Dadurch werden nicht einzelne Stunden-Differenzen aufsummiert und
        // der Verbrauch vor Tagesbeginn wird nicht dem aktuellen Tag zugeschlagen.
        let midnightBaseline = null;
        let latestToday = null;
        for (const stat of stats) {
          if (stat.startMs < window.start.getTime()) midnightBaseline = stat.sum;
          else latestToday = stat.sum;
        }

        if (midnightBaseline === null || latestToday === null) continue;
        const dailyDifference = latestToday - midnightBaseline;
        // Ein negativer Sprung deutet auf einen Reset/eine Statistik-Korrektur
        // hin. Nicht als positiver Tagesverbrauch umdeuten.
        if (!Number.isFinite(dailyDifference) || dailyDifference < 0) continue;
        values.set(id, dailyDifference * multiplier);
      }

      this._roomDailyEnergyStatsCache.set(key, { values, expiresAt: Date.now() + 300000 });
      this._roomDailyEnergyStatsErrors.delete(key);
    }).catch(err => {
      this._roomDailyEnergyStatsErrors.set(key, { error: err, expiresAt: Date.now() + 300000 });
      this._logHomeAssistant("warning", "Tagesverbrauchsstatistiken konnten nicht geladen werden", err);
    }).finally(() => {
      this._roomDailyEnergyStatsLoading.delete(key);
      if (this._page === "home") this._updateRoomDailyConsumptionValues();
    });
    return key;
  }

  _prepareRoomDailyStatistics() {
    const entities = this._areas.flatMap(area => this._areaEntities(area.area_id));
    const energyEntities = entities.filter(entity => this._isEnergyEntity(entity));
    const powerEntities = entities.filter(entity => this._isPowerEntity(entity));
    this._roomDailyEnergyStatisticsKey = this._ensureRoomDailyEnergyStatistics(energyEntities);
    const powerSources = Object.fromEntries(powerEntities.map(entity => [entity.entity_id, { id: entity.entity_id, state: entity.stateObj }]));
    this._roomDailyPowerStatisticsKey = this._ensureEnergySummaryStatistics("day", powerSources);
  }

  _roomDailyConsumptionText(entities) {
    // Tages-Energie ausschließlich aus den Energie-Sensoren des Raums bilden.
    // Leistungssensoren werden hier bewusst nicht integriert oder als Ersatz verwendet.
    const energyEntities = (entities || []).filter(entity => !this._isHidden(entity) && this._isEnergyEntity(entity));
    if (!energyEntities.length) return "– kWh";

    const energyStats = this._roomDailyEnergyStatisticsKey
      ? this._roomDailyEnergyStatsCache.get(this._roomDailyEnergyStatisticsKey)
      : null;
    if (!energyStats) {
      return this._roomDailyEnergyStatisticsKey && this._roomDailyEnergyStatsLoading.has(this._roomDailyEnergyStatisticsKey)
        ? "Lade …"
        : "Keine Statistik";
    }

    let totalWh = 0;
    let hasData = false;
    for (const entity of energyEntities) {
      const value = energyStats.values.get(entity.entity_id);
      if (!Number.isFinite(value)) continue;
      totalWh += value;
      hasData = true;
    }
    if (hasData) return `${(totalWh / 1000).toLocaleString("de-DE", { maximumFractionDigits: 2 })} kWh`;
    return this._roomDailyEnergyStatsLoading.has(this._roomDailyEnergyStatisticsKey) ? "Lade …" : "Keine Statistik";
  }

  _updateRoomDailyConsumptionValues() {
    if (!this.shadowRoot) return;
    this._prepareRoomDailyStatistics();
    this.shadowRoot.querySelectorAll(".area-card[data-area-card]").forEach(card => {
      const areaId = card.dataset.areaCard;
      const text = this._roomDailyConsumptionText(this._areaEntities(areaId));
      const match = String(text).replace(/\./g, "").replace(",", ".").match(/-?\d+(?:\.\d+)?/);
      const value = match ? Number(match[0]) : 0;
      let badge = card.querySelector("[data-room-daily-badge]");
      if (value > 0) {
        if (!badge) {
          badge = document.createElement("span");
          badge.dataset.roomDailyBadge = "";
          badge.innerHTML = '<ha-icon icon="mdi:counter"></ha-icon> <span data-room-daily-consumption></span>';
          card.querySelector(".area-energy")?.appendChild(badge);
        }
        const valueNode = badge.querySelector("[data-room-daily-consumption]");
        if (valueNode) { valueNode.dataset.roomDailyConsumption = areaId; valueNode.textContent = text; }
        badge.dataset.roomBadgeEntity = this._roomDailyRepresentativeEntity(this._areaEntities(areaId));
        badge.setAttribute("role", "button");
        badge.setAttribute("tabindex", "0");
        badge.title = "Verbrauchsdetails öffnen";
      } else if (badge) badge.remove();
    });
    this.shadowRoot.querySelectorAll("[data-room-performance-energy]").forEach(tile => {
      const areaId = tile.dataset.roomPerformanceEnergy;
      const entities = this._areaEntities(areaId);
      const powerW = entities.filter(entity => this._isPowerEntity(entity)).reduce((total, entity) => {
        const value = Number(entity.stateObj?.state);
        if (!Number.isFinite(value)) return total;
        const unit = String(entity.stateObj?.attributes?.unit_of_measurement || "").toLowerCase();
        return total + (unit === "kw" ? value * 1000 : value);
      }, 0);
      const powerNode = tile.querySelector("[data-room-performance-power]");
      const dailyNode = tile.querySelector("[data-room-performance-daily]");
      if (powerNode) powerNode.textContent = `${powerW.toLocaleString("de-DE", { maximumFractionDigits: 0 })} W`;
      if (dailyNode) dailyNode.textContent = this._roomDailyConsumptionText(entities);
    });
  }

  _energySummaryStatisticsKey(period, entities, window) {
    const ids = [...new Set(Object.values(entities).filter(Boolean).map(entity => entity.id).filter(Boolean))].sort();
    return `${period}:${window.start.getTime()}:${ids.join(",")}`;
  }

  _ensureEnergySummaryStatistics(period, entities) {
    if (!this._hass?.callWS) return null;
    const window = this._energyStatisticsWindow(period);
    const previousWindow = this._previousEnergyStatisticsWindow(period, window.start);
    const ids = [...new Set(Object.values(entities).filter(Boolean).map(entity => entity.id).filter(Boolean))].sort();
    const key = this._energySummaryStatisticsKey(period, entities, window);
    const cached = this._energySummaryStatsCache.get(key);
    if (cached?.expiresAt > Date.now()) return key;
    if (this._energySummaryStatsLoading.has(key)) return key;
    if (this._energySummaryStatsErrors.get(key)?.expiresAt > Date.now()) return key;
    this._energySummaryStatsCache.delete(key);
    this._energySummaryStatsErrors.delete(key);
    if (!ids.length) {
      this._energySummaryStatsCache.set(key, { values: new Map(), expiresAt: Date.now() + 600000 });
      return key;
    }

    this._energySummaryStatsLoading.add(key);
    Promise.resolve().then(() => this._hass.callWS({
      type: "recorder/statistics_during_period",
      start_time: previousWindow.start.toISOString(),
      end_time: window.end.toISOString(),
      statistic_ids: ids,
      period: window.bucket,
      types: ["mean"],
    })).then(result => {
      const values = new Map();
      const previousValues = new Map();
      for (const id of ids) {
        const unit = String(this._hass.states[id]?.attributes?.unit_of_measurement || "W").toLowerCase();
        const multiplier = unit === "kw" ? 1000 : unit === "w" ? 1 : null;
        if (multiplier === null) throw new Error(`Nicht unterstützte Leistungseinheit für ${id}: ${unit}`);
        const stats = result?.[id] || result?.statistics?.[id] || [];
        const totals = { current: { positiveWh: 0, negativeWh: 0, hasData: false }, previous: { positiveWh: 0, negativeWh: 0, hasData: false } };
        for (const stat of stats) {
          if (stat.mean == null || stat.mean === "") continue;
          const mean = Number(stat.mean);
          const startMs = typeof stat.start === "number" ? stat.start : Date.parse(stat.start);
          if (!Number.isFinite(mean) || !Number.isFinite(startMs)) continue;
          let bucketEndMs = typeof stat.end === "number" ? stat.end : stat.end ? Date.parse(stat.end) : NaN;
          if (!Number.isFinite(bucketEndMs)) {
            const bucketEnd = new Date(startMs);
            if (window.bucket === "hour") bucketEnd.setHours(bucketEnd.getHours() + 1);
            else bucketEnd.setDate(bucketEnd.getDate() + 1);
            bucketEndMs = bucketEnd.getTime();
          }
          const watts = mean * multiplier * (this._energyConfig.invert?.[id] ? -1 : 1);
          for (const [rangeName, range] of [["current", window], ["previous", previousWindow]]) {
            const overlapMs = Math.max(0, Math.min(bucketEndMs, range.end.getTime()) - Math.max(startMs, range.start.getTime()));
            if (!overlapMs) continue;
            const wattHours = watts * overlapMs / 3600000;
            totals[rangeName].positiveWh += Math.max(0, wattHours);
            totals[rangeName].negativeWh += Math.max(0, -wattHours);
            totals[rangeName].hasData = true;
          }
        }
        if (totals.current.hasData) values.set(id, totals.current);
        if (totals.previous.hasData) previousValues.set(id, totals.previous);
      }
      this._energySummaryStatsCache.set(key, { values, previousValues, expiresAt: Date.now() + 600000 });
      this._energySummaryStatsErrors.delete(key);
    }).catch(err => {
      this._energySummaryStatsErrors.set(key, { error: err, expiresAt: Date.now() + 300000 });
      this._logHomeAssistant("warning", "Energie-Statistiken konnten nicht geladen werden", err);
    }).finally(() => {
      this._energySummaryStatsLoading.delete(key);
      if (this._page === "energy") this._render();
      else if (this._page === "home" && this._selected === "overview") this._updateRoomDailyConsumptionValues();
    });
    return key;
  }

  _summaryTileValue(key, entities, period, statsKey) {
    if (period === "current") {
      const power = entity => this._energyFormat(entity, "W");
      if (key === "autarky") return `${this._energyAutarky(entities.solar, entities.grid && Number(entities.grid.state?.state) > 0 ? entities.grid : null)} %`;
      if (key === "grid") return power(entities.grid && Number(entities.grid.state?.state) > 0 ? entities.grid : null);
      return power(entities[key]);
    }

    const cached = this._energySummaryStatsCache.get(statsKey);
    if (!cached) return this._energySummaryStatsErrors.has(statsKey) ? "Statistik nicht verfügbar" : "Lade …";
    return this._formatSummaryNumericValue(this._summaryTileNumericValue(key, entities, cached.values), key);
  }

  _summaryTileNumericValue(key, entities, values) {
    const energyFor = (role, positiveOnly = false) => {
      const entity = entities[role];
      const value = entity && values.get(entity.id);
      if (!value) return null;
      return positiveOnly ? value.positiveWh / 1000 : (value.positiveWh + value.negativeWh) / 1000;
    };
    if (key === "autarky") {
      const solar = energyFor("solar");
      const grid = energyFor("grid", true);
      return solar === null || grid === null || solar + grid === 0 ? null : solar / (solar + grid) * 100;
    }
    return energyFor(key, key === "grid");
  }

  _formatSummaryNumericValue(value, key = "") {
    if (value === null || !Number.isFinite(value)) return "Keine Statistik";
    if (key === "autarky") return `${Math.round(value)} %`;
    return this._energyFormat({ state: { state: String(value), attributes: { unit_of_measurement: "kWh" } } });
  }

  _summaryTileComparison(key, entities, period, statsKey) {
    const cached = this._energySummaryStatsCache.get(statsKey);
    if (!cached) return this._energySummaryStatsErrors.has(statsKey) ? "Vergleich nicht verfügbar" : "Vergleich lädt …";
    const previous = this._summaryTileNumericValue(key, entities, cached.previousValues || new Map());
    const current = this._summaryTileNumericValue(key, entities, cached.values);
    if (!Number.isFinite(previous) || !Number.isFinite(current)) return "Keine Vergleichsdaten";
    const delta = previous === 0 ? null : (current - previous) / Math.abs(previous) * 100;
    const periodLabel = period === "day" ? "Vortag" : period === "month" ? "Vormonat" : "Vorjahr";
    const previousText = key === "autarky" ? `${Math.round(previous)} %` : this._energyFormat({ state: { state: String(previous), attributes: { unit_of_measurement: "kWh" } } });
    return `${periodLabel}: ${previousText} · ${delta === null ? "–" : `${delta > 0 ? "+" : ""}${delta.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`}`;
  }

  _summaryTile(key, label, entities, icon) {
    const period = this._energySummaryPeriod;
    const statsKey = period === "current" ? null : this._ensureEnergySummaryStatistics(period, entities);
    const value = statsKey ? this._summaryTileValue(key, entities, period, statsKey) : period === "current" ? this._summaryTileValue(key, entities, period, statsKey) : "Statistik nicht verfügbar";
    const entityId = key === "autarky" ? "" : entities[key]?.id || "";
    const comparison = statsKey ? this._summaryTileComparison(key, entities, period, statsKey) : "";
    return `<article class="summary-tile" ${entityId ? `data-entity="${this._esc(entityId)}"` : ""}><header class="summary-tile-heading"><span>${this._icon(icon,22)}</span><small>${label}</small></header><strong data-energy-summary-value="${key}">${value}</strong>${comparison ? `<small class="summary-period-comparison">${comparison}</small>` : ""}</article>`;
  }
  _energyFlowLineState(entity, reverseOnPositive = false) {
    const value = Number(entity?.state?.state);
    if (!Number.isFinite(value) || Math.abs(value) < 0.01) return "flow-idle";
    return `flow-active${(reverseOnPositive ? value > 0 : value < 0) ? " reverse" : ""}`;
  }

  _syncEnergyFlowWires() {
    if (!this.shadowRoot) return;
    if (this._energyFlowResizeObserver) {
      this._energyFlowResizeObserver.disconnect();
      this._energyFlowResizeObserver = null;
    }
    const canvas = this.shadowRoot.querySelector(".energy-canvas-v2");
    if (!canvas) return;
    const update = () => {
      if (!canvas.isConnected) return;
      const svg = canvas.querySelector(".flow-wires-v2");
      const house = canvas.querySelector(".house-tile");
      if (!svg || !house) return;
      const bounds = canvas.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      svg.setAttribute("viewBox", `0 0 ${bounds.width} ${bounds.height}`);
      svg.setAttribute("width", String(bounds.width));
      svg.setAttribute("height", String(bounds.height));
      const box = el => {
        const r = el.getBoundingClientRect();
        return { left:r.left-bounds.left, right:r.right-bounds.left, top:r.top-bounds.top, bottom:r.bottom-bounds.top, cx:(r.left+r.right)/2-bounds.left, cy:(r.top+r.bottom)/2-bounds.top };
      };
      const center = box(house);
      const mobile = window.matchMedia("(max-width: 850px)").matches;
      const sources = { solar:".solar-source", grid:".grid-source", battery:".battery-source", wallbox:".wallbox-source" };
      Object.entries(sources).forEach(([key, selector]) => {
        const sourceEl = canvas.querySelector(selector);
        const path = svg.querySelector(`[data-flow-source="${key}"]`);
        if (!sourceEl || !path) return;
        const source = box(sourceEl);
        let x1,y1,x2,y2;
        if (!mobile) {
          const leftSide = key === "solar" || key === "grid";
          x1 = leftSide ? source.right : source.left;
          y1 = source.cy;
          x2 = leftSide ? center.left : center.right;
          y2 = center.cy;
        } else {
          const sourceAbove = source.cy < center.cy;
          x1 = source.cx;
          y1 = sourceAbove ? source.bottom : source.top;
          x2 = center.cx;
          y2 = sourceAbove ? center.top : center.bottom;
        }
        const distance = Math.max(24, Math.min(110, Math.abs(x2-x1)*0.42 + Math.abs(y2-y1)*0.18));
        const c1x = mobile ? x1 : x1 + (x2 > x1 ? distance : -distance);
        const c1y = mobile ? y1 + (y2 > y1 ? distance : -distance) : y1;
        const c2x = mobile ? x2 : x2 - (x2 > x1 ? distance : -distance);
        const c2y = mobile ? y2 - (y2 > y1 ? distance : -distance) : y2;
        path.setAttribute("d", `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`);
      });
    };
    this._energyFlowResizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    this._energyFlowResizeObserver?.observe(canvas);
    canvas.querySelectorAll(".flow-source,.house-tile").forEach(el => this._energyFlowResizeObserver?.observe(el));
    requestAnimationFrame(update);
  }

  _updateEnergyFlowAnimations() {
    if (!this.shadowRoot) return;
    const powerEntities = {
      solar: this._energyPowerEntity(null, "solar"),
      grid: this._energyPowerEntity(null, "grid"),
      battery: this._energyPowerEntity(null, "battery"),
      wallbox: this._energyPowerEntity(null, "wallbox"),
    };
    this.shadowRoot.querySelectorAll("[data-flow-source]").forEach(line => {
      const source = line.dataset.flowSource;
      const reversePositive = source === "battery" ||
        (line.closest(".flow-wires-mobile") && (source === "solar" || source === "grid"));
      const state = this._energyFlowLineState(powerEntities[source], reversePositive);
      const desiredClasses = state.split(" ");
      const flowClasses = ["flow-active", "flow-idle", "reverse"];
      if (flowClasses.every(className => line.classList.contains(className) === desiredClasses.includes(className))) return;
      line.classList.remove("flow-active", "flow-idle", "reverse");
      desiredClasses.forEach(className => line.classList.add(className));
    });
  }

  _updateEnergySummaryValues() {
    if (!this.shadowRoot) return;
    const entities = {
      solar: this._energyPowerEntity(null, "solar"),
      home: this._energyPowerEntity(null, "home"),
      grid: this._energyPowerEntity(null, "grid"),
      battery: this._energyPowerEntity(null, "battery"),
      wallbox: this._energyPowerEntity(null, "wallbox"),
    };
    const socState = this._energyEntityState(this._energyConfig.battery_soc);
    const socValue = Number(socState?.state);
    const hasSoc = Boolean(socState) && Number.isFinite(socValue);
    const soc = hasSoc ? `${socValue.toLocaleString("de-DE",{maximumFractionDigits:0})} %` : "–";
    const socDisplay = this.shadowRoot.querySelector("[data-energy-battery-soc]");
    if (socDisplay) socDisplay.textContent = soc;
    const socMeter = this.shadowRoot.querySelector("[data-energy-battery-meter]");
    if (socMeter) socMeter.style.setProperty("--battery-fill", `${hasSoc ? Math.max(0, Math.min(100, socValue)) : 0}%`);
    const socWidget = this.shadowRoot.querySelector(".battery-charge");
    if (socWidget) socWidget.setAttribute("aria-label", `Akkuladestand ${soc}`);
    if (this._energySummaryPeriod !== "current") this._ensureEnergySummaryStatistics(this._energySummaryPeriod, entities);
    this.shadowRoot.querySelectorAll("[data-energy-summary-value]").forEach(node => {
      const key = node.dataset.energySummaryValue;
      if (this._energySummaryPeriod !== "current") return;
      node.textContent = this._summaryTileValue(key, entities, "current", null);
    });
  }

  _associatedPowerSwitch(powerEntity) {
    // Only associate controls that belong to the same HA device. Matching by
    // room or a loose name fragment could incorrectly light an unrelated icon.
    const deviceId = powerEntity?.device_id;
    if (!deviceId) return null;
    const candidates = (this._entities || []).filter(entity =>
      entity.device_id === deviceId &&
      !entity.disabled_by &&
      /^(switch|input_boolean|light)\./.test(entity.entity_id)
    );
    if (candidates.length === 1) return candidates[0];

    // If a device exposes multiple controls, use a unique name match where
    // possible; otherwise leave the icon unlit rather than guess.
    const sensorName = `${powerEntity?.entity_id || ""} ${powerEntity?.name || ""} ${powerEntity?.original_name || ""}`
      .toLowerCase().replace(/_(power|leistung|verbrauch|energy|energie)$/g, "");
    const tokens = sensorName.split(/[^a-z0-9äöüß]+/i).filter(token => token.length >= 4 &&
      !["sensor", "power", "leistung", "verbrauch", "energy", "energie", "switch", "schalter"].includes(token));
    const scored = candidates.map(candidate => {
      const candidateName = `${candidate.entity_id} ${candidate.name || ""} ${candidate.original_name || ""}`.toLowerCase();
      return { candidate, score: tokens.reduce((score, token) => score + (candidateName.includes(token) ? 1 : 0), 0) };
    }).sort((a, b) => b.score - a.score);
    return scored.length && scored[0].score > 0 && (scored.length === 1 || scored[0].score > scored[1].score)
      ? scored[0].candidate
      : null;
  }

  _isAssociatedPowerSwitchOn(powerEntity) {
    const control = this._associatedPowerSwitch(powerEntity);
    const state = control ? this._hass?.states?.[control.entity_id]?.state : null;
    return state === "on";
  }

  _updateEnergyPowerBadges() {
    if (!this.shadowRoot || !this._hass) return;
    this.shadowRoot.querySelectorAll("[data-energy-power-badge]").forEach(badge => {
      const switchEntityId = badge.dataset.energyPowerSwitch;
      const state = switchEntityId ? this._hass.states?.[switchEntityId]?.state : null;
      const isOn = state === "on";
      badge.classList.toggle("is-active", isOn);
      badge.setAttribute("aria-label", isOn ? "Zugehöriger Schalter eingeschaltet" : "Zugehöriger Schalter ausgeschaltet oder nicht eindeutig zugeordnet");
      badge.title = isOn ? "Schalter eingeschaltet" : "Schalter ausgeschaltet oder nicht zugeordnet";
    });
  }

  _powerDistributionMarkup(homePower) {
    const allSensors = this._allPowerSensorEntities().filter(entity =>
      !this._distributionSelectionConfigured || this._distributionDeviceIds.has(entity.entity_id)
    );
    const watts = entity => {
      const state = entity?.stateObj;
      if (!state || ["unknown", "unavailable"].includes(String(state.state).toLowerCase())) return null;
      const value = Number(state.state);
      if (!Number.isFinite(value)) return null;
      const unit = String(state.attributes?.unit_of_measurement || "W").toLowerCase();
      if (unit === "kw") return Math.abs(value) * 1000;
      if (unit === "w") return Math.abs(value);
      return null;
    };
    const houseWatts = watts(homePower?.state ? { stateObj: homePower.state } : null);
    const activeSensors = allSensors.map(entity => ({ entity, value: watts(entity) })).filter(item => item.value !== null && item.value > 0);
    const totalWatts = activeSensors.reduce((sum, item) => sum + item.value, 0);
    const denominator = Number.isFinite(houseWatts) && houseWatts > 0 && totalWatts <= houseWatts ? houseWatts : totalWatts;
    const palette = ["#45c8e8", "#8bd17c", "#f4bd55", "#aa91ed", "#ef8e9b", "#5c9de8", "#70c7ae", "#c2a46d", "#a4b5c8", "#d88b45", "#77a8d8", "#b3cf65"];
    const wattsText = value => `${value.toLocaleString("de-DE", { maximumFractionDigits: 1 })} W`;
    const sensorLabel = entity => this._energyConfig.names?.[entity.entity_id]?.trim() || entity.stateObj?.attributes?.friendly_name || entity.name || entity.original_name || entity.entity_id;
    const raw = activeSensors.map(({ entity, value }, index) => ({
      value,
      share: denominator > 0 ? value / denominator * 100 : 0,
      color: palette[index % palette.length],
      label: sensorLabel(entity),
      valueText: wattsText(value)
    }));
    const small = raw.filter(item => item.share <= 2);
    const segments = raw.filter(item => item.share > 2);
    if (small.length) {
      const value = small.reduce((sum, item) => sum + item.value, 0);
      segments.push({ value, share: denominator > 0 ? value / denominator * 100 : 0, color: "#8795a7", label: "Weitere Verbraucher", valueText: wattsText(value) });
    }
    const remainder = Math.max(0, 100 - segments.reduce((sum, item) => sum + item.share, 0));
    if (remainder > 0.1) {
      const missing = Number.isFinite(houseWatts) && houseWatts >= totalWatts ? Math.max(0, houseWatts - totalWatts) : null;
      segments.push({ value: missing, share: remainder, color: "#3e4a59", label: "Nicht einzeln erfasst", valueText: missing === null ? "– W" : wattsText(missing) });
    }
    if (!segments.length) segments.push({ value: null, share: 100, color: "#3e4a59", label: "Keine aktiven Sensoren", valueText: "– W" });
    const mode = this._powerDistributionMode || "percent";
    const circumference = 2 * Math.PI * 66;
    let offset = 0;
    const rings = segments.map(item => {
      const length = circumference * item.share / 100;
      const ring = `<circle cx="150" cy="112" r="66" fill="none" stroke="${item.color}" stroke-width="20" stroke-dasharray="${length.toFixed(2)} ${(circumference - length).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 150 112)"/>`;
      offset += length;
      return ring;
    }).join("");
    const legend = segments.map(item => {
      const shown = mode === "percent" ? `${item.share.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %` : item.valueText;
      return `<div class="power-distribution-legend-row"><i style="--segment-color:${item.color}"></i><span title="${this._esc(item.label)}">${this._esc(item.label)}</span><strong>${this._esc(shown)}</strong></div>`;
    }).join("");
    const houseText = Number.isFinite(houseWatts) ? wattsText(houseWatts) : "nicht verfügbar";
    const status = !activeSensors.length ? "Keine aktiven Leistungssensoren mit einem positiven Messwert gefunden." : "";
    return `<section class="energy-distribution-panel"><header class="energy-distribution-head"><div><h2>Aktuelle Leistungsverteilung</h2><p>Hausverbrauch: ${houseText}</p></div><div class="energy-breakdown-mode" role="group" aria-label="Darstellung der Leistungsverteilung"><button type="button" data-power-distribution-mode data-value="percent" class="${mode === "percent" ? "selected" : ""}" aria-pressed="${mode === "percent"}">%</button><button type="button" data-power-distribution-mode data-value="value" class="${mode === "value" ? "selected" : ""}" aria-pressed="${mode === "value"}">Wert</button></div></header>${status ? `<p class="energy-distribution-note">${status}</p>` : `<div class="power-distribution-content"><div class="power-distribution-donut"><svg viewBox="0 0 300 224" role="img" aria-label="Aktuelle Leistungsverteilung als Kreisdiagramm">${rings}</svg><div class="power-distribution-total"><strong>${wattsText(totalWatts)}</strong><small>Sensorleistung</small></div></div><div class="power-distribution-legend">${legend}</div></div>`}</section>`;
  }

  _updatePowerDistributionWidget() {
    if (!this.isConnected || this._page !== "energy" || !this._hass) return;
    const current = this.shadowRoot?.querySelector(".energy-distribution-panel");
    if (!current) return;
    const template = document.createElement("template");
    template.innerHTML = this._powerDistributionMarkup(this._energyPowerEntity(null, "home"));
    const updated = template.content.firstElementChild;
    if (updated) current.replaceWith(updated);
  }

  _ensureEnergyBreakdownStatistics(period, entities) {
    if (!this._hass?.callWS) return null;
    const window = this._energyStatisticsWindow(period);
    const ids = [...new Set((entities || []).filter(entity => entity && !this._isHidden(entity) && this._isEnergyEntity(entity)).map(entity => entity.entity_id).filter(Boolean))].sort();
    const key = `energy-consumption:${period}:${window.start.getTime()}:${ids.join(",")}`;
    const cached = this._energySummaryStatsCache.get(key);
    if (cached?.expiresAt > Date.now()) return key;
    if (this._energySummaryStatsLoading.has(key)) return key;
    if (this._energySummaryStatsErrors.get(key)?.expiresAt > Date.now()) return key;
    if (!ids.length) {
      this._energySummaryStatsCache.set(key, { values: new Map(), expiresAt: Date.now() + 600000 });
      return key;
    }
    const queryStart = new Date(window.start);
    queryStart.setDate(queryStart.getDate() - 2);
    this._energySummaryStatsLoading.add(key);
    Promise.resolve().then(() => this._hass.callWS({
      type: "recorder/statistics_during_period",
      start_time: queryStart.toISOString(),
      end_time: window.end.toISOString(),
      statistic_ids: ids,
      period: window.bucket,
      types: ["sum"],
    })).then(result => {
      const values = new Map();
      for (const entity of entities || []) {
        const id = entity?.entity_id;
        if (!ids.includes(id)) continue;
        const unit = String(entity.stateObj?.attributes?.unit_of_measurement || this._hass.states[id]?.attributes?.unit_of_measurement || "").toLowerCase();
        const multiplier = unit === "wh" ? 1 : unit === "kwh" ? 1000 : unit === "mwh" ? 1000000 : null;
        if (multiplier === null) continue;
        const stats = result?.[id] || result?.statistics?.[id] || [];
        let baseline = null;
        let latest = null;
        for (const stat of stats) {
          if (stat.sum == null || stat.sum === "") continue;
          const rawTime = typeof stat.start === "number" ? stat.start : Date.parse(stat.start);
          const time = Number.isFinite(rawTime) && rawTime < 1e12 ? rawTime * 1000 : rawTime;
          const sum = Number(stat.sum);
          if (!Number.isFinite(time) || !Number.isFinite(sum)) continue;
          if (time < window.start.getTime()) {
            if (!baseline || time > baseline.time) baseline = { time, sum };
          } else if (time <= window.end.getTime()) {
            if (!latest || time > latest.time) latest = { time, sum };
          }
        }
        if (!baseline || !latest) continue;
        const deltaWh = (latest.sum - baseline.sum) * multiplier;
        if (Number.isFinite(deltaWh) && deltaWh >= 0) values.set(id, { positiveWh: deltaWh, negativeWh: 0, hasData: true });
      }
      this._energySummaryStatsCache.set(key, { values, expiresAt: Date.now() + 600000 });
      this._energySummaryStatsErrors.delete(key);
    }).catch(err => {
      this._energySummaryStatsErrors.set(key, { error: err, expiresAt: Date.now() + 300000 });
      this._logHomeAssistant("warning", "Energieverbrauchsstatistiken konnten nicht geladen werden", err);
    }).finally(() => {
      this._energySummaryStatsLoading.delete(key);
      if (this._page === "energy") this._render();
    });
    return key;
  }

  _energyBreakdownMarkup(entities, statsKey) {
    const period = this._energyBreakdownPeriod;
    const stats = statsKey ? this._energySummaryStatsCache.get(statsKey) : null;
    const loading = statsKey && this._energySummaryStatsLoading.has(statsKey);
    const failed = statsKey && this._energySummaryStatsErrors.has(statsKey);
    const rows = (entities || []).map(entity => {
      const reading = stats?.values.get(entity.entity_id);
      const wh = reading ? reading.positiveWh + reading.negativeWh : 0;
      return { id: entity.entity_id, label: this._energyDisplayName(entity), kwh: wh / 1000 };
    }).filter(item => Number.isFinite(item.kwh) && item.kwh > 0);
    const rawTotal = rows.reduce((sum, item) => sum + item.kwh, 0);
    const smallRows = rows.filter(item => rawTotal > 0 && item.kwh / rawTotal * 100 <= 2);
    const visibleRows = rows.filter(item => !(rawTotal > 0 && item.kwh / rawTotal * 100 <= 2));
    if (smallRows.length) visibleRows.push({ id: "__other_consumers__", label: "Weitere Verbraucher", kwh: smallRows.reduce((sum, item) => sum + item.kwh, 0) });
    rows.splice(0, rows.length, ...visibleRows);
    const total = rows.reduce((sum, item) => sum + item.kwh, 0);
    const periodLabel = period === "day" ? "heute" : period === "month" ? "diesen Monat" : "dieses Jahr";
    const mode = this._energyBreakdownMode;
    const palette = ["#45c8e8", "#8bd17c", "#f4bd55", "#aa91ed", "#ef8e9b", "#5c9de8", "#70c7ae", "#c2a46d", "#a4b5c8", "#d88b45", "#77a8d8", "#b3cf65"];
    const circumference = 2 * Math.PI * 43;
    let offset = 0;
    const centerX = 280, centerY = 190, radius = 43;
    const rings = rows.map((item, index) => {
      const share = total > 0 ? item.kwh / total : 0;
      const length = circumference * share;
      const color = palette[index % palette.length];
      const ring = `<circle cx="${centerX}" cy="${centerY}" r="${radius}" fill="none" stroke="${color}" stroke-width="17" stroke-dasharray="${length.toFixed(3)} ${(circumference - length).toFixed(3)}" stroke-dashoffset="${(-offset).toFixed(3)}" transform="rotate(-90 ${centerX} ${centerY})"/>`;
      offset += length;
      return ring;
    }).join("");
    const callouts = rows.map((item, index) => {
      const share = total > 0 ? item.kwh / total : 0;
      const startAngle = -Math.PI / 2 + (rows.slice(0, index).reduce((sum, row) => sum + row.kwh, 0) / (total || 1)) * Math.PI * 2;
      const endAngle = startAngle + share * Math.PI * 2;
      const angle = (startAngle + endAngle) / 2;
      const sx = centerX + Math.cos(angle) * (radius + 10);
      const sy = centerY + Math.sin(angle) * (radius + 10);
      const slotAngle = -Math.PI / 2 + (index / Math.max(1, rows.length)) * Math.PI * 2;
      const sideX = centerX + Math.cos(slotAngle) * 205;
      const sideY = centerY + Math.sin(slotAngle) * 145;
      const anchor = Math.cos(slotAngle) >= 0 ? "start" : "end";
      const tx = sideX + (anchor === "start" ? 8 : -8);
      const color = palette[index % palette.length];
      const shown = mode === "percent" ? `${(share * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %` : `${item.kwh.toLocaleString("de-DE", { maximumFractionDigits: 2 })} kWh`;
      const labelLimit = 23;
      const shortLabel = item.label.length > labelLimit ? `${item.label.slice(0, labelLimit - 1)}…` : item.label;
      return `<path d="M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${(centerX + Math.cos(angle) * 82).toFixed(1)} ${(centerY + Math.sin(angle) * 82).toFixed(1)} L ${sideX.toFixed(1)} ${sideY.toFixed(1)}" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round"/><circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="2.5" fill="${color}"/><circle cx="${sideX.toFixed(1)}" cy="${sideY.toFixed(1)}" r="2.5" fill="${color}"/><text x="${tx.toFixed(1)}" y="${(sideY - 3).toFixed(1)}" text-anchor="${anchor}" class="energy-breakdown-callout-name" fill="#f1f1f2"><title>${this._esc(item.label)}</title>${this._esc(shortLabel)}</text><text x="${tx.toFixed(1)}" y="${(sideY + 13).toFixed(1)}" text-anchor="${anchor}" class="energy-breakdown-callout-value" fill="${color}">${shown}</text>`;
    }).join("");
    const status = !entities?.length ? "Keine Energieverbrauchssensoren ausgewählt." : failed ? "Statistik nicht verfügbar" : loading || !stats ? "Lade Verbrauchsdaten …" : !rows.length ? `Für ${periodLabel} liegen keine Verbrauchswerte vor.` : "";
    return `<section class="energy-breakdown-panel"><header class="energy-breakdown-head"><div><h2>Energieverbrauch</h2><p>Verteilung ${periodLabel}</p></div><div class="energy-breakdown-controls">${this._choiceControl("energy-breakdown-period", "Zeitraum für Energieverbrauch", period, [{value:"day",label:"Tag"},{value:"month",label:"Monat"},{value:"year",label:"Jahr"}])}<div class="energy-breakdown-mode" role="group" aria-label="Darstellung"><button type="button" data-energy-breakdown-mode data-value="percent" class="${mode === "percent" ? "selected" : ""}" aria-pressed="${mode === "percent"}">%</button><button type="button" data-energy-breakdown-mode data-value="value" class="${mode === "value" ? "selected" : ""}" aria-pressed="${mode === "value"}">Wert</button></div></div></header>${status ? `<p class="energy-breakdown-status">${status}</p>` : `<div class="energy-breakdown-orbit"><svg viewBox="0 0 560 380" role="img" aria-label="Energieverbrauch nach ausgewählten Geräten für ${periodLabel}"><circle cx="${centerX}" cy="${centerY}" r="${radius}" fill="none" stroke="rgba(180,200,220,.13)" stroke-width="17"/>${rings}${callouts}</svg><div class="energy-breakdown-total"><strong>${total.toLocaleString("de-DE", { maximumFractionDigits: 2 })}</strong><small>kWh gesamt</small></div></div>`}</section>`;
  }

  _energyView() {
    const assetDirectoryUrl = ASSET_DIRECTORY_URL;
    const solarPower = this._energyPowerEntity(null,"solar");
    const gridPower = this._energyPowerEntity(null,"grid");
    const gridPowerValue = Number(gridPower?.state?.state);
    const gridDirectionClass = Number.isFinite(gridPowerValue) ? gridPowerValue < -0.01 ? "direction-good" : gridPowerValue > 0.01 ? "direction-bad" : "" : "";
    const gridImportPower = gridPower && Number(gridPower.state?.state) > 0 ? gridPower : null;
    const homePower = this._energyPowerEntity(null,"home");
    const solarPowerValue = Number(solarPower?.state?.state);
    const homePowerValue = Number(homePower?.state?.state);
    const houseEnergyBalance = Number.isFinite(solarPowerValue) && Number.isFinite(homePowerValue) ? solarPowerValue - homePowerValue : null;
    const houseBalanceClass = houseEnergyBalance === null ? "" : houseEnergyBalance > 0.01 ? "energy-surplus" : houseEnergyBalance < -0.01 ? "energy-deficit" : "";
    const batteryPower = this._energyPowerEntity(null,"battery");
    const batteryPowerValue = Number(batteryPower?.state?.state);
    const batteryDirectionClass = Number.isFinite(batteryPowerValue) ? batteryPowerValue < -0.01 ? "direction-good" : batteryPowerValue > 0.01 ? "direction-bad" : "" : "";
    const evPower = this._energyPowerEntity(null,"wallbox");
    const evPowerValue = Number(evPower?.state?.state);
    const wallboxCharging = Number.isFinite(evPowerValue) && evPowerValue > 0.01;
    const summaryEntities = { solar: solarPower, home: homePower, grid: gridPower, battery: batteryPower, wallbox: evPower };
    const summaryPeriodOptions = [
      { value: "day", label: "Tag" },
      { value: "month", label: "Monat" },
      { value: "year", label: "Jahr" },
    ];
    const socState = this._energyEntityState(this._energyConfig.battery_soc);
    const powerSensors = this._energyDeviceEntities().filter(entity => this._isPowerEntity(entity));
    const deviceItems = this._selectedEnergyDevices(powerSensors);
    const additionalPowerSources = Object.fromEntries(deviceItems.map(entity => [entity.entity_id, { id: entity.entity_id, state: entity.stateObj }]));
    const availableEnergyConsumptionSensors = this._energyDeviceEntities().filter(entity => this._isEnergyEntity(entity) && !this._isHidden(entity));
    const energyConsumptionSensors = availableEnergyConsumptionSensors.filter(entity => !this._energyBreakdownSelectionConfigured || this._energyBreakdownDeviceIds.has(entity.entity_id));
    const breakdownStatsKey = this._ensureEnergyBreakdownStatistics(this._energyBreakdownPeriod, energyConsumptionSensors);
    const additionalPowerStatsKey = this._ensureEnergySummaryStatistics(this._energyPowerPeriod, additionalPowerSources);
    const additionalPowerStats = additionalPowerStatsKey ? this._energySummaryStatsCache.get(additionalPowerStatsKey) : null;
    const powerSensorDailyText = entity => {
      const value = additionalPowerStats?.values.get(entity.entity_id);
      if (value) return `${((value.positiveWh + value.negativeWh) / 1000).toLocaleString("de-DE", { maximumFractionDigits: 2 })} kWh`;
      if (additionalPowerStatsKey && this._energySummaryStatsLoading.has(additionalPowerStatsKey)) return "Lade …";
      if (additionalPowerStatsKey && this._energySummaryStatsErrors.has(additionalPowerStatsKey)) return "Keine Statistik";
      return "– kWh";
    };
    const powerSensorName = entity => this._energyDisplayName(entity);
    const solarProducing = Number.isFinite(Number(solarPower?.state?.state)) && Number(solarPower.state.state) > 0.01;
    const socValue = Number(socState?.state);
    const hasSoc = Boolean(socState) && Number.isFinite(socValue);
    const soc = hasSoc ? `${socValue.toLocaleString("de-DE",{maximumFractionDigits:0})} %` : "–";
    const socFill = hasSoc ? Math.max(0, Math.min(100, socValue)) : 0;
    return `
      ${!solarPower && !gridPower && !homePower && !batteryPower && !evPower ? `<div class="warning">Wähle die Leistungssensoren in den Einstellungen unter „Energie“ aus.</div>` : ""}
      <div class="energy-scene">
        <div class="energy-scene-head"><strong>Energiefluss</strong></div>
        <div class="energy-canvas energy-canvas-v2">
          <svg class="flow-wires-v2" aria-hidden="true">
            <path class="flow-line solar-line ${this._energyFlowLineState(solarPower)}" data-flow-source="solar"/>
            <path class="flow-line grid-line ${this._energyFlowLineState(gridPower)}" data-flow-source="grid"/>
            <path class="flow-line battery-line ${this._energyFlowLineState(batteryPower,true)}" data-flow-source="battery"/>
            <path class="flow-line wallbox-line ${this._energyFlowLineState(evPower)}" data-flow-source="wallbox"/>
          </svg>
          <div class="flow-source solar-source energy-photo-solar ${solarProducing ? "solar-producing" : ""}" style="${this._backgroundStyle("--solar-widget-background","widget-solar.svg")}" ${solarPower?.id ? `data-entity="${this._esc(solarPower.id)}"` : ""}><div class="flow-illustration solar-art"><img class="energy-art-image" src="${assetDirectoryUrl}energy-flow-solar.svg" alt="" aria-hidden="true"></div><div class="flow-source-info"><small>SOLAR</small><strong>${this._energyFormat(solarPower,"W")}</strong><span class="flow-status">${solarProducing ? "AKTIV" : "INAKTIV"}</span></div><b class="flow-percent">${this._energyShare(solarPower,homePower)} %</b></div>
          <div class="flow-source grid-source energy-photo-grid ${gridDirectionClass}" ${gridPower?.id ? `data-entity="${this._esc(gridPower.id)}"` : ""}><div class="flow-illustration grid-art"><img class="energy-art-image" src="${assetDirectoryUrl}energy-flow-grid.svg" alt="" aria-hidden="true"></div><div class="flow-source-info"><small>NETZ</small><strong>${this._energyFormat(gridPower,"W")}</strong><div class="energy-directions"><span>Bezug <b>${this._energyFormat(gridPower && Number(gridPower.state.state)>0 ? gridPower : null,"W")}</b></span><span>Einspeisung <b>${this._energyFormat(gridPower && Number(gridPower.state.state)<0 ? {state:{...gridPower.state,state:String(Math.abs(Number(gridPower.state.state)))}} : null,"W")}</b></span></div></div></div>
          <div class="house-tile energy-photo-house ${houseBalanceClass}" ${homePower?.id ? `data-entity="${this._esc(homePower.id)}"` : ""}><div class="house-tile-icon"><img class="energy-art-image" src="${assetDirectoryUrl}energy-flow-home.svg" alt="" aria-hidden="true"></div><div class="house-tile-info"><small>HAUSVERBRAUCH</small><strong>${this._energyFormat(homePower,"W")}</strong><span>Aktueller Verbrauch</span><div class="house-tile-shares"><span>Solar ${this._energyShare(solarPower,homePower)} %</span><span>Netz ${this._energyShare(gridImportPower,homePower)} %</span></div></div></div>
          <div class="flow-source battery-source energy-photo-battery ${batteryDirectionClass}" ${batteryPower?.id ? `data-entity="${this._esc(batteryPower.id)}"` : ""}><div class="flow-illustration battery-art"><img class="energy-art-image" src="${assetDirectoryUrl}energy-flow-battery.svg" alt="" aria-hidden="true"></div><div class="flow-source-info"><small>BATTERIE</small><strong>${this._energyFormat(batteryPower,"W")}</strong><div class="energy-directions"><span>Laden <b>${this._energyFormat(batteryPower && Number(batteryPower.state.state)<0 ? {state:{...batteryPower.state,state:String(Math.abs(Number(batteryPower.state.state)))}} : null,"W")}</b></span><span>Entladen <b>${this._energyFormat(batteryPower && Number(batteryPower.state.state)>0 ? batteryPower : null,"W")}</b></span></div></div><div class="battery-charge" aria-label="Akkuladestand ${soc}"><small>AKKUSTAND</small><strong data-energy-battery-soc>${soc}</strong><span class="battery-charge-meter" data-energy-battery-meter style="--battery-fill:${socFill}%"><i></i></span></div></div>
          <div class="flow-source wallbox-source energy-photo-wallbox ${wallboxCharging ? "wallbox-charging" : ""}" style="${this._backgroundStyle("--wallbox-widget-background","widget-wallbox.svg")}" ${evPower?.id ? `data-entity="${this._esc(evPower.id)}"` : ""}><div class="flow-illustration wallbox-art"><img class="energy-art-image" src="${assetDirectoryUrl}energy-flow-wallbox.svg" alt="" aria-hidden="true"></div><div class="flow-source-info"><small>WALLBOX</small><strong>${this._energyFormat(evPower,"W")}</strong><span class="flow-status">${evPower ? "LADELEISTUNG" : "KEIN LEISTUNGSSENSOR"}</span></div></div>
        </div>
      </div>
      <div class="energy-comparison-grid">${this._powerDistributionMarkup(homePower)}
      ${this._energyBreakdownMarkup(energyConsumptionSensors, breakdownStatsKey)}</div>
      <section class="energy-device-panel"><header class="energy-device-panel-head"><div><h2>Leistungssensoren</h2></div>${this._choiceControl("energy-power-period","Zeitraum",this._energyPowerPeriod,summaryPeriodOptions)}</header>
        <div class="energy-added-devices">${deviceItems.map(entity=>{const reading={id:entity.entity_id,state:entity.stateObj};const label=powerSensorName(entity);const associatedSwitch=this._associatedPowerSwitch(entity);const active=this._isAssociatedPowerSwitchOn(entity);return `<article class="energy-added-device" data-entity="${this._esc(entity.entity_id)}"><span class="energy-added-icon ${active?"is-active":""}" data-energy-power-badge="${this._esc(entity.entity_id)}" data-energy-power-switch="${this._esc(associatedSwitch?.entity_id || "")}" aria-label="${active?"Zugehöriger Schalter eingeschaltet":"Zugehöriger Schalter ausgeschaltet oder nicht eindeutig zugeordnet"}" title="${active?"Schalter eingeschaltet":"Schalter ausgeschaltet oder nicht zugeordnet"}">${this._icon(/wallbox|elli|ev|auto|laden|charging/i.test(label)?"mdi:ev-station":"mdi:flash",21)}</span><div class="energy-added-name"><strong>${this._esc(label)}</strong></div><div class="energy-added-values"><b>${this._energyFormat(reading,"W")}</b><span class="energy-daily-badge" title="Verbrauch im Zeitraum: ${this._energyPowerPeriod === "day" ? "Tag" : this._energyPowerPeriod === "month" ? "Monat" : "Jahr"}">${this._esc(powerSensorDailyText(entity))}</span></div></article>`;}).join("")||`<p class="energy-added-empty">Noch keine zusätzlichen Leistungssensoren ausgewählt.</p>`}</div>
      </section>
      <section class="energy-summary"><header class="energy-summary-head"><h2>Zusammenfassung</h2>${this._choiceControl("energy-summary-period","Zeitraum",this._energySummaryPeriod,summaryPeriodOptions)}</header><div class="energy-summary-grid">
        ${this._summaryTile("solar","Solarerzeugung",summaryEntities,"mdi:solar-power")}
        ${this._summaryTile("home","Hausverbrauch",summaryEntities,"mdi:home-lightning-bolt")}
        ${this._summaryTile("grid","Netzbezug",summaryEntities,"mdi:transmission-tower-import")}
        ${this._summaryTile("autarky","Autarkie",summaryEntities,"mdi:home-percent")}
        ${this._summaryTile("wallbox","Wallbox",summaryEntities,"mdi:ev-station")}
      </div></section>

    `;
  }

  _selectedEnergyDevices(items) {
    if (!Array.isArray(items)) return [];
    return items.filter(entity => this._energyDisplayIds.has(entity.entity_id));
  }
  _persistEnergyDisplayIds() {
    this._writePersistentValue(this._energyDeviceStorageKey, JSON.stringify([...this._energyDisplayIds]));
  }
  _persistDistributionDeviceIds() {
    this._distributionSelectionConfigured = true;
    this._writePersistentValue(this._distributionDeviceStorageKey, JSON.stringify([...this._distributionDeviceIds]));
  }

  _energySettingsView() {
    const sensors = this._allAssignedEntities().filter(e => e.entity_id.startsWith("sensor."));
    const powerSensors = sensors.filter(e => this._isPowerEntity(e));
    const distributionSensors = this._allPowerSensorEntities();
    const distributionSelectedCount = this._distributionSelectionConfigured
      ? distributionSensors.filter(entity => this._distributionDeviceIds.has(entity.entity_id)).length
      : distributionSensors.length;
    const additionalSelectedCount = powerSensors.filter(entity => this._energyDisplayIds.has(entity.entity_id)).length;
    const batterySocSensors = sensors.filter(e => e.stateObj?.attributes?.device_class === "battery" || e.stateObj?.attributes?.unit_of_measurement === "%");
    const selectors = [
      { id: "solar", label: "Solar", options: powerSensors },
      { id: "grid", label: "Netz", options: powerSensors },
      { id: "home", label: "Hausverbrauch", options: powerSensors },
      { id: "battery", label: "Batterie-Leistung", options: powerSensors },
      { id: "wallbox", label: "Wallbox", options: powerSensors },
      { id: "battery_soc", label: "Batterie-Ladestand", options: batterySocSensors },
    ];
    const selectorRows = selectors.map(({ id, label, options }) => {
      const choices = [{ value: "", label: "Keine Entität ausgewählt" }, ...options.map(entity => ({ value: entity.entity_id, label: id === "battery_soc" ? this._friendly(entity) : this._entityDeviceName(entity), detail: entity.entity_id }))];
      return `<div class="energy-pref-row"><strong>${label}</strong><div class="energy-select-row">${this._choiceControl(`energy:${id}`, label, this._energyConfig[id], choices, "Keine Entität ausgewählt")}${id!=="battery_soc"&&this._energyConfig[id]?`<label class="energy-invert"><input type="checkbox" data-energy-invert="${this._esc(this._energyConfig[id])}" ${this._energyConfig.invert?.[this._energyConfig[id]]?"checked":""}><span>Vorzeichen umkehren</span></label>`:""}</div></div>`;
    }).join("");
    const additionalSensorRows = powerSensors.map(entity => {
      const entityId = this._esc(entity.entity_id);
      const defaultName = this._entityDeviceName(entity);
      return `<div class="setting-row energy-additional-setting"><span><strong>${this._esc(defaultName)}</strong><small>${entityId}</small></span><input class="room-title-input" type="text" data-energy-name="${entityId}" value="${this._esc(this._energyConfig.names?.[entity.entity_id] || "")}" placeholder="${this._esc(defaultName)}" aria-label="Titel für Leistungssensor ${this._esc(defaultName)}"><label class="energy-display-check"><input type="checkbox" data-energy-display="${entityId}" ${this._energyDisplayIds.has(entity.entity_id) ? "checked" : ""} aria-label="Leistungssensor anzeigen: ${this._esc(defaultName)}"><span>Anzeigen</span></label></div>`;
    }).join("");
    const energyConsumptionSensors = sensors.filter(entity => this._isEnergyEntity(entity) && !this._isHidden(entity));
    const energyBreakdownSelectedCount = this._energyBreakdownSelectionConfigured
      ? energyConsumptionSensors.filter(entity => this._energyBreakdownDeviceIds.has(entity.entity_id)).length
      : energyConsumptionSensors.length;
    const energyBreakdownRows = energyConsumptionSensors.map(entity => {
      const name = this._energyDisplayName(entity);
      const checked = !this._energyBreakdownSelectionConfigured || this._energyBreakdownDeviceIds.has(entity.entity_id);
      return `<label class="setting-row energy-distribution-setting"><span><strong>${this._esc(name)}</strong><small>${this._esc(entity.entity_id)}</small></span><input type="checkbox" data-energy-breakdown-device="${this._esc(entity.entity_id)}" ${checked ? "checked" : ""} aria-label="Im Energieverbrauchs-Kreis anzeigen: ${this._esc(name)}"></label>`;
    }).join("");
    const distributionRows = distributionSensors.map(entity => {
      const name = this._energyDisplayName(entity);
      const checked = !this._distributionSelectionConfigured || this._distributionDeviceIds.has(entity.entity_id);
      return `<label class="setting-row energy-distribution-setting"><span><strong>${this._esc(name)}</strong><small>${this._esc(entity.entity_id)}</small></span><input type="checkbox" data-energy-distribution-device="${this._esc(entity.entity_id)}" ${checked ? "checked" : ""} aria-label="In Leistungsverteilung anzeigen: ${this._esc(name)}"></label>`;
    }).join("");
    return `<div class="settings-card"><h2>Leistungssensoren</h2><p>Wähle die Entitäten für Solar, Netz, Hausverbrauch, Batterie und Wallbox direkt aus. Die Auswahl wird lokal in diesem Browser gespeichert.</p>${selectorRows}</div><div class="settings-card"><h2>Zusätzliche Leistungssensoren</h2><p>Wähle aus, welche Leistungssensoren auf der Energieseite als Kacheln angezeigt werden. Eigene Titel kannst du direkt in der Liste festlegen.</p><div class="energy-distribution-selection-actions"><strong>${additionalSelectedCount} von ${powerSensors.length} sichtbar</strong><span><button type="button" class="tile-background-reset" data-energy-display-select-all>Alle auswählen</button><button type="button" class="tile-background-reset" data-energy-display-select-none>Auswahl leeren</button></span></div><div class="energy-distribution-selection-list">${additionalSensorRows || `<p>Keine Leistungssensoren verfügbar.</p>`}</div></div><div class="settings-card"><h2>Energieverbrauch-Kreis</h2><p>Wähle die Energieverbrauchssensoren aus, die im Kreisdiagramm der Energieseite berücksichtigt werden. Es werden nur die ausgewählten Sensoren dargestellt; der Hausgesamtverbrauch wird nicht zusätzlich eingerechnet.</p><div class="energy-distribution-selection-actions"><strong>${energyBreakdownSelectedCount} von ${energyConsumptionSensors.length} ausgewählt</strong><span><button type="button" class="tile-background-reset" data-energy-breakdown-select-all>Alle auswählen</button><button type="button" class="tile-background-reset" data-energy-breakdown-select-none>Auswahl leeren</button></span></div><div class="energy-distribution-selection-list">${energyBreakdownRows || `<p>Keine Energieverbrauchssensoren verfügbar.</p>`}</div></div><div class="settings-card"><h2>Aktuelle Leistungsverteilung</h2><p>Wähle die Leistungssensoren aus, die in der Leistungsverteilung berücksichtigt werden. Sensoren mit einem Messwert von höchstens 5 W werden gemeinsam als Niedrigverbraucher dargestellt.</p><div class="energy-distribution-selection-actions"><strong>${distributionSelectedCount} von ${distributionSensors.length} ausgewählt</strong><span><button type="button" class="tile-background-reset" data-energy-distribution-select-all>Alle auswählen</button><button type="button" class="tile-background-reset" data-energy-distribution-select-none>Auswahl leeren</button></span></div><div class="energy-distribution-selection-list">${distributionRows || `<p>Keine Leistungssensoren verfügbar.</p>`}</div></div>`;
  }

  _visibilitySettingsView() {
    const available = this._entities.filter(e => !e.disabled_by && this._hass?.states?.[e.entity_id]);
    if (!available.length) return `<div class="settings-card"><h2>Geräte und Entitäten ausblenden</h2><p>Es wurden noch keine Entitäten geladen.</p></div>`;
    const isEntityHidden = entity => this._hiddenEntities.has(entity.entity_id) || (entity.device_id && this._hiddenDevices.has(entity.device_id));
    const knownAreas = new Set(this._areas.map(area => area.area_id));
    const rooms = this._areas.map(area => ({
      id: area.area_id,
      name: area.name,
      entities: available.filter(entity => this._entityAreaId(entity) === area.area_id),
    }));
    const unassigned = available.filter(entity => !knownAreas.has(this._entityAreaId(entity)));
    if (unassigned.length) rooms.push({ id: "__unassigned__", name: "Nicht zugewiesen", entities: unassigned });
    const roomRows = rooms.map(room => {
      const deviceGroups = new Map();
      const standalone = [];
      for (const entity of room.entities) {
        if (entity.device_id) {
          if (!deviceGroups.has(entity.device_id)) deviceGroups.set(entity.device_id, []);
          deviceGroups.get(entity.device_id).push(entity);
        } else standalone.push(entity);
      }
      const deviceRows = [...deviceGroups.entries()].map(([deviceId, entities]) => {
        const device = this._devices.find(item => item.id === deviceId);
        const deviceEntities = available.filter(entity => entity.device_id === deviceId);
        const deviceName = device?.name_by_user || device?.name || entities[0]?.original_name || deviceId;
        const collapsed = this._collapsedHideDevices.has(deviceId);
        const hiddenCount = deviceEntities.filter(isEntityHidden).length;
        const checked = deviceEntities.length > 0 && hiddenCount === deviceEntities.length;
        return `<div class="hide-group ${collapsed ? "collapsed" : ""}"><div class="hide-device-head"><button class="hide-device-toggle" data-toggle-hide-device="${this._esc(deviceId)}" aria-expanded="${!collapsed}" aria-label="${collapsed ? "Aufklappen" : "Zuklappen"}: ${this._esc(deviceName)}"><ha-icon icon="${collapsed ? "mdi:chevron-right" : "mdi:chevron-down"}"></ha-icon><span><strong>${this._esc(deviceName)}</strong><small>Gerät · ${deviceEntities.length} Entitäten · ${hiddenCount} ausgeblendet</small></span></button><label class="hide-device-check" title="Ganzes Gerät ausblenden"><input type="checkbox" data-hide-device="${this._esc(deviceId)}" ${checked ? "checked" : ""}><span>Gerät ausblenden</span></label></div>
          <div class="hide-entities">${entities.map(entity => `<label class="setting-row"><span><strong>${this._esc(this._friendly({...entity, stateObj:this._hass.states[entity.entity_id]}))}</strong><small>${this._esc(entity.entity_id)}</small></span><input type="checkbox" data-hide-entity="${this._esc(entity.entity_id)}" ${isEntityHidden(entity) ? "checked" : ""}></label>`).join("")}</div></div>`;
      }).join("");
      const standaloneRows = standalone.map(entity => `<label class="setting-row"><span><strong>${this._esc(this._friendly({...entity, stateObj:this._hass.states[entity.entity_id]}))}</strong><small>${this._esc(entity.entity_id)}</small></span><input type="checkbox" data-hide-entity="${this._esc(entity.entity_id)}" ${isEntityHidden(entity) ? "checked" : ""}></label>`).join("");
      const hiddenCount = room.entities.filter(isEntityHidden).length;
      const collapsed = !this._expandedHideRooms.has(room.id);
      return `<section class="hide-room-group ${collapsed ? "collapsed" : ""}"><header class="hide-room-head"><button class="hide-room-toggle" data-toggle-hide-room="${this._esc(room.id)}" aria-expanded="${!collapsed}"><ha-icon icon="${collapsed ? "mdi:chevron-right" : "mdi:chevron-down"}"></ha-icon><span><strong>${this._esc(room.name)}</strong><small>${room.entities.length} Entitäten · ${hiddenCount} ausgeblendet</small></span></button></header><div class="hide-room-content">${deviceRows}${standaloneRows ? `<div class="hide-standalone-group"><h4>Einzelne Entitäten</h4>${standaloneRows}</div>` : ""}${room.entities.length ? "" : `<p class="hide-room-empty">Keine verfügbaren Entitäten in diesem Raum.</p>`}</div></section>`;
    }).join("");
    const hiddenCount = available.filter(isEntityHidden).length;
    return `<div class="settings-card"><h2>Geräte und Entitäten ausblenden</h2><p>Klappe Räume und Geräte auf, um einzelne Entitäten auszublenden. Das Ausblenden eines Geräts wählt alle zugehörigen Entitäten aus. Die Geräte und Entitäten bleiben in Home Assistant unverändert erhalten.</p><p><strong>${hiddenCount}</strong> von ${available.length} Entitäten ausgeblendet.</p><div class="hide-room-groups">${roomRows}</div><button class="refresh" data-reset-hidden>Alle wieder einblenden</button></div>`;
  }

  _togglePermissionSettingsView() {
    const entities = this._allAssignedEntities({ includeHidden: true })
      .filter(entity => ["light", "switch", "input_boolean"].includes(entity.entity_id.split(".")[0]))
      .sort((a, b) => this._friendly(a).localeCompare(this._friendly(b), "de"));
    const allowedCount = entities.filter(entity => !this._isToggleDisabled(entity.entity_id)).length;
    const rows = entities.map(entity => {
      const allowed = !this._isToggleDisabled(entity.entity_id);
      const type = entity.entity_id.startsWith("light.") ? "Licht" : "Schalter";
      return `<label class="setting-row"><span><strong>${this._esc(this._friendly(entity))}</strong><small>${type} · Schalten ${allowed ? "erlaubt" : "gesperrt"}</small><small>${this._esc(entity.entity_id)}</small></span><input type="checkbox" data-toggle-permission="${this._esc(entity.entity_id)}" ${allowed ? "checked" : ""} aria-label="Bedienung erlauben für ${this._esc(this._friendly(entity))}"></label>`;
    }).join("");
    return `<div class="settings-card"><h2>Bedienung von Lichtern und Schaltern</h2><p>Lege fest, welche Geräte sich über Smart Home Pro schalten lassen. Deaktivierte Geräte bleiben sichtbar, ihr Schieberegler und ihre Schnellbedienung sind jedoch ausgegraut.</p><div class="energy-distribution-selection-actions"><strong>${allowedCount} von ${entities.length} freigegeben</strong><span><button type="button" class="tile-background-reset" data-toggle-permission-select-all ${entities.length ? "" : "disabled"}>Alle auswählen</button><button type="button" class="tile-background-reset" data-toggle-permission-select-none ${entities.length ? "" : "disabled"}>Auswahl leeren</button></span></div><div class="energy-distribution-selection-list">${rows || `<p>Keine verfügbaren Licht- oder Schalter-Entitäten gefunden.</p>`}</div></div>`;
  }

  _powerGroupEntityRows() {
    const entities = Object.values(this._hass.states)
      .filter(entity => ["light", "switch", "input_boolean"].includes(entity.entity_id.split(".")[0]))
      .map(entity => {
        const registryEntity = this._entityById.get(entity.entity_id) || { entity_id: entity.entity_id, stateObj: entity };
        return { entity, registryEntity, name: this._entityDeviceName(registryEntity) };
      })
      .sort((a, b) => a.name.localeCompare(b.name, "de"));

    return `<div class="power-group-entity-list">${entities.map(({ entity, name }) => `<label class="setting-row"><span><strong>${this._esc(name)}</strong><small>${this._esc(entity.entity_id)} · ${entity.state === "on" ? "Eingeschaltet" : "Ausgeschaltet"}</small></span><input type="checkbox" data-power-group-entity="${this._esc(entity.entity_id)}" ${(this._settings.powerButtonEntities || []).includes(entity.entity_id) ? "checked" : ""}></label>`).join("") || `<p>Keine geeigneten Licht-, Schalter- oder input_boolean-Entitäten gefunden.</p>`}</div>`;
  }

  _settingsView() {
    const tabs = [{id:"general",label:"Allgemein",icon:"mdi:tune"},{id:"visibility",label:"Geräte ausblenden",icon:"mdi:eye-off-outline"},{id:"controls",label:"Bedienung",icon:"mdi:toggle-switch-outline"},{id:"energy",label:"Energie",icon:"mdi:lightning-bolt-outline"}];
    const tabButtons = tabs.map(t => `<button class="settings-tab ${this._settingsTab===t.id?"active":""}" data-settings-tab="${t.id}"><ha-icon icon="${t.icon}"></ha-icon>${t.label}</button>`).join("");
    const roomTileSettingsRows = this._roomOrderedAreas(this._areas).map(area => {
      const hidden = this._hiddenRooms.has(area.area_id);
      return `<div class="room-tile-settings-row">
        <div class="room-tile-settings-heading"><strong>${this._esc(area.name)}</strong><small>Titel und Sichtbarkeit festlegen</small></div>
        <div class="room-tile-settings-controls">
          <label class="room-tile-control room-tile-title-control"><span>Titel</span><input class="room-title-input" type="text" data-room-title="${this._esc(area.area_id)}" value="${this._esc(this._settings.roomTitles?.[area.area_id] || "")}" placeholder="${this._esc(area.name)}" aria-label="Titel für ${this._esc(area.name)}"></label>
          <label class="room-tile-control room-tile-hide-control"><input type="checkbox" data-hide-room="${this._esc(area.area_id)}" ${hidden ? "checked" : ""} aria-label="Raumkachel ausblenden: ${this._esc(area.name)}"><span>Ausblenden</span></label>
        </div>
      </div>`;
    }).join("");
    const hiddenRoomCount = this._areas.filter(area => this._hiddenRooms.has(area.area_id)).length;
    let body = "";
    if (this._settingsTab === "visibility") body = this._visibilitySettingsView();
    else if (this._settingsTab === "controls") body = this._togglePermissionSettingsView();
    else if (this._settingsTab === "energy") body = this._energySettingsView();
    else body = `
      <div class="settings-card"><h2>Darstellung</h2>
        <label class="setting-row"><span><strong>Kompakte Karten</strong><small>Weniger Abstand zwischen den Geräten</small></span><input type="checkbox" data-setting="compact" ${this._settings.compact ? "checked" : ""}></label>
      </div>
      <div class="settings-card"><h2>Ein-/Ausschalt-Button in der Kopfzeile</h2><p>Wähle die Geräte aus, die gemeinsam über den neuen Power-Button geschaltet werden. Sind mindestens eines dieser Geräte eingeschaltet, leuchtet der Button gelb. Ein Klick schaltet alle ausgewählten Geräte gemeinsam ein oder aus. Geräte, deren Bedienung im Tab „Bedienung“ gesperrt ist, werden nicht geschaltet.</p>
        ${this._powerGroupEntityRows()}
        <small>${this._powerButtonEntities().length} Geräte ausgewählt</small>
      </div>
      <div class="settings-card room-tile-settings-card"><h2>Raumkacheln</h2><p>Titel und Sichtbarkeit jeder Raumkachel an einer Stelle einstellen. Ein leerer Titel verwendet den ursprünglichen Raumnamen.</p><p><strong>${hiddenRoomCount}</strong> von ${this._areas.length} Raumkacheln ausgeblendet.</p><div class="room-tile-settings-list">${roomTileSettingsRows || `<p>Keine Räume gefunden.</p>`}</div></div>
      <div class="settings-card"><h2>Automatische Erkennung</h2><p>Bereiche, Geräte und Entitätszuordnungen werden direkt aus den Home-Assistant-Registern gelesen. Neue Zuordnungen können hier in den Einstellungen eingelesen werden.</p><p><strong>Zuletzt geladen:</strong> ${this._lastRegistryLoad ? new Date(this._lastRegistryLoad).toLocaleString("de-DE") : "Noch nicht geladen"}</p><button class="primary" data-refresh>${this._icon("mdi:refresh",17)} Register neu laden</button></div>
      <div class="settings-card"><h2>Wetter und Warnungen</h2><p>Wähle die Wetter-Integration für Kopfzeile und Vorhersage sowie den von der NINA-Integration bereitgestellten Warnsensor.</p>
        <div class="setting-row choice-setting-row"><span><strong>Internetgeschwindigkeit</strong><small>Sensor für die aktuelle Download-Geschwindigkeit (z. B. Speedtest-Integration). Die Anzeige in der Kopfzeile wird automatisch mit jedem Sensor-Update aktualisiert.</small></span>${this._choiceControl("internet-speed", "Download-Geschwindigkeit", this._internetSpeedEntity, [{value:"",label:"Nicht ausgewählt"}, ...Object.values(this._hass.states).filter(x=>x.entity_id.startsWith("sensor.")).sort((a,b)=>(a.attributes.friendly_name||a.entity_id).localeCompare(b.attributes.friendly_name||b.entity_id,"de")).map(x=>({value:x.entity_id,label:x.attributes.friendly_name||x.entity_id,detail:`${x.entity_id}${x.attributes.unit_of_measurement ? " · "+x.attributes.unit_of_measurement : ""}`}))], "Nicht ausgewählt")}</div>
        <div class="setting-row choice-setting-row"><span><strong>Wetter-Entität</strong><small>Quelle für aktuelle Wetteranzeige und Vorhersage</small></span>${this._choiceControl("weather", "Wetter-Entität", this._headerWeatherEntity, [{value:"",label:"Automatisch"}, ...Object.values(this._hass.states).filter(x=>x.entity_id.startsWith("weather.")).map(x=>({value:x.entity_id,label:x.attributes.friendly_name||x.entity_id,detail:x.entity_id}))], "Automatisch")}</div>
        <div class="setting-row choice-setting-row"><span><strong>NINA-Warnsensor</strong><small>Warn-Entität aus der NINA-Integration mit aktiven Warnungen</small></span>${this._choiceControl("nina", "NINA-Warnsensor", this._ninaEntity, [{value:"",label:"Nicht ausgewählt"}, ...Object.values(this._hass.states).filter(x=>x.entity_id.startsWith("binary_sensor.")&&x.attributes.device_class==="safety"&&/nina|warn|alert/i.test(x.entity_id+" "+(x.attributes.friendly_name||""))).map(x=>({value:x.entity_id,label:x.attributes.friendly_name||x.entity_id,detail:x.entity_id}))], "Nicht ausgewählt")}</div>
        <p><strong>Aktuell:</strong> ${this._esc(this._weatherText())}</p></div>
      <div class="settings-card"><h2>Hinweis</h2><p>Persönliche Dashboard-Einstellungen werden im Home-Assistant-Benutzerkonto synchronisiert und zusätzlich lokal zwischengespeichert. Dadurch stehen sie auf anderen Geräten mit demselben HA-Benutzer zur Verfügung.</p></div>`;
    return `<div class="settings-tabs" role="tablist">${tabButtons}</div><div class="settings-tab-content">${body}</div>`;
  }

  async _loadHeaderData() {
    if (this._headerDataLoadPromise) return this._headerDataLoadPromise;
    this._headerDataLoadPromise = this._loadHeaderDataInternal();
    try { return await this._headerDataLoadPromise; }
    finally { this._headerDataLoadPromise = null; }
  }

  async _loadHeaderDataInternal() {
    if (!this._hass) return;
    const now = new Date();
    const start = new Date(now.getTime() - 86400000).toISOString();
    const end = new Date(now.getTime() + 14 * 86400000).toISOString();
    try {
      const weather = this._weatherEntity();
      if (weather) {
        const result = await this._hass.callWS({type:"call_service",domain:"weather",service:"get_forecasts",target:{entity_id:weather.entity_id},service_data:{type:"daily"},return_response:true});
        const data = result?.response?.[weather.entity_id] || result?.[weather.entity_id] || {};
        this._headerForecast = Array.isArray(data.forecast) ? data.forecast.slice(0,5) : [];
      }
    } catch(e) { this._logHomeAssistant("warning", "Wettervorhersage nicht abrufbar", e); }
    await this._loadNinaWarningDetails();
    try {
      const calendars = Object.values(this._hass.states).filter(x=>x.entity_id.startsWith("calendar."));
      const all=[];
      // Parallelize calendar reads, but cap concurrency to avoid flooding the WS connection.
      for (let offset = 0; offset < calendars.length; offset += 4) {
        const batch = calendars.slice(offset, offset + 4);
        const results = await Promise.all(batch.map(async cal => {
          try {
            const result = await this._hass.callWS({type:"call_service",domain:"calendar",service:"get_events",target:{entity_id:cal.entity_id},service_data:{start_date_time:start,end_date_time:end},return_response:true});
            return { cal, events: result?.response?.[cal.entity_id]?.events || result?.[cal.entity_id]?.events || [] };
          } catch (err) { this._logHomeAssistant("warning", `Kalender ${cal.entity_id} nicht abrufbar`, err); return { cal, events: [] }; }
        }));
        for (const {cal, events} of results) events.forEach(ev=>all.push({...ev,calendar_name:cal.attributes.friendly_name||cal.entity_id,calendar_entity_id:cal.entity_id}));
      }
      this._calendarEvents=all.sort((a,b)=>new Date(a.start?.dateTime||a.start?.date||a.start)-new Date(b.start?.dateTime||b.start?.date||b.start)).slice(0,20);
    } catch(e) { this._logHomeAssistant("warning", "Kalendertermine nicht abrufbar", e); }
    this._headerDataLoaded=true;
    if (this._headerPopup) this._render();
  }
  _hasNearCalendarEvent() {
    const now=new Date(); const end=new Date(now.getTime()+2*86400000);
    return this._calendarEvents.some(ev=>{const v=ev.start?.dateTime||ev.start?.date||ev.start;const d=v?new Date(v):null;return d&&!isNaN(d)&&d>=new Date(now.getFullYear(),now.getMonth(),now.getDate())&&d<end;});
  }
  _hasNinaWarning() {
    if(!this._ninaEntity) return false;
    const deviceId = this._entityById.get(this._ninaEntity)?.device_id;
    if (deviceId && this._entities.some(entity =>
      entity.device_id === deviceId &&
      entity.entity_id.startsWith("binary_sensor.") &&
      this._hass?.states?.[entity.entity_id]?.state === "on"
    )) return true;
    const st=this._hass?.states?.[this._ninaEntity]; if(!st) return false;
    const v=String(st.state||"").toLowerCase();
    const attrs=st.attributes||{};
    const count=Number(attrs.warning_count??attrs.alert_count??attrs.number_of_warnings??attrs.total_count??attrs.count??0);
    const explicit=(Array.isArray(attrs.warnings)&&attrs.warnings.length>0) || (Array.isArray(attrs.alerts)&&attrs.alerts.length>0);
    const textual=/(warn|alarm|alert|unwetter|extrem|severe|moderate)/i.test(v) && !/(kein|keine|none|no |0 warn)/i.test(v);
    return ["on","true","alert","warning","warning_active","active"].includes(v) || textual || (Number.isFinite(count)&&count>0) || explicit;
  }
  async _loadNinaWarningDetails() {
    const requestId = ++this._ninaDetailsRequestId;
    const entityId = this._ninaEntity;
    this._ninaWarningDetails = [];
    if (!entityId || !this._hasNinaWarning()) {
      if (this._headerPopup === "weather") this._render();
      return;
    }

    const registryEntity = this._entities.find(entity => entity.entity_id === entityId);
    const activeWarningEntities = registryEntity?.device_id
      ? this._entities.filter(entity =>
        entity.device_id === registryEntity.device_id &&
        entity.entity_id.startsWith("binary_sensor.") &&
        !entity.disabled_by &&
        this._hass.states[entity.entity_id]?.state === "on"
      ).map(entity => entity.entity_id)
      : [];
    const entityIds = activeWarningEntities.length ? activeWarningEntities : [entityId];
    try {
      const result = await this._hass.callWS({
        type: "call_service",
        domain: "nina",
        service: "get_details",
        target: { entity_id: entityIds.length === 1 ? entityIds[0] : entityIds },
        return_response: true,
      });
      if (requestId !== this._ninaDetailsRequestId || entityId !== this._ninaEntity) return;
      const response = result?.response || result || {};
      this._ninaWarningDetails = entityIds.flatMap(warningEntityId => {
        const details = response[warningEntityId] ||
          (entityIds.length === 1 && response.headline ? response : null);
        return details && typeof details === "object" ? [{ entity_id: warningEntityId, ...details }] : [];
      });
    } catch (err) {
      if (requestId === this._ninaDetailsRequestId) {
        this._logHomeAssistant("warning", "NINA-Warnungsdetails konnten nicht geladen werden", err);
      }
    }
    if (requestId === this._ninaDetailsRequestId && this._headerPopup === "weather") this._render();
  }
  _roomOrderedAreas(areas) {
    const order=this._roomOrder||{};
    return [...areas].sort((a,b)=>{const arr=order.order||[];const ai=arr.indexOf(a.area_id),bi=arr.indexOf(b.area_id);return (ai<0?9999:ai)-(bi<0?9999:bi)||a.name.localeCompare(b.name,"de");});
  }
  _headerPopupView() {
    const w=this._weatherEntity(), now=new Date();
    const weatherEntityId=w?.entity_id;
    const clockEntityId=["sensor.time","sensor.date_time","sensor.date_time_iso","sensor.date"].find(entityId=>this._hass.states[entityId]);
    const calendars=Object.values(this._hass.states).filter(entity=>entity.entity_id.startsWith("calendar."));
    const calendarEntityId=calendars[0]?.entity_id;
    const weatherBody=this._headerForecast.length ? `<div class="forecast-grid">${this._headerForecast.map(day=>{const date=new Date(day.datetime||day.datetime_local||day.date);const icon=day.condition||"cloudy";return `<div class="forecast-day" ${weatherEntityId?`data-entity="${this._esc(weatherEntityId)}"`:""}><small>${date.toLocaleDateString("de-DE",{weekday:"short"})}</small>${this._icon(`mdi:weather-${icon.replaceAll("-","-")}`,28)}<b>${day.temperature==null?"–":Math.round(day.temperature)+"°"}</b><span>${day.templow==null?"":Math.round(day.templow)+"°"}</span></div>`;}).join("")}</div>` : `<p ${weatherEntityId?`data-entity="${this._esc(weatherEntityId)}"`:""}>${w?"Die Wettervorhersage wird geladen oder von dieser Wetterintegration nicht bereitgestellt.":"Keine Wetter-Entität gefunden. Lege in der Kartenkonfiguration eine Wetter-Entität fest."}</p>`;
    const events=this._calendarEvents.map(ev=>{const start=ev.start?.dateTime||ev.start?.date||ev.start;const date=start?new Date(start):null;return `<article class="calendar-event" ${ev.calendar_entity_id?`data-entity="${this._esc(ev.calendar_entity_id)}"`:""}><small>${date&&!isNaN(date)?date.toLocaleString("de-DE",{weekday:"short",day:"2-digit",month:"2-digit",hour:ev.start?.dateTime?"2-digit":undefined,minute:ev.start?.dateTime?"2-digit":undefined}):"Termin"} · ${this._esc(ev.calendar_name||"Kalender")}</small><strong>${this._esc(ev.summary||"(Ohne Titel)")}</strong>${ev.description?`<p>${this._esc(ev.description)}</p>`:""}</article>`;}).join("");
    const ninaState = this._hass.states[this._ninaEntity];
    const ninaDetails = this._ninaWarningDetails.length ? this._ninaWarningDetails : [{
      entity_id: this._ninaEntity,
      headline: ninaState?.attributes?.headline,
      affected_areas: ninaState?.attributes?.affected_areas,
      severity: ninaState?.attributes?.warning_level,
    }];
    const ninaWarning=this._hasNinaWarning()?`<div class="nina-warning-list">${ninaDetails.map(warning=>`<div class="nina-warning" ${warning.entity_id?`data-entity="${this._esc(warning.entity_id)}"`:""}>${this._icon("mdi:alert",24)} <div><strong>${this._esc(warning.headline||"Amtliche Warnmeldung (NINA)")}</strong>${warning.severity?`<small>Warnstufe: ${this._esc(warning.severity)}</small>`:""}${warning.affected_areas?`<small class="nina-warning-areas"><b>Betroffene Regionen:</b> ${this._esc(warning.affected_areas)}</small>`:""}</div></div>`).join("")}</div>`:"";
    const body=this._headerPopup==="weather" ? `${ninaWarning}<h3>Wettervorhersage</h3><div class="weather-current" ${weatherEntityId?`data-entity="${this._esc(weatherEntityId)}"`:""}><strong>${this._esc(this._weatherText())}</strong><span>${this._esc(w?.attributes?.condition||"")}</span></div>${weatherBody}` : this._headerPopup==="clock" ? `<h3>Uhrzeit</h3><strong class="header-popup-time" ${clockEntityId?`data-entity="${this._esc(clockEntityId)}"`:""}>${now.toLocaleTimeString("de-DE")}</strong><p ${clockEntityId?`data-entity="${this._esc(clockEntityId)}"`:""}>${now.toLocaleDateString("de-DE",{weekday:"long",day:"2-digit",month:"long",year:"numeric"})}</p>` : `<h3>Kalender</h3><p class="calendar-range" ${calendarEntityId?`data-entity="${this._esc(calendarEntityId)}"`:""}>Termine der nächsten 14 Tage</p>${events||`<p ${calendarEntityId?`data-entity="${this._esc(calendarEntityId)}"`:""}>${calendars.length?"Keine Termine gefunden.":"Keine Kalender-Entität in Home Assistant gefunden. Füge zuerst eine Kalenderintegration hinzu."}</p>`}`;
    return `<div class="header-popup-backdrop"><section class="header-popup">${body}<button class="modal-close" data-close-header>${this._icon("mdi:close",20)}</button></section></div>`;
  }
  _vehicleDevices() {
    const ids=new Set(this._allAssignedEntities().filter(e=>e.device_id).map(e=>e.device_id));
    return this._devices.filter(d=>ids.has(d.id)).sort((a,b)=>(a.name_by_user||a.name||"").localeCompare(b.name_by_user||b.name||"","de"));
  }
  _vehicleLockEntity(entities) {
    const candidates = entities.filter(entity => {
      const domain = entity.entity_id.split(".")[0];
      const description = `${entity.entity_id} ${this._friendly(entity)}`;
      return domain === "lock" || entity.stateObj?.attributes?.device_class === "lock" || /lock|verriegel|schloss/i.test(description);
    });
    const wholeVehicleLocks = candidates.filter(entity => {
      const description = `${entity.entity_id} ${this._friendly(entity)}`;
      return !/(?:^|[_\s.-])(door|tuer|tür|window|fenster|trunk|boot|tailgate|hatch|klappe|driver|passenger|left|right|front|rear)(?:$|[_\s.-])/i.test(description);
    });
    const isWholeVehicle = entity => /central|zentral|vehicle|fahrzeug|gesamt|haupt|all[_\s.-]?locks/i.test(`${entity.entity_id} ${this._friendly(entity)}`);
    return wholeVehicleLocks.find(entity => entity.entity_id.startsWith("lock.") && isWholeVehicle(entity))
      || wholeVehicleLocks.find(isWholeVehicle)
      || wholeVehicleLocks.find(entity => entity.entity_id.startsWith("lock."))
      || wholeVehicleLocks.find(entity => entity.stateObj?.attributes?.device_class === "lock")
      || (wholeVehicleLocks.length === 1 ? wholeVehicleLocks[0] : null);
  }
  _vehicleLockStatus(entity) {
    const state = String(entity?.stateObj?.state || "").toLowerCase();
    if (["unlocked", "open", "on"].includes(state)) return "Geöffnet";
    if (["locked", "closed", "off"].includes(state)) return "Geschlossen";
    return "–";
  }
  _vehiclesView() {
    const devices=this._vehicleDevices();
    const chosen=[...this._vehicleDeviceIds].map(id=>devices.find(d=>d.id===id)).filter(Boolean);
    const cards=chosen.map(d=>{
      const es=this._allAssignedEntities().filter(e=>e.device_id===d.id);
      const find=(re)=>es.find(e=>re.test(e.entity_id+" "+this._friendly(e)));
      const range=find(/range|reichweite/), battery=find(/battery|batterie|soc|akkustand/), odo=find(/odometer|kilometer|mileage|laufleistung/);
      const lockEntity=this._vehicleLockEntity(es);
      const name=d.name_by_user||d.name||"Fahrzeug";
      const primaryEntity=battery||range||odo||lockEntity||es[0];
      return `<section class="vehicle-card" data-vehicle-open="${this._esc(d.id)}" ${primaryEntity?`data-entity="${this._esc(primaryEntity.entity_id)}"`:""}><div class="vehicle-card-shade"></div><header><span>${this._icon("mdi:car-electric",30)}</span><div><h2>${this._esc(name)}</h2></div><button class="vehicle-remove" data-vehicle-remove="${this._esc(d.id)}" title="Fahrzeug entfernen">${this._icon("mdi:minus",20)}</button></header><div class="vehicle-metrics"><span ${range?`data-entity="${this._esc(range.entity_id)}"`:""}><small>Reichweite</small><b>${range?this._esc(this._stateText(range)):"–"}</b></span><span ${battery?`data-entity="${this._esc(battery.entity_id)}"`:""}><small>Akku</small><b>${battery?this._esc(this._stateText(battery)):"–"}</b></span><span ${odo?`data-entity="${this._esc(odo.entity_id)}"`:""}><small>Kilometerstand</small><b>${odo?this._esc(this._stateText(odo)):"–"}</b></span><span ${lockEntity?`data-entity="${this._esc(lockEntity.entity_id)}"`:""}><small>Zentralverriegelung</small><b>${this._vehicleLockStatus(lockEntity)}</b></span></div><button class="vehicle-details" data-vehicle-popup="${this._esc(d.id)}">Alle Entitäten anzeigen ${this._icon("mdi:chevron-right",17)}</button></section>`;
    }).join("");
    const popupDevice=this._vehiclePopupDevice?devices.find(d=>d.id===this._vehiclePopupDevice):null;
    const popupEntities=popupDevice?this._allAssignedEntities().filter(e=>e.device_id===popupDevice.id):[];
    const popup=popupDevice?`<div class="room-modal-backdrop"><section class="room-modal" role="dialog" aria-modal="true"><header class="room-modal-head"><h2>${this._esc(popupDevice.name_by_user||popupDevice.name||"Fahrzeug")}</h2><button class="modal-close" data-close-vehicle>${this._icon("mdi:close",22)}</button></header><div class="popup-all-list">${popupEntities.map(e=>`<div class="popup-list-row" data-entity="${this._esc(e.entity_id)}"><span>${this._icon(this._iconFor(e),18)} <strong>${this._esc(this._friendly(e))}</strong></span><span>${this._esc(this._stateText(e))}</span><button class="detail-action" data-entity="${this._esc(e.entity_id)}">Details</button></div>`).join("")}</div></section></div>`:"";
    const availableDevices=devices.filter(d=>!this._vehicleDeviceIds.has(d.id));
    const vehicleChoices=availableDevices.map(d=>({value:d.id,label:d.name_by_user||d.name||d.id,detail:[d.manufacturer,d.model].filter(Boolean).join(" · ")}));
    return `<div class="vehicle-section-head"><div><h2>Fuhrpark</h2><p>Reichweite, Akkustand und Fahrzeugstatus</p></div><div class="vehicle-toolbar">${this._choiceControl("vehicle-add","Fahrzeug hinzufügen","",vehicleChoices,"","mdi:plus")}</div></div><div class="vehicle-grid">${cards||`<div class="vehicle-empty"><span>${this._icon("mdi:car-electric-outline",34)}</span><strong>Noch kein Fahrzeug hinzugefügt</strong><p>Wähle ein Fahrzeuggerät aus, um Reichweite, Akkustand und weitere Daten hier anzuzeigen.</p><small>Deine Fahrzeugdaten bleiben mit Home Assistant synchron.</small></div>`}</div>${popup}`;
  }
  _persistEnergyConfig(){ const value=JSON.stringify(this._energyConfig);this._writePersistentValue(this._energyConfigStorageKey,value);this._writePersistentValue(this._energyConfigBackupKey,value); }

  async _toggleFullscreen() {
    try {
      if (document.fullscreenElement === this) await document.exitFullscreen();
      else if (typeof this.requestFullscreen === "function") await this.requestFullscreen();
      else throw new Error("Die Fullscreen-API wird von diesem Browser nicht unterstützt.");
    } catch (err) {
      this._logHomeAssistant("warning", "Vollbildmodus konnte nicht geändert werden", err);
    }
  }

  _bind() {
    this.shadowRoot.querySelectorAll("[data-choice-open]").forEach(trigger=>trigger.addEventListener("click",()=>this._openChoicePopup(trigger)));
    this.shadowRoot.querySelectorAll("[data-energy-breakdown-mode]").forEach(el => el.addEventListener("click", () => this._applyChoice("energy-breakdown-mode", el.dataset.value)));
    this.shadowRoot.querySelectorAll("[data-power-distribution-mode]").forEach(el => el.addEventListener("click", () => {
      if (["percent", "value"].includes(el.dataset.value)) { this._powerDistributionMode = el.dataset.value; this._render(); }
    }));
    this.shadowRoot.querySelectorAll("[data-fullscreen-toggle]").forEach(el=>el.addEventListener("click",()=>this._toggleFullscreen()));
    this.shadowRoot.querySelectorAll("[data-sidebar-toggle]").forEach(el => el.addEventListener("click", () => {
      this._settings.sidebarCollapsed = !this._settings.sidebarCollapsed;
      this._persistSettings();
      this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-header-popup]").forEach(el=>el.addEventListener("click",()=>{this._headerPopup=el.dataset.headerPopup;this._render();if(!this._headerDataLoaded)this._loadHeaderData();}));
    this.shadowRoot.querySelectorAll("[data-open-contact-alert]").forEach(el=>el.addEventListener("click",()=>{
      this._activeOverviewPopup = "open-contact";
      this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-vehicle-popup]").forEach(el=>el.addEventListener("click",ev=>{ev.stopPropagation();this._vehiclePopupDevice=el.dataset.vehiclePopup;this._render();}));
    this.shadowRoot.querySelectorAll("[data-close-vehicle]").forEach(el=>el.addEventListener("click",()=>{this._vehiclePopupDevice=null;this._render();}));
    this.shadowRoot.querySelectorAll("[data-area-card]").forEach(el=>{el.addEventListener("dragstart",ev=>{ev.dataTransfer.setData("text/plain",el.dataset.areaCard);});el.addEventListener("dragover",ev=>ev.preventDefault());el.addEventListener("drop",ev=>{ev.preventDefault();const from=ev.dataTransfer.getData("text/plain"),to=el.dataset.areaCard;if(from&&to&&from!==to){const ids=this._roomOrderedAreas(this._areas).map(a=>a.area_id);const fi=ids.indexOf(from),ti=ids.indexOf(to);ids.splice(fi,1);ids.splice(ti,0,from);this._roomOrder={order:ids};this._writePersistentValue(this._roomOrderKey,JSON.stringify(this._roomOrder));this._render();}});});
    this.shadowRoot.querySelectorAll("[data-energy-name]").forEach(el=>el.addEventListener("change",()=>{
      const entityId = el.dataset.energyName;
      const title = el.value.trim();
      this._energyConfig.names = this._energyConfig.names || {};
      if (title) this._energyConfig.names[entityId] = title;
      else delete this._energyConfig.names[entityId];
      this._persistEnergyConfig();
    }));
    this.shadowRoot.querySelectorAll("[data-vehicle-remove]").forEach(el=>el.addEventListener("click",()=>{this._vehicleDeviceIds.delete(el.dataset.vehicleRemove);this._writePersistentValue(this._vehicleStorageKey,JSON.stringify([...this._vehicleDeviceIds]));this._render();}));
    this.shadowRoot.querySelectorAll("[data-close-header]").forEach(el=>el.addEventListener("click",()=>{this._headerPopup=null;this._render();}));
    this.shadowRoot.querySelectorAll("[data-room-popup]").forEach(el => el.addEventListener("click", () => { this._activeRoomPopup = el.dataset.roomPopup; this._editingRoomWidgetOrder = false; this._render(); }));
    const areaGrid = this.shadowRoot.querySelector(".area-grid");
    const openRoomBadgeEntity = event => {
      const el = event.target.closest?.("[data-room-badge-entity]");
      if (!el || !areaGrid?.contains(el)) return;
      const openEntity = () => {
        event.preventDefault();
        event.stopPropagation();
        const entityId = el.dataset.roomBadgeEntity;
        if (entityId) this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId } }));
      };
      if (event.type === "click" || event.key === "Enter" || event.key === " ") openEntity();
    };
    areaGrid?.addEventListener("click", openRoomBadgeEntity, true);
    areaGrid?.addEventListener("keydown", openRoomBadgeEntity, true);
    this.shadowRoot.querySelectorAll("[data-overview-popup]").forEach(el => el.addEventListener("click", () => { this._activeOverviewPopup=el.dataset.overviewPopup; this._render(); }));
    this.shadowRoot.querySelectorAll("[data-close-overview]").forEach(el => el.addEventListener("click", () => { this._activeOverviewPopup=null; this._render(); }));
    this.shadowRoot.querySelectorAll("[data-toggle-overview-device-list]").forEach(el => el.addEventListener("click", () => {
      const kind = el.dataset.toggleOverviewDeviceList;
      if (this._expandedOverviewDeviceLists.has(kind)) this._expandedOverviewDeviceLists.delete(kind);
      else this._expandedOverviewDeviceLists.add(kind);
      this._persistExpandedOverviewDeviceLists();
      this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-overview-visibility]").forEach(el => el.addEventListener("click", event => {
      event.stopPropagation();
      const entityId = el.dataset.overviewVisibility;
      const entity = this._entities.find(item => item.entity_id === entityId);
      if (!entity) return;
      this._setHiddenEntity(entityId, !this._isHidden(entity));
      this._persistHidden();
      this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-popup-hide]").forEach(el => el.addEventListener("click", () => { const id=el.dataset.popupHide; if(el.dataset.popupHideType==="device") this._setHiddenDevice(id,true); else this._setHiddenEntity(id,true); this._persistHidden(); this._render(); }));
    this.shadowRoot.querySelectorAll("[data-energy-display]").forEach(el=>el.addEventListener("change",()=>{if(el.checked)this._energyDisplayIds.add(el.dataset.energyDisplay);else this._energyDisplayIds.delete(el.dataset.energyDisplay);this._persistEnergyDisplayIds();this._render();}));
    this.shadowRoot.querySelectorAll("[data-energy-display-select-all]").forEach(el => el.addEventListener("click", () => {
      this._energyDisplayIds = new Set(this._allAssignedEntities().filter(entity => this._isPowerEntity(entity)).map(entity => entity.entity_id));
      this._persistEnergyDisplayIds();
      this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-energy-display-select-none]").forEach(el => el.addEventListener("click", () => {
      this._energyDisplayIds.clear();
      this._persistEnergyDisplayIds();
      this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-energy-breakdown-device]").forEach(el => el.addEventListener("change", () => {
      if (!this._energyBreakdownSelectionConfigured) this._energyBreakdownDeviceIds = new Set(this._energyDeviceEntities().filter(entity => this._isEnergyEntity(entity) && !this._isHidden(entity)).map(entity => entity.entity_id));
      this._energyBreakdownSelectionConfigured = true;
      if (el.checked) this._energyBreakdownDeviceIds.add(el.dataset.energyBreakdownDevice);
      else this._energyBreakdownDeviceIds.delete(el.dataset.energyBreakdownDevice);
      this._writePersistentValue(this._energyBreakdownDeviceStorageKey, JSON.stringify([...this._energyBreakdownDeviceIds]));
      this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-energy-breakdown-select-all]").forEach(el => el.addEventListener("click", () => {
      this._energyBreakdownDeviceIds = new Set(this._energyDeviceEntities().filter(entity => this._isEnergyEntity(entity) && !this._isHidden(entity)).map(entity => entity.entity_id));
      this._energyBreakdownSelectionConfigured = true;
      this._writePersistentValue(this._energyBreakdownDeviceStorageKey, JSON.stringify([...this._energyBreakdownDeviceIds]));
      this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-energy-breakdown-select-none]").forEach(el => el.addEventListener("click", () => {
      this._energyBreakdownDeviceIds.clear();
      this._energyBreakdownSelectionConfigured = true;
      this._writePersistentValue(this._energyBreakdownDeviceStorageKey, JSON.stringify([]));
      this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-energy-distribution-device]").forEach(el => el.addEventListener("change", () => {
      if (!this._distributionSelectionConfigured) this._distributionDeviceIds = new Set(this._allPowerSensorEntities().map(entity => entity.entity_id));
      this._distributionSelectionConfigured = true;
      if (el.checked) this._distributionDeviceIds.add(el.dataset.energyDistributionDevice);
      else this._distributionDeviceIds.delete(el.dataset.energyDistributionDevice);
      this._persistDistributionDeviceIds();
      this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-energy-distribution-select-all]").forEach(el => el.addEventListener("click", () => {
      this._distributionDeviceIds = new Set(this._allPowerSensorEntities().map(entity => entity.entity_id));
      this._persistDistributionDeviceIds();
      this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-energy-distribution-select-none]").forEach(el => el.addEventListener("click", () => {
      this._distributionDeviceIds.clear();
      this._persistDistributionDeviceIds();
      this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-close-room]").forEach(el => el.addEventListener("click", () => { this._activeRoomPopup = null; this._editingRoomWidgetOrder = false; this._render(); }));
    this.shadowRoot.querySelectorAll("[data-room-widget-edit]").forEach(el => el.addEventListener("click", () => {
      this._editingRoomWidgetOrder = !this._editingRoomWidgetOrder;
      this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-room-widget-move]").forEach(el => el.addEventListener("click", event => {
      event.stopPropagation();
      const areaId = el.dataset.roomId;
      const widgetIds = [...this.shadowRoot.querySelectorAll(".room-popup-widget")].map(widget => widget.dataset.roomWidget);
      const currentIndex = widgetIds.indexOf(el.dataset.roomWidgetId);
      const targetIndex = currentIndex + (el.dataset.roomWidgetMove === "up" ? -1 : 1);
      if (currentIndex < 0 || targetIndex < 0 || targetIndex >= widgetIds.length) return;
      [widgetIds[currentIndex], widgetIds[targetIndex]] = [widgetIds[targetIndex], widgetIds[currentIndex]];
      const savedOrder = Array.isArray(this._roomWidgetOrder[areaId]) ? this._roomWidgetOrder[areaId] : [];
      const unavailableWidgets = savedOrder.filter(id => !widgetIds.includes(id));
      this._roomWidgetOrder = { ...this._roomWidgetOrder, [areaId]: [...widgetIds, ...unavailableWidgets] };
      this._writePersistentValue(this._roomWidgetOrderKey, JSON.stringify(this._roomWidgetOrder));
      this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-room-device-list-toggle]").forEach(el => el.addEventListener("click", () => {
      const areaId = this._activeRoomPopup;
      if (this._expandedRoomDeviceLists.has(areaId)) this._expandedRoomDeviceLists.delete(areaId);
      else this._expandedRoomDeviceLists.add(areaId);
      this._persistExpandedRoomDeviceLists();
      this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-room-visibility]").forEach(el => el.addEventListener("click", event => {
      event.stopPropagation();
      const entityId = el.dataset.roomVisibility;
      const entity = this._entities.find(item => item.entity_id === entityId);
      if (!entity) return;
      this._setHiddenEntity(entityId, !this._isHidden(entity));
      this._persistHidden();
      this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-select]").forEach(el => el.addEventListener("click", () => {
      this._page = "home"; this._selected = el.dataset.select; this._category = "all"; this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-page]").forEach(el => el.addEventListener("click", () => {
      this._page = el.dataset.page; this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-settings-tab]").forEach(el => el.addEventListener("click", () => {
      this._settingsTab = el.dataset.settingsTab; this._persistSettings(); this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-category]").forEach(el => el.addEventListener("click", () => {
      this._category = el.dataset.category; this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-dashboard-refresh]").forEach(el => el.addEventListener("click", () => this._refreshDashboardData()));
    this.shadowRoot.querySelectorAll("[data-power-group-toggle]").forEach(el => el.addEventListener("click", () => this._togglePowerButtonGroup(el)));
    this.shadowRoot.querySelectorAll("[data-power-group-entity]").forEach(el => el.addEventListener("change", () => {
      const selected = new Set(this._settings.powerButtonEntities || []);
      if (el.checked) selected.add(el.dataset.powerGroupEntity);
      else selected.delete(el.dataset.powerGroupEntity);
      this._settings.powerButtonEntities = [...this._sanitizeEntityIdSet([...selected])].filter(id => ["light", "switch", "input_boolean"].includes(id.split(".")[0])).slice(0, 100);
      this._persistSettings();
      this._render();
    }));
    
    this.shadowRoot.querySelectorAll("[data-refresh]").forEach(el => el.addEventListener("click", () => this._loadRegistries()));
    this.shadowRoot.querySelectorAll("[data-toggle-hide-device]").forEach(el => el.addEventListener("click", () => {
      const id = el.dataset.toggleHideDevice;
      if (this._collapsedHideDevices.has(id)) this._collapsedHideDevices.delete(id); else this._collapsedHideDevices.add(id);
      this._persistCollapsedHideDevices();
      this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-toggle-hide-room]").forEach(el => el.addEventListener("click", () => {
      const id = el.dataset.toggleHideRoom;
      if (this._expandedHideRooms.has(id)) this._expandedHideRooms.delete(id); else this._expandedHideRooms.add(id);
      this._persistExpandedHideRooms();
      this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-hide-entity]").forEach(el => el.addEventListener("change", () => {
      const id = el.dataset.hideEntity;
      this._setHiddenEntity(id, el.checked);
      this._persistHidden(); this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-hide-device]").forEach(el => el.addEventListener("change", () => {
      const id = el.dataset.hideDevice;
      this._setHiddenDevice(id, el.checked);
      this._persistHidden(); this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-hide-room]").forEach(el => el.addEventListener("change", () => {
      const id = el.dataset.hideRoom;
      if (el.checked) this._hiddenRooms.add(id);
      else this._hiddenRooms.delete(id);
      this._persistHiddenRooms();
      this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-reset-hidden]").forEach(el => el.addEventListener("click", () => {
      this._hiddenEntities.clear(); this._hiddenDevices.clear(); this._hiddenRooms.clear();
      this._persistHidden(); this._persistHiddenRooms(); this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-setting]").forEach(el => el.addEventListener("change", () => {
      this._settings[el.dataset.setting] = el.checked; this._persistSettings(); this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-toggle-permission]").forEach(el => el.addEventListener("change", () => {
      const disabledEntities = new Set(this._settings.disabledToggleEntities || []);
      if (el.checked) disabledEntities.delete(el.dataset.togglePermission);
      else disabledEntities.add(el.dataset.togglePermission);
      this._settings.disabledToggleEntities = [...disabledEntities];
      this._persistSettings();
      this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-toggle-permission-select-all]").forEach(el => el.addEventListener("click", () => {
      const disabledEntities = new Set(this._settings.disabledToggleEntities || []);
      this._allAssignedEntities({ includeHidden: true })
        .filter(entity => ["light", "switch", "input_boolean"].includes(entity.entity_id.split(".")[0]))
        .forEach(entity => disabledEntities.delete(entity.entity_id));
      this._settings.disabledToggleEntities = [...disabledEntities];
      this._persistSettings();
      this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-toggle-permission-select-none]").forEach(el => el.addEventListener("click", () => {
      const disabledEntities = new Set(this._settings.disabledToggleEntities || []);
      this._allAssignedEntities({ includeHidden: true })
        .filter(entity => ["light", "switch", "input_boolean"].includes(entity.entity_id.split(".")[0]))
        .forEach(entity => disabledEntities.add(entity.entity_id));
      this._settings.disabledToggleEntities = [...disabledEntities];
      this._persistSettings();
      this._render();
    }));
    this.shadowRoot.querySelectorAll("[data-room-title]").forEach(el => el.addEventListener("change", () => {
      const roomTitles = { ...(this._settings.roomTitles || {}) };
      const title = el.value.trim();
      if (title) roomTitles[el.dataset.roomTitle] = title;
      else delete roomTitles[el.dataset.roomTitle];
      this._settings.roomTitles = roomTitles;
      this._persistSettings();
    }));
    this.shadowRoot.querySelectorAll("[data-energy-invert]").forEach(el=>el.addEventListener("change",()=>{this._energyConfig.invert=this._energyConfig.invert||{};this._energyConfig.invert[el.dataset.energyInvert]=el.checked;this._persistEnergyConfig();this._render();}));
    this.shadowRoot.querySelectorAll("[data-entity]").forEach(el => el.addEventListener("click", event => {
      const action = event.target.closest?.('[data-toggle], [data-vehicle-remove], [data-vehicle-popup], [data-climate-temp], [data-climate-adjust], [data-climate-off], [data-choice-open], button:not([data-entity]), input, select');
      if (action && action !== el) return;
      event.stopPropagation();
      const entityId = el.dataset.entity;
      if (!entityId) return;
      this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId } }));
    }));
    this.shadowRoot.querySelectorAll("[data-climate-temp]").forEach(el => {
      const updateFromPointer = event => {
        const rect = el.getBoundingClientRect(), x = event.clientX - rect.left - rect.width / 2, y = event.clientY - rect.top - rect.height / 2;
        let angle = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
        let progress = Math.max(0, Math.min(1, ((angle - 135 + 360) % 360) / 270));
        if (angle > 45 && angle < 135) progress = angle < 90 ? 1 : 0;
        const min = Number(el.dataset.min), max = Number(el.dataset.max), step = 0.5;
        const value = Math.max(min, Math.min(max, Math.round((min + progress * (max - min)) / step) * step));
        this._setClimateDialValue(el, value);
      };
      el.addEventListener("pointerdown", event => { event.preventDefault(); el.setPointerCapture?.(event.pointerId); updateFromPointer(event); });
      el.addEventListener("pointermove", event => { if (el.hasPointerCapture?.(event.pointerId)) updateFromPointer(event); });
      el.addEventListener("pointerup", event => { if (el.hasPointerCapture?.(event.pointerId)) { updateFromPointer(event); el.releasePointerCapture?.(event.pointerId); el.dispatchEvent(new Event("change", { bubbles: true })); } });
      el.addEventListener("keydown", event => {
        const delta = event.key === "ArrowUp" || event.key === "ArrowRight" ? 0.5 : event.key === "ArrowDown" || event.key === "ArrowLeft" ? -0.5 : 0;
        if (!delta) return; event.preventDefault(); this._setClimateDialValue(el, Number(el.dataset.value) + delta); el.dispatchEvent(new Event("change", { bubbles: true }));
      });
      el.addEventListener("change", async () => {
        const id=el.dataset.climateTemp, value=Number(el.dataset.value);
        try { await this._callAllowedService("climate","set_temperature",{entity_id:id,temperature:value}); } catch(err){ this._logHomeAssistant("error", `Temperatur für ${id} konnte nicht gesetzt werden`, err); }
      });
    });
    this.shadowRoot.querySelectorAll("[data-climate-adjust]").forEach(el => el.addEventListener("click", () => {
      const id=el.dataset.climateAdjust, dial=this.shadowRoot.querySelector(`[data-climate-temp="${CSS.escape(id)}"]`); if(dial){this._setClimateDialValue(dial,Number(dial.dataset.value)+Number(el.dataset.delta));dial.dispatchEvent(new Event("change",{bubbles:true}));}
    }));
    this.shadowRoot.querySelectorAll("[data-climate-off]").forEach(el => el.addEventListener("click", async () => { const entityId=el.dataset.climateOff; try { await this._callAllowedService("climate","set_hvac_mode",{entity_id:entityId,hvac_mode:"off"}); } catch(err){ this._logHomeAssistant("error", `Klimagerät ${entityId} konnte nicht ausgeschaltet werden`, err); } }));
    this.shadowRoot.querySelectorAll("[data-toggle]").forEach(el => el.addEventListener("click", async () => {
      const entityId = el.dataset.toggle;
      if (this._isToggleDisabled(entityId)) return;
      const domain = entityId.split(".")[0];
      const state = this._hass.states[entityId];
      const serviceDomain = domain === "input_boolean" ? "input_boolean" : domain;
      const isPopupToggle = el.classList.contains("toggle-switch");
      const turnOn = isPopupToggle ? !el.classList.contains("checked") : state?.state !== "on";
      const service = turnOn ? "turn_on" : "turn_off";
      if (isPopupToggle) {
        this._setToggleControlState(el, turnOn);
        el.disabled = true;
      }
      try {
        await this._callAllowedService(serviceDomain, service, { entity_id: entityId });
      } catch (err) {
        if (isPopupToggle) this._setToggleControlState(el, this._hass.states[entityId]?.state === "on");
        this._logHomeAssistant("error", `Aktion ${serviceDomain}.${service} für ${entityId} fehlgeschlagen`, err);
      } finally {
        if (isPopupToggle) el.disabled = false;
      }
    }));
  }

  _internetSpeedValue() {
    const entity = this._internetSpeedEntity && this._hass?.states?.[this._internetSpeedEntity];
    if (!entity || !Number.isFinite(Number(entity.state))) return null;
    const value = Number(entity.state);
    const unit = String(entity.attributes?.unit_of_measurement || "Mbit/s").trim().toLowerCase().replace(/\s/g, "");
    let mbps = value;
    if (["mbps", "mbit/s", "mbit", "megabit/s"].includes(unit)) mbps = value;
    else if (["kbit/s", "kbps", "kbit", "kilobit/s"].includes(unit)) mbps = value / 1000;
    else if (["bit/s", "bps", "bit"].includes(unit)) mbps = value / 1000000;
    else if (["mb/s", "mbps_bytes", "mbyte/s", "mbit/s_bytes"].includes(unit)) mbps = value * 8;
    else if (["gb/s", "gbyte/s"].includes(unit)) mbps = value * 8000;
    else if (["gbit/s", "gbps"].includes(unit)) mbps = value * 1000;
    return Number.isFinite(mbps) && mbps >= 0 ? mbps : null;
  }

  _internetSpeedText() {
    if (!this._internetSpeedEntity) return "Nicht konfiguriert";
    const value = this._internetSpeedValue();
    if (value === null) return "Nicht verfügbar";
    const formatted = new Intl.NumberFormat("de-DE", { maximumFractionDigits: value >= 100 ? 0 : 1 }).format(value);
    return `${formatted} Mbit/s`;
  }

  _updateInternetSpeedDisplay() {
    const value = this.shadowRoot?.querySelector("[data-internet-speed-value]");
    if (value) value.textContent = this._internetSpeedText();
    const wrapper = this.shadowRoot?.querySelector("[data-internet-speed]");
    if (wrapper) wrapper.title = this._internetSpeedEntity ? `Download: ${this._internetSpeedText()} · ${this._internetSpeedEntity}` : "In den Einstellungen einen Download-Geschwindigkeitssensor auswählen";
  }

  _updateClock() {
    if (!this.shadowRoot) return;
    const now = new Date();
    const clock = this.shadowRoot.querySelector(".clock-value");
    const date = this.shadowRoot.querySelector(".date-value");
    if (clock) clock.textContent = now.toLocaleTimeString("de-DE", { hour:"2-digit", minute:"2-digit" });
    if (date) date.textContent = now.toLocaleDateString("de-DE", { weekday:"short", day:"2-digit", month:"short" });
  }

  _updateOverviewActivityIcons() {
    if (!this.shadowRoot) return;
    this.shadowRoot.querySelectorAll(".contact-device[data-entity]").forEach(card => {
      const stateObj = this._hass?.states?.[card.dataset.entity];
      if (!stateObj) return;
      const entity = { entity_id: card.dataset.entity, stateObj };
      const opened = ["on", "open"].includes(String(stateObj.state).toLowerCase());
      card.classList.toggle("is-open", opened);
      const icon = card.querySelector(".contact-device-icon ha-icon");
      if (icon) icon.setAttribute("icon", this._contactIcon(entity, opened));
      card.setAttribute("aria-label", this._friendly(entity));
    });
    const entities = this._allAssignedEntities();
    const activeLights = entities.filter(entity => this._categoryFor(entity) === "light" && entity.stateObj?.state === "on").length;
    const activeSwitches = entities.filter(entity => this._categoryFor(entity) === "switch" && entity.stateObj?.state === "on").length;
    const climateActive = entities.some(entity => entity.entity_id.startsWith("climate.") && String(entity.stateObj?.state || "").toLowerCase() !== "off");
    const updateTile = (kind, isActive, iconName, activeCount) => {
      const tile = this.shadowRoot.querySelector(`.mini-${kind}`);
      if (!tile) return;
      tile.classList.toggle("is-on", isActive);
      const icon = tile.querySelector(".mini-icon ha-icon");
      if (icon) icon.setAttribute("icon", iconName);
      if (activeCount !== null) {
        const count = tile.querySelector(`[data-overview-active-count="${kind}"]`);
        if (count) count.textContent = String(activeCount);
      }
    };
    updateTile("light", activeLights > 0, activeLights > 0 ? "mdi:lightbulb-on" : "mdi:lightbulb", activeLights);
    updateTile("switch", activeSwitches > 0, "mdi:power", activeSwitches);
    updateTile("climate", climateActive, "mdi:thermostat", null);
    this.shadowRoot.querySelectorAll(".area-card[data-area-card]").forEach(card => {
      const roomEntities = this._areaEntities(card.dataset.areaCard);
      const categoryValues = {
        light: {
          active: roomEntities.some(entity => this._categoryFor(entity) === "light" && entity.stateObj?.state === "on"),
          icon: roomEntities.some(entity => this._categoryFor(entity) === "light" && entity.stateObj?.state === "on") ? "mdi:lightbulb-on" : "mdi:lightbulb",
        },
        switch: {
          active: roomEntities.some(entity => this._categoryFor(entity) === "switch" && entity.stateObj?.state === "on"),
          icon: "mdi:power",
        },
      };
      for (const [kind, value] of Object.entries(categoryValues)) {
        const indicator = card.querySelector(`[data-room-status-icon="${kind}"]`);
        if (!indicator && value.active) {
          const container = card.querySelector(".area-device-icons");
          if (container) {
            const created = document.createElement("span");
            created.className = "area-device-indicator is-on";
            created.dataset.roomStatusIcon = kind;
            created.innerHTML = '<span class="entity-icon"><ha-icon></ha-icon></span>';
            container.appendChild(created);
          }
        }
        const currentIndicator = card.querySelector(`[data-room-status-icon="${kind}"]`);
        if (!currentIndicator) continue;
        currentIndicator.hidden = !value.active;
        currentIndicator.classList.toggle("is-on", value.active);
        const icon = currentIndicator.querySelector(".entity-icon ha-icon");
        if (icon) icon.setAttribute("icon", value.icon);
      }

      const currentPower = roomEntities.filter(entity => this._isPowerEntity(entity)).reduce((sum, entity) => {
        const raw = Number(entity.stateObj?.state) || 0;
        return sum + ((entity.stateObj?.attributes?.unit_of_measurement || "").toLowerCase() === "kw" ? raw * 1000 : raw);
      }, 0);
      let powerBadge = card.querySelector("[data-room-power]");
      if (currentPower > 0) {
        if (!powerBadge) {
          powerBadge = document.createElement("span");
          powerBadge.dataset.roomPower = "";
          powerBadge.dataset.roomBadgeEntity = "";
          powerBadge.setAttribute("role", "button");
          powerBadge.setAttribute("tabindex", "0");
          powerBadge.innerHTML = '<ha-icon icon="mdi:flash"></ha-icon> <span></span>';
          card.querySelector(".area-energy")?.prepend(powerBadge);
        }
        powerBadge.dataset.roomBadgeEntity = roomEntities.find(entity => this._isPowerEntity(entity))?.entity_id || "";
        powerBadge.title = "Leistungsdetails öffnen";
        const powerValue = powerBadge.querySelector("span");
        if (powerValue) powerValue.textContent = `${currentPower.toLocaleString("de-DE", { maximumFractionDigits: 0 })} W`;
      } else if (powerBadge) powerBadge.remove();

      const contactSummary = this._roomContactSummary(roomEntities);
      let contactIndicator = card.querySelector('[data-room-status-icon="contact"]');
      if (contactSummary.openCount > 0 && !contactIndicator) {
        contactIndicator = document.createElement("span");
        contactIndicator.className = "area-device-indicator room-contact-indicator";
        contactIndicator.dataset.roomStatusIcon = "contact";
        contactIndicator.innerHTML = '<span class="entity-icon"><ha-icon></ha-icon></span>';
        card.querySelector(".area-device-icons")?.appendChild(contactIndicator);
      }
      if (contactIndicator) {
        contactIndicator.hidden = contactSummary.openCount === 0;
        contactIndicator.classList.toggle("is-open", contactSummary.openCount > 0);
        contactIndicator.title = contactSummary.label;
        contactIndicator.setAttribute("aria-label", contactSummary.label);
        const contactIcon = contactIndicator.querySelector(".entity-icon ha-icon");
        if (contactIcon) contactIcon.setAttribute("icon", contactSummary.icon || "mdi:window-closed");
      }

      const temperature = this._roomCurrentTemperature(roomEntities);
      let temperatureBadge = card.querySelector("[data-room-temperature]");
      if (temperature && temperature.value > 0 && !temperatureBadge) {
        temperatureBadge = document.createElement("span");
        temperatureBadge.className = "area-temperature-badge";
        temperatureBadge.dataset.roomTemperature = "";
        temperatureBadge.dataset.roomBadgeEntity = "";
        temperatureBadge.setAttribute("role", "button");
        temperatureBadge.setAttribute("tabindex", "0");
        temperatureBadge.innerHTML = '<ha-icon icon="mdi:thermometer"></ha-icon><span></span>';
        card.querySelector(".area-card-content")?.appendChild(temperatureBadge);
      }
      if (temperatureBadge) {
        temperatureBadge.dataset.roomBadgeEntity = temperature?.entityId || "";
        temperatureBadge.title = "Temperaturdetails öffnen";
        temperatureBadge.hidden = !temperature || temperature.value <= 0;
        if (temperature && temperature.value > 0) {
          const value = temperatureBadge.querySelector("span");
          if (value) value.textContent = `${temperature.value.toLocaleString("de-DE",{minimumFractionDigits:1,maximumFractionDigits:1})}${temperature.unit || "°C"}`;
        }
      }
    });
    this._updateRoomDailyConsumptionValues();
  }

  _styles(assetDirectoryUrl) {
    return `
      :host{display:block;color:var(--primary-text-color);font-family:var(--paper-font-body1_-_font-family,Roboto,Arial,sans-serif)}
      .header-pop-trigger{border:0;background:transparent;color:#35d7ef;display:flex;align-items:center;gap:9px;font-size:16px;font-weight:650;cursor:pointer}.brand strong{font-size:27px}.nav.selected{border-left:4px solid #35d7ef!important;background:#35d7ef18!important;color:#35d7ef!important}.room-badge.lit{color:#35d7ef;text-shadow:0 0 12px #35d7ef;filter:drop-shadow(0 0 5px #35d7ef)}.header-popup-backdrop{position:absolute;inset:0;z-index:30;background:#0008;display:grid;place-items:start end;padding:76px 24px}.header-popup{position:relative;min-width:260px;padding:24px;border:1px solid #35d7ef66;border-radius:18px;background:var(--ha-card-background,#172233);box-shadow:0 18px 50px #0008}.header-popup h3{margin:0 0 14px;color:#35d7ef}.header-popup strong{font-size:20px}.header-popup p{color:var(--secondary-text-color)}.header-popup .modal-close{position:absolute;right:8px;top:8px}.vehicle-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px}.vehicle-card{border:1px solid var(--divider-color);border-radius:18px;padding:18px;background:var(--ha-card-background,var(--card-background-color))}.vehicle-card header{display:flex;align-items:center;gap:12px;color:#35d7ef}.vehicle-card h2{margin:0;color:var(--primary-text-color)}.vehicle-card small{color:var(--secondary-text-color)}.vehicle-entity{width:100%;display:flex;justify-content:space-between;gap:10px;padding:11px 4px;border:0;border-bottom:1px solid var(--divider-color);background:none;color:var(--primary-text-color);text-align:left}.vehicle-entity strong{color:#35d7ef}
      .energy-toolbar{display:flex;align-items:center;justify-content:space-between;gap:14px;margin:8px 0 18px}.energy-toolbar h2{margin:0 0 4px;font-size:19px}.energy-toolbar p,.energy-note,.muted{color:var(--secondary-text-color);font-size:12px}
      .energy-scene{border:1px solid rgba(115,140,180,.16);border-radius:22px;overflow:hidden;background:radial-gradient(ellipse at 52% 50%,#122338 0%,#0b1423 46%,#080e19 100%);box-shadow:0 18px 55px rgba(0,0,0,.24);color:#e8eefb}
      .energy-scene-head{height:58px;display:flex;align-items:center;gap:10px;padding:0 20px;font-size:13px;color:#aab8d0}.energy-scene-head strong{font-size:16px;color:#eef4ff}.live-dot{width:7px;height:7px;border-radius:50%;background:#32d6a0;box-shadow:0 0 12px #32d6a0}.energy-badges{margin-left:auto;display:flex;gap:8px}.energy-badges span{padding:7px 11px;border-radius:20px;background:#ffffff0b;border:1px solid #ffffff12;font-size:11px}
      .energy-canvas{position:relative;min-height:550px;padding:22px 18px 18px;display:grid;grid-template-columns:minmax(210px,1fr) minmax(230px,1.15fr) minmax(210px,1fr);grid-template-rows:1fr auto;gap:16px;align-items:center}
      .flow-wires{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:.72}.wire{fill:none;stroke-width:2}.wire-solar{stroke:#d9a83b}.wire-grid{stroke:#ff527c;stroke-dasharray:2 9;stroke-width:3}.wire-battery{stroke:#4c9aff}.wire-devices{stroke:#a77bff;stroke-dasharray:3 7}
      .flow-source{position:relative;z-index:1;display:flex;align-items:center;gap:14px;min-height:142px;padding:18px;border:1px solid #7d91b51c;border-radius:19px;background:linear-gradient(145deg,#1b2638e8,#111a29f2);box-shadow:0 12px 32px #0003}.solar-source{grid-column:1;grid-row:1;align-self:start}.grid-source{grid-column:1;grid-row:1;align-self:end;border-color:#ff527c88;box-shadow:0 0 22px #ff527c1b}.battery-source{grid-column:3;grid-row:1;align-self:center}
      .flow-illustration{width:86px;height:86px;display:grid;place-items:center;flex:none;border-radius:18px;background:#ffffff08}.solar-art{color:#e5b34b}.grid-art{color:#ff527c}.battery-art{color:#73aaff}.wallbox-art{color:#7ed7ff}.flow-source-info{display:flex;flex-direction:column;gap:7px;min-width:0}.flow-source-info small{font-size:11px;letter-spacing:1.6px;color:#8392ad;font-weight:700}.flow-source-info strong{font-size:27px;color:#e9f1ff}.flow-source-info strong:after{content:" W";font-size:10px;color:#8291aa}.flow-status{align-self:flex-start;border-radius:20px;padding:5px 9px;background:#e5b34b22;color:#e5b34b;font-size:10px;font-weight:800;letter-spacing:.8px}.grid-status{background:#ff527c22;color:#ff527c}.flow-percent{margin-left:auto;color:#c5d0e4;font-size:20px}
      .house-core{position:relative;z-index:1;grid-column:2;grid-row:1;display:flex;align-items:center;flex-direction:column;gap:7px}.flow-legend{display:flex;gap:9px;flex-wrap:wrap;justify-content:center;color:#b8c5dc;font-size:10px}.house-ring{width:220px;height:190px;border:8px solid #ff527c;border-radius:50%;display:grid;place-items:center;box-shadow:0 0 24px #ff527c26;background:#0e1928}.house-art{width:130px;height:130px;display:grid;place-items:center;border-radius:28px;background:linear-gradient(145deg,#18334b,#101c2c);color:#3bd5ef}.house-core>strong{font-size:30px;color:#35d4e9}.house-core>strong:after{content:" W";font-size:11px;color:#91a3bd}.house-core>small{font-size:10px;letter-spacing:2px;color:#8192ae;font-weight:800}
      .flow-device-strip{position:relative;z-index:1;grid-column:1/4;grid-row:2;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px}.flow-device{display:grid;grid-template-columns:26px minmax(0,1fr) auto;align-items:center;gap:3px 8px;padding:9px 11px;border-radius:14px;border:1px solid #7d91b51a;background:#111b2bd9;min-width:0}.flow-device>span{grid-row:1/3;color:#b69aff}.flow-device small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#8999b5;font-size:10px;letter-spacing:.8px}.flow-device b{font-size:12px;color:#d9caff}.flow-device em{grid-column:2/4;font-size:10px;color:#8f9db5;font-style:normal}
      .energy-flow{display:none}
      .energy-node,.energy-hub{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;padding:18px 10px;border:1px solid var(--divider-color);border-radius:14px;background:var(--primary-background-color);text-align:center;min-width:0}
      .energy-node span{color:var(--state-icon-color,var(--primary-color))}.energy-node small,.energy-hub small{color:var(--secondary-text-color);font-size:12px}.energy-node strong,.energy-hub strong{font-size:19px}.energy-node.pv span{color:#d6a52c}.energy-node.ev span{color:var(--primary-color)}
      .energy-flow-center{display:flex;flex-direction:column;align-items:center;gap:10px}.energy-hub{width:100%;border-color:var(--primary-color)}.energy-hub ha-icon{color:var(--primary-color)}.energy-branches{display:flex;flex-wrap:wrap;justify-content:center;gap:8px}.energy-branches span{font-size:11px;color:var(--secondary-text-color);padding:6px 9px;border-radius:20px;background:var(--secondary-background-color,var(--primary-background-color))}
      .energy-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin:18px 0}.energy-stat{display:flex;flex-direction:column;gap:7px;padding:16px;border:1px solid var(--divider-color);border-radius:14px;background:var(--ha-card-background,var(--card-background-color))}.energy-stat small,.energy-stat span{font-size:11px;color:var(--secondary-text-color)}.energy-stat strong{font-size:21px}.energy-note{padding:14px}
      .energy-setting{display:grid;grid-template-columns:minmax(180px,1fr) minmax(200px,1.3fr) minmax(140px,.8fr);align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--divider-color)}.energy-setting:last-child{border-bottom:0}.energy-setting strong,.energy-setting small{display:block}.energy-setting small{font-size:11px;color:var(--secondary-text-color);margin-top:3px}.energy-setting select,.setting-row select{width:100%;min-width:0;padding:9px;border:1px solid var(--divider-color);border-radius:8px;background:var(--card-background-color);color:var(--primary-text-color)}.energy-setting code{font-size:10px;overflow-wrap:anywhere;color:var(--secondary-text-color)}
      .room-modal-backdrop{position:absolute;inset:0;z-index:20;background:rgba(0,0,0,.58);display:flex;align-items:center;justify-content:center;padding:22px}.room-modal{width:min(900px,100%);max-height:88%;overflow:auto;background:var(--primary-background-color);border:1px solid var(--divider-color);border-radius:18px;padding:22px;box-shadow:0 20px 70px rgba(0,0,0,.35)}.room-modal-head{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--divider-color);padding-bottom:14px}.room-modal-head h2{margin:0;font-size:21px}.room-modal-head p{margin:4px 0 0;color:var(--secondary-text-color);font-size:12px}.modal-close{border:0;background:var(--secondary-background-color);border-radius:10px;padding:8px;cursor:pointer}.popup-section{margin-top:18px}.popup-section h3,.energy-room-group h3{font-size:14px;margin:0 0 10px}.popup-device-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px}.popup-device{border:1px solid var(--divider-color);background:var(--ha-card-background,var(--card-background-color));border-radius:13px;padding:14px;min-width:0}.popup-device.is-on{border-color:var(--primary-color)}.popup-device-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}.popup-device-icon{color:var(--primary-color)}.popup-device strong{display:block;font-size:13px}.popup-device small{display:block;color:var(--secondary-text-color);font-size:11px;margin-top:5px}.toggle-switch{width:42px;height:24px;border:0;border-radius:20px;background:var(--disabled-text-color);padding:3px;cursor:pointer}.toggle-switch i{display:block;width:18px;height:18px;background:white;border-radius:50%;transition:transform .15s}.toggle-switch.checked{background:var(--primary-color)}.toggle-switch.checked i{transform:translateX(18px)}.popup-pill{font-size:10px;color:var(--secondary-text-color);background:var(--secondary-background-color);padding:4px 7px;border-radius:20px}.climate-temperatures{display:flex;justify-content:space-between;margin:12px 0}.climate-temperatures span{display:grid;gap:4px}.climate-temperatures small{font-size:10px}.climate-temperatures b{font-size:21px}.temp-slider{width:100%;accent-color:var(--primary-color)}.climate-actions{display:flex;gap:6px;align-items:center;margin-top:10px}.climate-actions select{min-width:0;flex:1;background:var(--secondary-background-color);color:var(--primary-text-color);border:1px solid var(--divider-color);border-radius:8px;padding:7px}.popup-all-list{border:1px solid var(--divider-color);border-radius:12px;overflow:hidden}.popup-list-row{display:flex;align-items:center;gap:12px;padding:10px 12px;border-bottom:1px solid var(--divider-color);font-size:12px}.popup-list-row:last-child{border-bottom:0}.popup-list-row>span:first-child{display:flex;align-items:center;gap:8px;flex:1;min-width:0}.popup-list-row>span:nth-child(2){color:var(--secondary-text-color)}.room-pv-flow{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;align-items:center;margin-bottom:12px;padding:12px;border:1px solid var(--divider-color);border-radius:13px;background:var(--ha-card-background,var(--card-background-color))}.pv-flow-node{display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center;min-width:0}.pv-flow-node ha-icon{color:var(--primary-color)}.pv-flow-node small,.pv-flow-node b{font-size:11px;overflow-wrap:anywhere}.pv-flow-node b{font-size:12px}.pv-flow-node.central{border:1px solid var(--primary-color);border-radius:10px;padding:8px}.pv-flow-arrows{text-align:center;color:var(--primary-color);font-size:18px}.pv-flow-arrows small{display:block;font-size:9px;color:var(--secondary-text-color)}.room-energy-grid,.energy-room-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:9px}.energy-room-group{margin:14px 0}.energy-room-group .energy-stat{padding:12px}.energy-room-group .energy-stat strong{font-size:17px}
      .room-performance-energy{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;padding:12px 14px;border:1px solid var(--divider-color);border-radius:13px;background:var(--ha-card-background,var(--card-background-color))}.room-performance-metric{display:flex;align-items:center;justify-content:space-between;gap:12px;min-width:0}.room-performance-metric>span{display:flex;align-items:center;gap:8px;min-width:0;color:var(--secondary-text-color)}.room-performance-metric ha-icon{color:var(--primary-color);flex:none}.room-performance-metric small{font-size:11px}.room-performance-metric strong{font-size:18px;white-space:nowrap}@media(max-width:520px){.room-performance-energy{grid-template-columns:1fr}}
      *{box-sizing:border-box}.app{position:relative;display:flex;flex-direction:column;background:var(--primary-background-color);border:1px solid var(--divider-color);border-radius:18px;overflow:hidden;min-height:720px}.version-footer{padding:8px 16px 10px;text-align:right;font-size:10px;letter-spacing:.2px;color:var(--secondary-text-color);background:var(--primary-background-color);border-top:1px solid var(--divider-color);opacity:.85}
      .topbar{height:76px;display:flex;align-items:center;justify-content:space-between;padding:0 24px;background:var(--ha-card-background,var(--card-background-color));border-bottom:1px solid var(--divider-color);gap:16px}
      .brand,.top-info,.user,.weather{display:flex;align-items:center;gap:10px}.brand strong{font-size:18px}.brand small{display:block;color:var(--secondary-text-color);font-size:11px;margin-top:3px}
      .top-info{gap:18px;color:var(--secondary-text-color);font-size:13px}.gear,.refresh,.nav,.area-card,.entity-card,.filters button{font:inherit;cursor:pointer}
      button{color:inherit}.gear,.fullscreen-toggle{border:0;background:transparent;border-radius:10px;padding:9px}.gear:hover,.fullscreen-toggle:hover,.refresh:hover{background:var(--secondary-background-color)}
      .body{display:grid;grid-template-columns:220px minmax(0,1fr);min-height:644px}.sidebar{background:var(--secondary-background-color);padding:18px 12px;display:flex;flex-direction:column;gap:5px;border-right:1px solid var(--divider-color)}
      .nav{border:0;background:transparent;border-radius:10px;padding:11px 12px;display:flex;align-items:center;gap:11px;text-align:left;color:var(--secondary-text-color);width:100%;min-width:0}
      .nav span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}.nav small{font-size:11px;opacity:.7}.nav:hover,.nav.selected{border-left:4px solid #35d7ef!important;background:color-mix(in srgb,#35d7ef 13%,var(--secondary-background-color))!important;color:#35d7ef!important}background:var(--primary-background-color);color:var(--primary-text-color)}.nav.selected{border-left:4px solid #35d7ef!important;background:color-mix(in srgb,#35d7ef 13%,var(--secondary-background-color))!important;color:#35d7ef!important}box-shadow:inset 3px 0 var(--primary-color)}
      .nav-label{font-size:10px;letter-spacing:1.2px;color:var(--secondary-text-color);padding:17px 12px 6px}.nav-divider{height:1px;flex:none;background:var(--divider-color);margin:8px 8px 5px;opacity:.9}.nav-divider-settings{margin:8px 8px 8px}.nav-spacer{flex:1}
      .main{padding:26px;min-width:0}.page-title,.section-head{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:20px}.page-title h1{font-size:25px;margin:0 0 5px}.page-title p,.section-head p{margin:0;color:var(--secondary-text-color);font-size:13px}
      .refresh,.primary{display:inline-flex;align-items:center;gap:8px;border:1px solid var(--divider-color);background:var(--ha-card-background,var(--card-background-color));border-radius:10px;padding:9px 12px}
      .overview-mini-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:0 0 24px}.overview-mini{display:flex;align-items:center;gap:12px;padding:13px 15px;border:1px solid var(--divider-color);border-radius:13px;background:var(--ha-card-background,var(--card-background-color));min-width:0}.overview-mini .mini-icon{display:grid;place-items:center;width:40px;height:40px;flex:none;border-radius:11px;background:color-mix(in srgb,var(--primary-color) 14%,transparent);color:var(--primary-color)}.overview-mini small{display:block;color:var(--secondary-text-color);font-size:11px}.overview-mini strong{display:block;font-size:17px}.overview-mini em{font-size:11px;font-style:normal;color:var(--secondary-text-color);font-weight:400}.overview-mini.is-warning{border-color:var(--error-color,#e35b65)}.overview-mini.is-warning .mini-icon{color:var(--error-color,#e35b65);background:color-mix(in srgb,var(--error-color,#e35b65) 14%,transparent)}.stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-bottom:28px}.stat{display:flex;align-items:center;gap:14px;padding:17px;background:var(--ha-card-background,var(--card-background-color));border:1px solid var(--divider-color);border-radius:14px}.stat ha-icon{color:var(--primary-color)}.stat strong{font-size:22px;display:block}.stat small{color:var(--secondary-text-color)}
      .section-head{margin:26px 0 14px}.section-head h2{font-size:17px;margin:0 0 4px}.filters{display:flex;gap:6px;flex-wrap:wrap}.filters button{border:1px solid var(--divider-color);background:var(--ha-card-background,var(--card-background-color));border-radius:18px;padding:7px 10px;font-size:12px;display:flex;align-items:center;gap:5px}.filters button.active{background:var(--primary-color);color:var(--text-primary-color,#fff);border-color:var(--primary-color)}
      .area-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px}.area-card{text-align:left;padding:18px;border:1px solid var(--divider-color);background:var(--ha-card-background,var(--card-background-color));border-radius:15px;min-height:145px}.area-card:hover,.entity-card:hover{border-color:var(--primary-color);transform:translateY(-1px)}.area-icon{color:var(--primary-color);margin-bottom:13px}.area-title{font-weight:650;font-size:15px}.area-count{font-size:12px;color:var(--secondary-text-color);margin-top:4px}.area-stats{display:flex;gap:12px;margin-top:16px;color:var(--secondary-text-color);font-size:12px}.area-stats span{display:flex;align-items:center;gap:4px}
      .room-section{margin:22px 0 28px}.room-section-head{display:flex;align-items:center;gap:11px;margin-bottom:12px}.room-section-icon{width:38px;height:38px;border-radius:11px;background:var(--secondary-background-color);display:grid;place-items:center;color:var(--primary-color)}.room-section-head h3{font-size:15px;margin:0 0 3px}.room-section-head small{font-size:11px;color:var(--secondary-text-color)}
      .entity-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}.entity-card{border:1px solid var(--divider-color);background:var(--ha-card-background,var(--card-background-color));border-radius:13px;padding:13px;min-width:0;transition:.15s}.entity-card:hover{border-color:var(--primary-color)}.entity-details{display:block;text-align:left;width:100%;border:0;background:transparent;padding:0;cursor:pointer;color:inherit}.entity-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}.entity-icon{color:var(--secondary-text-color)}.entity-card.is-on .entity-icon{color:var(--state-active-color,var(--primary-color))}.entity-state{font-size:11px;color:var(--secondary-text-color);background:var(--secondary-background-color);border-radius:20px;padding:5px 8px}.entity-card strong{display:block;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.entity-card small{display:block;color:var(--secondary-text-color);font-size:11px;margin-top:5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .entity-actions{display:flex;align-items:center;justify-content:space-between;gap:7px;border-top:1px solid var(--divider-color);margin-top:12px;padding-top:10px}.detail-action,.quick-action{display:inline-flex;align-items:center;gap:5px;border:0;border-radius:8px;padding:7px 9px;font-size:11px;cursor:pointer;background:var(--secondary-background-color);color:var(--primary-text-color)}.quick-action{background:var(--primary-color);color:white}.quick-action.active{background:var(--secondary-background-color);color:var(--primary-text-color)}.action-hint{font-size:10px;color:var(--secondary-text-color)}
      .empty,.warning,.settings-card{padding:18px;border:1px solid var(--divider-color);border-radius:13px;background:var(--ha-card-background,var(--card-background-color));color:var(--secondary-text-color)}.warning{border-color:var(--error-color);margin-bottom:16px}.settings-card{margin-bottom:14px}.settings-card h2{font-size:16px;color:var(--primary-text-color);margin:0 0 12px}.settings-card p{font-size:13px;line-height:1.6}.settings-disclosure{padding:0;overflow:hidden}.settings-disclosure-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:18px;cursor:pointer;list-style:none;user-select:none}.settings-disclosure-heading::-webkit-details-marker{display:none}.settings-disclosure-heading::after{content:"";width:8px;height:8px;flex:none;border-right:2px solid var(--secondary-text-color);border-bottom:2px solid var(--secondary-text-color);transform:rotate(45deg);transition:transform .18s ease;margin:0 3px 4px 0}.settings-disclosure[open]>.settings-disclosure-heading::after{transform:rotate(225deg);margin-bottom:-4px}.settings-disclosure-heading h2{margin:0}.settings-disclosure-content{padding:0 18px 18px}.setting-row{display:flex;align-items:center;justify-content:space-between;padding:13px 0;border-top:1px solid var(--divider-color);gap:16px}.setting-row strong,.setting-row small{display:block}.setting-row small{font-size:12px;color:var(--secondary-text-color);margin-top:4px}.setting-row input{width:18px;height:18px;accent-color:var(--primary-color)}
      .room-tile-settings-list{display:grid;gap:0}
      .room-tile-settings-row{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:14px 0;border-top:1px solid var(--divider-color)}
      .room-tile-settings-heading{flex:0 0 150px;min-width:110px}
      .room-tile-settings-heading strong,.room-tile-settings-heading small{display:block}
      .room-tile-settings-heading small{font-size:12px;color:var(--secondary-text-color);margin-top:4px}
      .room-tile-settings-controls{display:flex;align-items:end;justify-content:flex-end;gap:12px;flex:1;min-width:0}
      .room-tile-control{display:flex;flex-direction:column;gap:5px;min-width:0;font-size:12px;color:var(--secondary-text-color)}
      .room-tile-control>span{white-space:nowrap}
      .room-tile-title-control{flex:1 1 180px}
      .room-tile-title-control .room-title-input{box-sizing:border-box;width:100%!important;max-width:none;height:36px!important}

      .background-media-backdrop{position:fixed;inset:0;z-index:1000;display:grid;align-items:start;justify-items:center;overflow-y:auto;padding:24px 20px;background:#0009}
      .background-media-dialog{display:flex;flex-direction:column;width:min(620px,96vw);max-height:min(760px,88vh);overflow:hidden;border:1px solid var(--divider-color);border-radius:16px;background:var(--card-background-color);color:var(--primary-text-color);box-shadow:0 24px 70px #0005}
      .background-media-header{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;padding:18px 20px;border-bottom:1px solid var(--divider-color)}
      .background-media-header h2{margin:0;font-size:18px}.background-media-header p{margin:5px 0 0;color:var(--secondary-text-color);font-size:12px}
      .background-media-close{display:grid;place-items:center;width:34px;height:34px;border:0;border-radius:9px;background:var(--secondary-background-color);color:var(--primary-text-color);cursor:pointer}
      .background-media-toolbar{display:flex;align-items:center;gap:12px;min-height:44px;padding:7px 16px;border-bottom:1px solid var(--divider-color);font-size:12px;color:var(--secondary-text-color)}
      .background-media-list{min-height:100px;overflow:auto;padding:8px 12px}.background-media-entry{display:flex;align-items:center;gap:11px;width:100%;min-height:48px;padding:9px 10px;border:0;border-radius:9px;background:transparent;color:var(--primary-text-color);text-align:left;cursor:pointer}.background-media-entry:hover{background:var(--secondary-background-color)}
      .background-media-icon{display:grid;place-items:center;color:var(--primary-color);flex:none}.background-media-entry-name{min-width:0;flex:1;overflow-wrap:anywhere}.background-media-loading{font-size:11px;color:var(--secondary-text-color)}
      .background-media-message{padding:18px 10px;color:var(--secondary-text-color);font-size:13px}.background-media-message.is-error{color:var(--error-color,#c62828)}
      .tile-background-foreground{position:absolute!important;inset:0!important;z-index:0!important;width:100%!important;height:100%!important;object-fit:cover!important;object-position:center!important;border-radius:inherit;pointer-events:none;filter:brightness(.64) saturate(.9)}
      .app .main[data-room-view]{position:relative;isolation:isolate}.app .main[data-room-view]>*:not(.tile-background-foreground){position:relative;z-index:1}
      .app .room-modal[data-room-area]{position:relative;isolation:isolate}.app .room-modal[data-room-area]>*:not(.tile-background-foreground){position:relative;z-index:1}
      .app .summary-tile{position:relative;isolation:isolate;overflow:hidden}.app .summary-tile>*:not(.tile-background-foreground){position:relative;z-index:1}
      .tile-background-preview-wrap{display:flex;align-items:center;gap:8px;flex:none;min-width:0}.tile-background-preview{width:62px;height:44px;flex:none;border:1px solid var(--divider-color);border-radius:8px;background-color:var(--secondary-background-color);background-image:var(--tile-preview-background,none);background-size:cover;background-position:center;box-shadow:0 2px 6px #0002}.tile-background-preview.is-unavailable{display:grid;place-items:center;color:var(--secondary-text-color);background-image:none}.tile-background-preview-wrap>small{max-width:118px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--secondary-text-color);font-size:11px}
      .tile-background-reset{flex:none;padding:8px 10px;border:1px solid var(--divider-color);border-radius:8px;background:var(--secondary-background-color);color:var(--primary-text-color);font:inherit;font-size:11px;cursor:pointer}
      .room-tile-hide-control{flex:0 0 auto;flex-direction:row;align-items:center;gap:7px;padding:0 4px 9px;color:var(--primary-text-color);white-space:nowrap}
      .room-tile-hide-control input{width:18px;height:18px;accent-color:var(--primary-color)}
      @media(max-width:700px){.room-tile-settings-row{align-items:stretch;flex-direction:column;gap:10px}.room-tile-settings-heading{flex:auto}.room-tile-settings-controls{justify-content:stretch;flex-wrap:wrap}.room-tile-title-control{flex:1 1 180px}.room-tile-hide-control{padding:0 4px 5px}}.hide-group{border-top:1px solid var(--divider-color);margin-top:8px}.hide-device-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 0}.hide-device-toggle{display:flex;align-items:center;gap:9px;flex:1;min-width:0;text-align:left;border:0;background:transparent;color:var(--primary-text-color);padding:5px 0;cursor:pointer}.hide-device-toggle ha-icon{color:var(--secondary-text-color);flex:none}.hide-device-toggle span{min-width:0}.hide-device-toggle strong,.hide-device-toggle small{display:block}.hide-device-toggle small{font-size:12px;color:var(--secondary-text-color);margin-top:4px}.hide-device-check{display:flex;align-items:center;gap:7px;font-size:11px;color:var(--secondary-text-color);white-space:nowrap}.hide-device-check input{width:18px;height:18px;accent-color:var(--primary-color)}.hide-entities{padding-left:27px}.hide-entities .setting-row{padding:9px 0}.hide-entities strong{font-weight:500}.hide-group.collapsed .hide-entities{display:none}.primary{background:var(--primary-color);color:white;border:0}
      .compact .entity-card{padding:10px}.compact .area-card{min-height:125px;padding:14px}
      @media(max-width:700px){.room-pv-flow{grid-template-columns:repeat(2,minmax(0,1fr))}.room-modal-backdrop{padding:8px}.room-modal{padding:14px;max-height:94%}.popup-list-row{flex-wrap:wrap}.energy-flow{grid-template-columns:1fr}.energy-setting{grid-template-columns:1fr}.energy-toolbar{align-items:flex-start;flex-direction:column}}
      @media(max-width:850px){.body{grid-template-columns:64px minmax(0,1fr)}.sidebar{padding:14px 7px}.nav{justify-content:center;padding:12px 6px}.nav span,.nav small,.nav-label{display:none}.nav-spacer{min-height:10px}.main{padding:18px}.top-info{gap:9px}.date,.user{display:none}}
      @media(max-width:560px){.app{border-radius:10px}.topbar{padding:0 13px;height:65px}.brand strong{font-size:15px}.weather{display:none}.main{padding:14px}.page-title h1{font-size:21px}.stats{grid-template-columns:1fr}.section-head{align-items:flex-start;flex-direction:column}.entity-grid{grid-template-columns:1fr 1fr}.area-grid{grid-template-columns:minmax(0,1fr)}.entity-card{padding:11px}.entity-card strong{font-size:12px}}

      .area-card{position:relative;overflow:hidden;min-height:190px!important;background-size:cover!important;background-position:center!important;border:1px solid #ffffff24!important;box-shadow:0 12px 28px #0003!important;color:#fff!important;isolation:isolate}
      .area-card-content{position:relative;display:flex;flex-direction:column;align-items:flex-start;height:100%;min-height:150px;justify-content:flex-end}
      .area-card .area-icon{background:#ffffff20;color:#fff;backdrop-filter:blur(8px)}.area-card .area-title{color:#fff;font-size:19px;text-shadow:0 2px 8px #0008}.area-card .area-count,.area-card .area-stats{color:#e1e9f7}.area-card .area-stats span{background:#ffffff20;border:1px solid #ffffff20;backdrop-filter:blur(8px)}
      @media(max-width:850px){.energy-canvas{grid-template-columns:1fr 1fr;min-height:auto}.house-core{grid-column:1/3;grid-row:1}.solar-source{grid-column:1;grid-row:2}.grid-source{grid-column:2;grid-row:2}.battery-source{grid-column:1/3;grid-row:3}.flow-device-strip{grid-column:1/3;grid-row:4;grid-template-columns:repeat(2,minmax(0,1fr))}.energy-badges{display:none}}
      @media(max-width:520px){.flow-source{padding:10px;gap:8px;min-height:110px}.flow-illustration{width:48px;height:48px}.flow-source-info strong{font-size:19px}.house-ring{width:170px;height:150px}.flow-device-strip{grid-template-columns:1fr}.energy-scene-head{padding:0 12px}}

      .power-group-button{display:inline-flex;align-items:center;justify-content:center;width:38px;height:38px;flex:none;border:1px solid rgba(123,216,239,.28);border-radius:10px;background:rgba(22,52,70,.55);color:#9ce7f1;cursor:pointer;transition:background .18s ease,color .18s ease,box-shadow .18s ease,border-color .18s ease}.power-group-button ha-icon{--mdc-icon-size:20px}.power-group-button.is-on{color:#ffd54f;background:rgba(255,193,7,.18);border-color:#ffd54f;box-shadow:0 0 8px rgba(255,213,79,.65),0 0 18px rgba(255,193,7,.35)}.power-group-button:disabled{opacity:.55;cursor:wait}.power-group-entity-list{max-height:360px;overflow:auto;border-top:1px solid var(--divider-color);margin-top:10px;padding-top:4px}.power-group-entity-list .setting-row{padding:8px 0}.power-group-entity-list .setting-row small{display:block;color:var(--secondary-text-color);font-size:11px;margin-top:3px}
      /* Smart Home Pro 1.8 – klares Energieflusslayout und persistente Einstellungen */
      .energy-canvas-v2{position:relative;display:grid;grid-template-columns:minmax(240px,1fr) minmax(270px,1fr) minmax(240px,1fr);grid-template-rows:1fr auto;gap:18px;align-items:center;min-height:500px;padding:24px 18px 18px;isolation:isolate}
      .flow-wires-v2{position:absolute;inset:0;width:100%;height:100%;z-index:1;opacity:.95;overflow:visible;pointer-events:none}
      .flow-line{fill:none;stroke-width:3.2;stroke-linecap:round;stroke-dasharray:3 12;opacity:.18}
      .solar-line{stroke:#e8b94f}.grid-line{stroke:#ff5c83}.battery-line{stroke:#69aaff}
      .flow-line.flow-active{opacity:1;animation:energyDash 1.15s linear infinite;filter:drop-shadow(0 0 4px currentColor)}
      .flow-line.reverse{animation-direction:reverse}.flow-line.flow-idle{opacity:.13;stroke-dasharray:2 11;animation:none}
      @keyframes energyDash{to{stroke-dashoffset:-30}}
      .energy-canvas-v2 .flow-source{z-index:2;min-height:142px;backdrop-filter:blur(12px)}
      .energy-canvas-v2{grid-template-columns:minmax(210px,1fr) minmax(230px,1.15fr) minmax(210px,1fr);grid-template-rows:1fr 1fr;min-height:560px}.energy-canvas-v2 .solar-source{grid-column:1;grid-row:1;align-self:stretch}.energy-canvas-v2 .grid-source{position:relative;isolation:isolate;background:transparent!importantgrid-column:1;grid-row:2;align-self:stretch}.energy-canvas-v2 .house-tile{position:relative;isolation:isolate;background:transparent!importantgrid-column:2;grid-row:1 / span 2;align-self:stretch;display:flex;flex-direction:column;justify-content:center}.energy-canvas-v2 .battery-source{position:relative;isolation:isolate;background:transparent!importantgrid-column:3;grid-row:1;align-self:stretch}.energy-canvas-v2 .wallbox-source{position:relative;isolation:isolate;background:transparent!importantgrid-column:3;grid-row:2;align-self:stretch}.energy-canvas-v2 .flow-device-strip{grid-column:1 / span 3;grid-row:3}
      .energy-canvas-v2 .solar-source{grid-column:1;grid-row:1;align-self:start}
      .energy-canvas-v2 .grid-source{position:relative;isolation:isolate;background:transparent!importantgrid-column:1;grid-row:1;align-self:end}
      .energy-canvas-v2 .battery-source{position:relative;isolation:isolate;background:transparent!importantgrid-column:3;grid-row:1;align-self:center}
      .house-tile{position:relative;z-index:2;grid-column:2;grid-row:1;display:flex;align-items:center;gap:16px;min-height:164px;padding:20px;border:1px solid #35d4e988;border-radius:20px;background:linear-gradient(145deg,#173448f2,#101b2bf5);box-shadow:0 0 28px #35d4e91c,0 16px 35px #0005}
      .house-tile-icon{width:82px;height:82px;flex:none;display:grid;place-items:center;border-radius:18px;background:#35d4e91a;color:#35d4e9}
      .house-tile-info{display:flex;flex-direction:column;gap:7px;min-width:0}.house-tile-info small{font-size:10px;letter-spacing:1.5px;color:#8da4bd;font-weight:800}.house-tile-info strong{font-size:29px;color:#35d4e9}.house-tile-info strong:after{content:" W";font-size:11px;color:#91a3bd}.house-tile-info>span{font-size:11px;color:#a6b5ca}.house-tile-shares{display:flex;gap:7px;flex-wrap:wrap}.house-tile-shares span{font-size:10px;color:#c2d2e8;padding:4px 7px;border-radius:12px;background:#ffffff0b}
      .energy-canvas-v2 .flow-device-strip{grid-column:1/4;grid-row:2}
      .settings-tabs{display:flex;gap:8px;flex-wrap:wrap;padding:5px;margin:0 0 16px;border:1px solid var(--divider-color);border-radius:13px;background:var(--ha-card-background,var(--card-background-color))}
      .settings-tab{display:inline-flex;align-items:center;gap:8px;padding:10px 14px;border:0;border-radius:9px;background:transparent;color:var(--secondary-text-color);font:inherit;font-size:13px;cursor:pointer}
      .settings-tab.active{background:var(--primary-color);color:white;box-shadow:0 3px 12px #0002}.settings-tab ha-icon{--mdc-icon-size:17px}
      .settings-tab-content{min-width:0}.settings-tab-content .settings-card{margin-bottom:14px}
      @media(max-width:850px){.energy-canvas-v2{grid-template-columns:1fr 1fr;min-height:0}.energy-canvas-v2 .house-tile{position:relative;isolation:isolate;background:transparent!importantgrid-column:1/3;grid-row:1}.energy-canvas-v2 .solar-source{grid-column:1;grid-row:2}.energy-canvas-v2 .grid-source{position:relative;isolation:isolate;background:transparent!importantgrid-column:2;grid-row:2}.energy-canvas-v2 .battery-source{position:relative;isolation:isolate;background:transparent!importantgrid-column:1/3;grid-row:3}.energy-canvas-v2 .flow-device-strip{grid-column:1/3;grid-row:4}}
      @media(max-width:520px){.energy-canvas-v2{gap:10px;padding:12px}.energy-canvas-v2 .flow-source{min-height:104px;padding:10px}.energy-canvas-v2 .flow-illustration{width:42px;height:42px}.energy-canvas-v2 .house-tile{position:relative;isolation:isolate;background:transparent!importantpadding:13px;gap:10px}.house-tile-icon{width:54px;height:54px}.house-tile-info strong{font-size:23px}.settings-tab{flex:1;justify-content:center;padding:9px 7px;font-size:11px}}

      /* Version 2.0 – cyan header, overview popups and energy photo cards */
      :host{--shp-cyan:#27d7ed}
      .brand{gap:11px}.brand-mark{width:42px;height:42px;display:grid;place-items:center;border-radius:13px;background:linear-gradient(145deg,#123b50,#0c2334);color:var(--shp-cyan);box-shadow:0 0 22px #27d7ed30;border:1px solid #27d7ed45}.brand-mark svg{width:29px;height:29px}.brand strong{font-size:20px;letter-spacing:.2px}
      .dashboard-refresh{width:38px;height:38px;display:grid;place-items:center;flex:none;border:1px solid #27d7ed55;border-radius:11px;background:#27d7ed12;color:var(--shp-cyan);cursor:pointer}.dashboard-refresh:hover{background:#27d7ed25}.dashboard-refresh:disabled{opacity:.6;cursor:wait}.dashboard-refresh.is-loading ha-icon{animation:dashboard-refresh-spin .8s linear infinite}@keyframes dashboard-refresh-spin{to{transform:rotate(360deg)}}
      .top-info{gap:18px}.top-info>span{display:flex;align-items:center;gap:8px;color:var(--shp-cyan);font-size:15px;font-weight:650}.top-info ha-icon{--mdc-icon-size:21px;color:var(--shp-cyan)}.top-info .weather{color:var(--shp-cyan)}.top-info .user{color:var(--shp-cyan)}.gear,.fullscreen-toggle{color:var(--shp-cyan)!important;border-color:#27d7ed55!important}.gear ha-icon,.fullscreen-toggle ha-icon{color:var(--shp-cyan)}
      .overview-mini-grid{margin:0 0 26px}.overview-mini{cursor:pointer;text-align:left;color:var(--primary-text-color);font:inherit}.overview-mini:hover{border-color:var(--shp-cyan);transform:translateY(-1px)}.overview-mini .mini-icon{color:var(--shp-cyan);background:#27d7ed17}.overview-mini .mini-chevron{margin-left:auto;color:var(--shp-cyan)}.overview-mini.is-warning{border-color:#ff657d}
      .overview-modal{max-width:620px}.overview-popup-list{display:flex;flex-direction:column;gap:3px}.overview-popup-row{display:flex;align-items:center;gap:12px;padding:12px 4px;border-bottom:1px solid var(--divider-color)}.overview-popup-icon{color:var(--shp-cyan)}.overview-popup-name{min-width:0;flex:1}.overview-popup-name strong,.overview-popup-name small{display:block}.overview-popup-name small{margin-top:4px;color:var(--secondary-text-color);font-size:12px}.hide-popup-item{border:1px solid var(--divider-color);background:var(--secondary-background-color);color:var(--shp-cyan);border-radius:9px;padding:8px;cursor:pointer}
      .energy-scene{position:relative}.energy-scene-head-min{position:absolute;z-index:5;top:14px;right:16px;height:auto;padding:0;justify-content:flex-end}.energy-scene-head-min .energy-badges{display:none!important}.energy-canvas-v2{grid-template-rows:1fr auto auto;min-height:600px}.energy-canvas-v2 .solar-source{position:relative;isolation:isolate;background:transparent!important}.energy-canvas-v2 .solar-source:before{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,#091521ed 0%,#091521b8 72%,#09152166),url('${assetDirectoryUrl}energy-solar.webp') center/cover no-repeat;pointer-events:none}.energy-canvas-v2 .grid-source{position:relative;isolation:isolate;background:transparent!importantbackground-image:linear-gradient(90deg,#091521ed 0%,#091521b8 72%,#09152166),url('${assetDirectoryUrl}energy-grid.webp');background-size:cover;background-position:center}.energy-canvas-v2 .house-tile{position:relative;isolation:isolate;background:transparent!importantbackground-image:linear-gradient(90deg,#091521e8 0%,#091521b8 75%,#09152166),url('${assetDirectoryUrl}energy-house.webp');background-size:cover;background-position:center}.energy-canvas-v2 .battery-source{position:relative;isolation:isolate;background:transparent!importantbackground-image:linear-gradient(90deg,#091521e8 0%,#091521b8 75%,#09152166),url('${assetDirectoryUrl}energy-battery.webp');background-size:cover;background-position:center}.wallbox-source{grid-column:3;grid-row:2;min-height:142px;background-image:linear-gradient(90deg,#091521e8 0%,#091521b8 75%,#09152166),url('${assetDirectoryUrl}energy-wallbox.webp')!important;background-size:cover!important;background-position:center!important}.energy-directions{display:grid;gap:5px;margin-top:3px}.energy-directions span{display:flex;justify-content:space-between;gap:12px;font-size:11px;color:#c5d5e8}.energy-directions b{color:#fff}.energy-canvas-v2 .flow-device-strip{grid-column:1/4;grid-row:3}.energy-device-setting{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:11px 0;border-top:1px solid var(--divider-color)}.energy-device-setting strong,.energy-device-setting small{display:block}.energy-device-setting small{color:var(--secondary-text-color);font-size:11px;margin-top:4px}.energy-device-action{width:34px;height:34px;border-radius:10px;border:1px solid var(--divider-color);display:grid;place-items:center;cursor:pointer}.energy-device-action.add{color:var(--shp-cyan);background:#27d7ed15}.energy-device-action.remove{color:#ff7189;background:#ff718915}
      @media(max-width:850px){.energy-canvas-v2 .wallbox-source{position:relative;isolation:isolate;background:transparent!importantgrid-column:1/3;grid-row:4}.energy-canvas-v2 .flow-device-strip{grid-column:1/3;grid-row:5}}
      @media(max-width:520px){.top-info{gap:9px}.top-info .weather{display:none}.brand strong{font-size:16px}.brand-mark{width:35px;height:35px}.overview-mini-grid{grid-template-columns:1fr}.energy-canvas-v2 .wallbox-source{position:relative;isolation:isolate;background:transparent!importantgrid-column:1/3;grid-row:4}}
      /* Version 2.2.0 – opaque popups, media tiles, revised energy and explicit vehicles */
      .room-modal,.header-popup{background:#101c2b!important;background-color:#101c2b!important;opacity:1!important;backdrop-filter:none!important}
      .room-modal-backdrop,.header-popup-backdrop{background:rgba(0,0,0,.72)!important}
      .room-head-metrics{display:flex;gap:14px;flex-wrap:wrap;color:var(--shp-cyan);font-weight:650}.room-head-metrics span{display:inline-flex;align-items:center;gap:5px}
      .overview-mini{position:relative;overflow:hidden;isolation:isolate;min-height:110px;color:#fff!important;border-color:#ffffff30!important;background-size:cover!important;background-position:center!important}
      .overview-mini:before{content:"";position:absolute;inset:0;z-index:-2;background-size:cover;background-position:center;transition:transform .35s ease}
      .overview-mini:after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,#071321ed,#0713219c 72%,#07132175)}
      .overview-mini:hover:before{transform:scale(1.05)}.overview-mini small,.overview-mini strong,.overview-mini em{color:#fff!important}.overview-mini .mini-icon{background:#ffffff20!important;color:#35d7ed!important}.overview-mini .mini-chevron{color:#35d7ed!important}
      .header-popup{min-width:min(420px,calc(100vw - 32px));max-width:560px;max-height:80vh;overflow:auto}.forecast-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;margin-top:18px}.forecast-day{display:flex;flex-direction:column;align-items:center;gap:8px;padding:12px 6px;border:1px solid #ffffff20;border-radius:12px;background:#1a2a3d;text-align:center}.forecast-day small,.forecast-day span{color:#b6c8da;font-size:11px}.forecast-day ha-icon{color:#35d7ed}.forecast-day b{font-size:17px;color:#fff}.calendar-range{color:#b6c8da}.calendar-event{display:grid;gap:5px;padding:12px 0;border-bottom:1px solid #ffffff22}.calendar-event small{color:#35d7ed}.calendar-event strong{color:#fff}.calendar-event p{margin:0;color:#b6c8da;font-size:12px}
      .energy-canvas-v2{grid-template-rows:minmax(150px,1fr) minmax(150px,1fr) auto!important;min-height:620px!important}.energy-canvas-v2 .solar-source{grid-column:1!important;grid-row:1!important;align-self:stretch!important}.energy-canvas-v2 .grid-source{position:relative;isolation:isolate;background:transparent!importantgrid-column:1!important;grid-row:2!important;align-self:stretch!important}.energy-canvas-v2 .house-tile{position:relative;isolation:isolate;background:transparent!importantgrid-column:2!important;grid-row:1 / span 2!important}.energy-canvas-v2 .battery-source{position:relative;isolation:isolate;background:transparent!importantgrid-column:3!important;grid-row:1!important;align-self:stretch!important}.energy-canvas-v2 .wallbox-source{position:relative;isolation:isolate;background:transparent!importantgrid-column:3!important;grid-row:2!important;align-self:stretch!important}.energy-canvas-v2 .flow-device-strip{grid-column:1/4!important;grid-row:3!important}.energy-pref-row{display:grid;grid-template-columns:minmax(100px,160px) minmax(220px,1fr);align-items:center;gap:18px}.energy-select-row{display:flex;align-items:center;gap:12px;min-width:0}.energy-select-row select{flex:1;min-width:0;width:100%;padding:9px;border:1px solid var(--divider-color);border-radius:8px;background:var(--card-background-color);color:var(--primary-text-color)}.energy-invert{display:flex;align-items:center;gap:6px;white-space:nowrap;font-size:12px;color:var(--secondary-text-color)}.energy-invert input{width:18px;height:18px;accent-color:var(--primary-color)}
      .vehicle-toolbar{display:flex;align-items:end;gap:12px;margin:18px 0 0;flex-wrap:wrap}.vehicle-toolbar label{display:grid;gap:6px;min-width:240px;color:var(--secondary-text-color);font-size:12px}.vehicle-toolbar select{padding:10px 12px;border:1px solid var(--divider-color);border-radius:10px;background:var(--ha-card-background,var(--card-background-color));color:var(--primary-text-color);min-width:260px}.vehicle-add,.vehicle-remove{display:inline-flex;align-items:center;justify-content:center;gap:7px;border:1px solid #27d7ed66;border-radius:10px;padding:9px 13px;background:#27d7ed18;color:#27d7ed;cursor:pointer}.vehicle-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px}.vehicle-card{position:relative;overflow:hidden;isolation:isolate;min-height:230px;padding:18px;border:1px solid #ffffff28;border-radius:18px;background:linear-gradient(90deg,#081522ed,#081522a8),url('${assetDirectoryUrl}vehicle.webp') center/cover!important;color:#fff}.vehicle-card header{display:flex;align-items:center;gap:12px;color:#35d7ef}.vehicle-card h2{margin:0;color:#fff}.vehicle-card small{color:#c2d2e8}.vehicle-remove{margin-left:auto;padding:7px}.vehicle-entity{width:100%;display:flex;justify-content:space-between;gap:10px;padding:11px 4px;border:0;border-bottom:1px solid #ffffff26;background:#07132170;color:#fff;text-align:left;cursor:pointer}.vehicle-entity strong{color:#35d7ef}
      @media(max-width:850px){.energy-canvas-v2{grid-template-columns:1fr!important;min-height:0!important}.energy-canvas-v2 .house-tile{position:relative;isolation:isolate;background:transparent!importantgrid-column:1!important;grid-row:1!important}.energy-canvas-v2 .solar-source{grid-column:1!important;grid-row:2!important}.energy-canvas-v2 .grid-source{position:relative;isolation:isolate;background:transparent!importantgrid-column:1!important;grid-row:3!important}.energy-canvas-v2 .battery-source{position:relative;isolation:isolate;background:transparent!importantgrid-column:1!important;grid-row:4!important}.energy-canvas-v2 .wallbox-source{position:relative;isolation:isolate;background:transparent!importantgrid-column:1!important;grid-row:5!important}.energy-canvas-v2 .flow-device-strip{grid-column:1!important;grid-row:6!important}}
      @media(max-width:520px){.forecast-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.energy-pref-row{grid-template-columns:1fr;gap:6px}.energy-canvas-v2 .flow-source{min-height:120px}}


       .choice-control{position:relative;min-width:0}.choice-pool{display:none}.choice-trigger{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-width:0;padding:10px 12px;border:1px solid #35d7ed45;border-radius:10px;background:linear-gradient(145deg,#172b3b,#101c2a);color:var(--primary-text-color);text-align:left;cursor:pointer;transition:border-color .15s,background .15s}.choice-trigger:hover,.choice-trigger:focus-visible{border-color:#35d7ed;background:#163246;outline:none}.choice-trigger>span{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.choice-trigger ha-icon{flex:none;color:#35d7ed}.choice-trigger:disabled{opacity:.55;cursor:not-allowed}.choice-overlay{position:fixed;inset:0;z-index:10000;display:grid;place-items:center;padding:18px;background:#020914bd;backdrop-filter:blur(8px)}.choice-dialog{width:min(520px,100%);max-height:min(80vh,680px);display:flex;flex-direction:column;overflow:hidden;border:1px solid #35d7ed66;border-radius:18px;background:linear-gradient(155deg,#14283a,#0c1725);box-shadow:0 24px 80px #000b;color:#eaf4ff}.choice-dialog header{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 20px;border-bottom:1px solid #ffffff16}.choice-dialog header small,.choice-dialog header strong{display:block}.choice-dialog header small{margin-bottom:4px;color:#35d7ed;font-size:10px;letter-spacing:1.2px;text-transform:uppercase}.choice-dialog header strong{font-size:17px}.choice-close{display:grid;place-items:center;width:36px;height:36px;border:1px solid #ffffff1c;border-radius:10px;background:#ffffff09;color:#c5d5e8;cursor:pointer}.choice-search{display:flex;align-items:center;gap:10px;margin:14px 14px 4px;padding:0 12px;border:1px solid #ffffff20;border-radius:10px;background:#ffffff09;color:#35d7ed}.choice-search input{width:100%;padding:11px 0;border:0;outline:0;background:transparent;color:#fff;font:inherit}.choice-search input::placeholder{color:#94a9bf}.choice-options{overflow:auto;padding:10px}.choice-option{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:4px 12px;width:100%;padding:12px 13px;border:1px solid transparent;border-radius:11px;background:transparent;color:#eaf4ff;text-align:left;cursor:pointer}.choice-option:hover,.choice-option:focus-visible{border-color:#35d7ed55;background:#35d7ed14;outline:none}.choice-option.selected{border-color:#35d7ed66;background:#35d7ed1c}.choice-option>span{grid-column:1;font-size:13px;font-weight:600}.choice-option small{grid-column:1;color:#92a8bd;font-size:11px;overflow-wrap:anywhere}.choice-option ha-icon{grid-column:2;grid-row:1 / span 2;color:#35d7ed}.choice-option[hidden]{display:none}.choice-empty{padding:18px;color:#92a8bd;text-align:center}.choice-setting-row{align-items:flex-start;flex-direction:column}.choice-setting-row>.choice-control{width:100%;max-width:480px}.energy-select-row .choice-control{flex:1}.energy-invert{flex:none}.vehicle-picker{display:grid;gap:6px;min-width:min(360px,100%)}.vehicle-picker>span{font-size:12px;color:var(--secondary-text-color)}
       .climate-device-grid{grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr))}.climate-actions{flex-wrap:wrap}.climate-actions .choice-control{flex:1 1 160px;min-width:min(160px,100%)}.vehicle-picker{flex:1}.vehicle-toolbar .choice-control{width:100%;min-width:240px}
       .alert-active{color:#ff647c!important;filter:drop-shadow(0 0 8px #ff647c88)}.open-contact-alert{display:inline-flex;align-items:center;justify-content:center;gap:5px;min-width:34px;min-height:34px;padding:5px 8px;border:1px solid rgba(160,174,192,.28);border-radius:11px;background:rgba(125,139,158,.10);color:#8290a3;font:inherit;font-size:12px;font-weight:700;cursor:pointer;transition:color .2s ease,background .2s ease,border-color .2s ease,filter .2s ease,box-shadow .2s ease}.open-contact-alert span{display:flex;color:inherit}.open-contact-alert ha-icon{color:inherit!important}.open-contact-alert.is-safe{color:#8793a4;border-color:rgba(160,174,192,.24);background:rgba(125,139,158,.08)}.open-contact-alert.is-danger{color:#fff;border-color:rgba(255,77,105,.9);background:linear-gradient(145deg,rgba(170,28,55,.96),rgba(92,16,35,.96));box-shadow:0 0 0 1px rgba(255,77,105,.14),0 0 15px rgba(255,55,85,.42);filter:drop-shadow(0 0 5px rgba(255,65,95,.35));animation:contact-alert-pulse 1.8s ease-in-out infinite}.open-contact-alert.is-danger span,.open-contact-alert.is-danger ha-icon{color:#fff!important}.open-contact-alert b{font-size:11px;line-height:1}.open-contact-alert:hover{filter:brightness(1.15)}@keyframes contact-alert-pulse{0%,100%{box-shadow:0 0 0 1px rgba(255,77,105,.12),0 0 10px rgba(255,55,85,.28)}50%{box-shadow:0 0 0 1px rgba(255,77,105,.28),0 0 19px rgba(255,55,85,.58)}}.open-contact-alert[hidden]{display:none!important}.nina-warning-list{display:grid;gap:10px;margin-bottom:14px}.nina-warning{display:flex;align-items:flex-start;gap:12px;padding:14px;border:1px solid #ff647c;border-radius:13px;background:#57202b;color:#fff}.nina-warning>div{min-width:0}.nina-warning small{display:block;color:#ffd9df;margin-top:5px}.nina-warning-areas{line-height:1.45;overflow-wrap:anywhere}
       .area-energy{display:flex;align-items:center;gap:7px;flex-wrap:nowrap;min-width:0;margin-top:10px;font-size:11px;color:#d4e5f4}.area-energy>span{display:inline-flex;align-items:center;gap:4px;white-space:nowrap;min-width:0}
       .area-card[draggable=true]{cursor:grab}.area-card[draggable=true]:active{cursor:grabbing}
       .contact-device-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px}.contact-device{display:grid;gap:7px;text-align:left;padding:14px;border:1px solid var(--divider-color);border-radius:13px;background:linear-gradient(145deg,#193448,#111d2b);color:#fff}.contact-device-icon{color:#35d7ed}.contact-device.is-open .contact-device-icon{color:#ffb86b;filter:drop-shadow(0 0 8px #ff8a2b)}
 
      .energy-breakdown-panel{margin:14px 0;padding:14px;border:1px solid rgba(180,218,248,.24);border-radius:20px;background:linear-gradient(145deg,rgba(18,31,47,.34),rgba(6,13,24,.40));color:#f1f7ff}
      .energy-comparison-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:stretch;gap:14px;margin:16px 0 24px}
      .energy-comparison-grid>.energy-distribution-panel,.energy-comparison-grid>.energy-breakdown-panel{min-width:0;margin:0;height:100%;box-sizing:border-box}
      .power-distribution-content{display:grid;grid-template-columns:minmax(150px,210px) minmax(0,1fr);align-items:center;gap:12px;min-height:220px}
      .power-distribution-donut{position:relative;width:min(100%,210px);aspect-ratio:1;margin:auto}
      .power-distribution-donut svg{display:block;width:100%;height:100%}
      .power-distribution-total{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;text-align:center}
      .power-distribution-total strong{font-size:clamp(15px,2vw,20px);color:#f1f7ff;font-variant-numeric:tabular-nums}
      .power-distribution-total small{font-size:10px;color:#aab8ca}
      .power-distribution-legend{display:grid;gap:7px;min-width:0;max-height:250px;overflow:auto}
      .power-distribution-legend-row{display:grid;grid-template-columns:9px minmax(0,1fr) auto;align-items:center;gap:7px;font-size:11px;color:#dce8f4}
      .power-distribution-legend-row i{width:8px;height:8px;border-radius:50%;background:var(--segment-color)}
      .power-distribution-legend-row span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .power-distribution-legend-row strong{font-size:11px;color:#f1f7ff;font-variant-numeric:tabular-nums}
      @media(max-width:900px){.energy-comparison-grid{grid-template-columns:1fr}}
      @media(max-width:560px){.power-distribution-content{grid-template-columns:1fr;gap:8px}.power-distribution-donut{width:min(100%,190px)}.power-distribution-legend{max-height:none}}
      .energy-breakdown-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}
      .energy-breakdown-head h2{margin:0;font-size:16px;color:#f1f7ff}.energy-breakdown-head p{margin:3px 0 0;color:rgba(255,255,255,.65);font-size:12px}
      .energy-breakdown-controls{display:flex;align-items:center;gap:8px}.energy-breakdown-controls .choice-control{width:125px;flex:none}
      .energy-breakdown-mode{display:flex;padding:3px;border:1px solid rgba(255,255,255,.13);border-radius:10px;background:rgba(255,255,255,.04)}
      .energy-breakdown-mode button{min-width:42px;padding:7px 10px;border:0;border-radius:7px;background:transparent;color:rgba(255,255,255,.72);font:inherit;cursor:pointer}
      .energy-breakdown-mode button.selected{background:rgba(255,255,255,.14);color:#fff}
      .energy-breakdown-content{display:grid;grid-template-columns:minmax(150px,210px) minmax(0,1fr);align-items:center;gap:18px}
      .energy-breakdown-chart{position:relative;width:min(100%,190px);aspect-ratio:1;margin:auto}.energy-breakdown-chart svg{display:block;width:100%;height:100%}
      .energy-breakdown-total{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none}.energy-breakdown-total strong{font-size:clamp(17px,3vw,23px);color:#fff;font-variant-numeric:tabular-nums}.energy-breakdown-total small{font-size:11px;color:rgba(255,255,255,.65)}
      .energy-breakdown-legend{display:grid;gap:8px;list-style:none;padding:0;margin:0}.energy-breakdown-legend li{display:grid;grid-template-columns:10px minmax(0,1fr) auto;align-items:center;gap:9px;font-size:13px}.energy-breakdown-dot{width:9px;height:9px;border-radius:50%;background:var(--breakdown-color)}.energy-breakdown-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:rgba(255,255,255,.82)}.energy-breakdown-legend strong{font-variant-numeric:tabular-nums;color:#fff}.energy-breakdown-status{margin:10px 0 2px;color:rgba(255,255,255,.68);font-size:13px}
      @media(max-width:560px){.energy-breakdown-head{align-items:flex-start;flex-direction:column}.energy-breakdown-controls{width:100%}.energy-breakdown-controls .choice-control{flex:1}.energy-breakdown-content{grid-template-columns:1fr;gap:12px}.energy-breakdown-chart{width:160px}}
      .energy-summary{margin-top:24px}.energy-summary-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px}.summary-tile{display:grid;gap:8px;padding:16px;border:1px solid #35d7ed35;border-radius:14px;background:linear-gradient(145deg,#193448,#111d2b);color:#fff}.summary-tile>span{color:#35d7ed}.summary-tile small{color:#b6c8da}.summary-tile strong{font-size:21px;color:#35d7ed}
       .vehicle-card{cursor:default;position:relative;isolation:isolate;overflow:hidden;background:transparent!important}.vehicle-card:before{content:"";position:absolute;inset:0;z-index:-2;background:linear-gradient(90deg,#091521e8,#0915219c),url('${assetDirectoryUrl}vehicle.webp') center/cover no-repeat;pointer-events:none}.vehicle-card>*{position:relative}.vehicle-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px;margin:18px 0}.vehicle-metrics span{display:grid;gap:4px;padding:10px;border-radius:10px;background:#ffffff16}.vehicle-metrics small{font-size:10px;color:#b9c9d8}.vehicle-metrics b{font-size:14px;color:#fff}.vehicle-details{border:1px solid #35d7ed55;background:#102b3b;color:#35d7ed;border-radius:9px;padding:8px 11px;display:inline-flex;gap:6px;align-items:center;cursor:pointer}
       .energy-device-choice{display:flex;align-items:center;gap:8px}.energy-device-choice input[type=text]{margin-left:auto;max-width:210px}
       @media(max-width:650px){.vehicle-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}}
      /* v2.5.0 */
      .area-card{min-height:132px!important;padding:12px!important}.area-card-content{height:auto;min-height:104px!important;justify-content:flex-start}
      .area-heading{display:flex;align-items:center;gap:10px;margin-bottom:8px}.area-card .area-icon{display:grid;place-items:center;width:34px;height:34px;border-radius:10px;margin:0;flex:none}.area-card .area-title{font-size:16px!important;line-height:1.2}.area-card .area-stats{margin-top:8px!important;gap:7px;flex-wrap:wrap}.area-card .area-energy{margin-top:7px!important;gap:6px!important;flex-wrap:nowrap!important}
      .energy-canvas-v2{grid-template-columns:minmax(210px,1fr) minmax(230px,1.15fr) minmax(210px,1fr)!important;grid-template-rows:minmax(150px,1fr) minmax(150px,1fr) auto!important}
      .energy-canvas-v2 .solar-source{grid-column:1!important;grid-row:1!important;align-self:stretch!important}
      .energy-canvas-v2 .grid-source{grid-column:1!important;grid-row:2!important;align-self:stretch!important}
      .energy-canvas-v2 .house-tile{grid-column:2!important;grid-row:1 / span 2!important}
      .energy-canvas-v2 .battery-source{grid-column:3!important;grid-row:1!important;align-self:stretch!important}
      .energy-canvas-v2 .wallbox-source{grid-column:3!important;grid-row:2!important;align-self:stretch!important}
      .energy-canvas-v2 .flow-device-strip{grid-column:1/4!important;grid-row:3!important}
      .energy-canvas-v2 .grid-source,.energy-canvas-v2 .house-tile,.energy-canvas-v2 .battery-source{background:transparent!important}
      .energy-canvas-v2 .grid-source:before,.energy-canvas-v2 .house-tile:before,.energy-canvas-v2 .battery-source:before{content:"";position:absolute;inset:0;z-index:-1;border-radius:inherit;background-size:cover;background-position:center;background-repeat:no-repeat;pointer-events:none}
      .energy-canvas-v2 .grid-source:before{background-image:linear-gradient(90deg,#091521ed 0%,#091521b8 72%,#09152166),url('${assetDirectoryUrl}energy-grid.webp')}
      .energy-canvas-v2 .house-tile:before{background-image:linear-gradient(90deg,#091521e8 0%,#091521b8 75%,#09152166),url('${assetDirectoryUrl}energy-house.webp')}
      .energy-canvas-v2 .battery-source:before{background-image:linear-gradient(90deg,#091521e8 0%,#091521b8 75%,#09152166),url('${assetDirectoryUrl}energy-battery.webp')}
      .energy-canvas-v2 .grid-source.direction-good .flow-source-info>strong,.energy-canvas-v2 .grid-source.direction-good .energy-directions span:nth-child(2) b{color:#39d98a!important}
      .energy-canvas-v2 .grid-source.direction-bad .flow-source-info>strong,.energy-canvas-v2 .grid-source.direction-bad .energy-directions span:nth-child(1) b{color:#ff647c!important}
      .energy-canvas-v2 .battery-source.direction-good .flow-source-info>strong,.energy-canvas-v2 .battery-source.direction-good .energy-directions span:nth-child(1) b{color:#39d98a!important}
      .energy-canvas-v2 .battery-source.direction-bad .flow-source-info>strong,.energy-canvas-v2 .battery-source.direction-bad .energy-directions span:nth-child(2) b{color:#ff647c!important}
      @media(max-width:850px){.energy-canvas-v2{grid-template-columns:1fr!important;grid-template-rows:auto!important}.energy-canvas-v2 .house-tile{grid-column:1!important;grid-row:1!important}.energy-canvas-v2 .solar-source{grid-column:1!important;grid-row:2!important}.energy-canvas-v2 .grid-source{grid-column:1!important;grid-row:3!important}.energy-canvas-v2 .battery-source{grid-column:1!important;grid-row:4!important}.energy-canvas-v2 .wallbox-source{grid-column:1!important;grid-row:5!important}.energy-canvas-v2 .flow-device-strip{grid-column:1!important;grid-row:6!important}}
      .energy-canvas-v2{grid-template-columns:minmax(170px,.92fr) minmax(210px,1.16fr) minmax(170px,.92fr)!important;column-gap:40px!important}
      .energy-canvas-v2>.flow-source{width:min(100%,250px);justify-self:center}
      .energy-canvas-v2>.house-tile{width:min(100%,290px);justify-self:center}
      .energy-canvas-v2>.flow-device-strip{width:min(100%,900px);justify-self:center;z-index:2}
      .energy-canvas-v2 .flow-device{width:100%;max-width:215px;justify-self:center}
      .flow-wires-v2{position:absolute;inset:0;z-index:1;width:100%;height:100%;pointer-events:none;opacity:.95}
      .flow-wires-mobile{display:none}
      .flow-line{fill:none;stroke-width:3.2;stroke-linecap:round;stroke-dasharray:3 12;opacity:.18;vector-effect:non-scaling-stroke}
      .solar-line{stroke:#e8b94f}.grid-line{stroke:#ff5c83}.battery-line{stroke:#69aaff}.wallbox-line{stroke:#35d7ed}
      .flow-line.flow-active{opacity:1;animation:energyDash 1.15s linear infinite;filter:drop-shadow(0 0 4px currentColor)}
      .flow-line.reverse{animation-direction:reverse}.flow-line.flow-idle{opacity:.13;stroke-dasharray:2 11;animation:none}
      @media(max-width:850px){.energy-canvas-v2>.flow-source{width:min(100%,420px)}.energy-canvas-v2>.house-tile{width:min(100%,420px)}.energy-canvas-v2>.flow-device-strip{width:min(100%,420px);grid-template-columns:repeat(2,minmax(0,1fr))}}
      @media(max-width:520px){.energy-canvas-v2>.flow-device-strip{grid-template-columns:1fr}.energy-canvas-v2 .flow-device{max-width:340px}}
      @media(prefers-reduced-motion:reduce){.flow-line.flow-active{animation:none}}
      .energy-canvas-v2{min-height:430px!important;grid-template-rows:minmax(110px,1fr) minmax(110px,1fr) auto!important}
      .energy-canvas-v2>.flow-source{align-self:center!important;min-height:112px;padding:12px;gap:9px}
      .energy-canvas-v2>.house-tile{align-self:center!important;height:max-content;min-height:126px;padding:10px;gap:10px;flex-direction:row!important}
      .energy-canvas-v2 .flow-illustration,.energy-canvas-v2 .house-tile-icon{width:56px;height:56px}
      .energy-canvas-v2 .flow-source-info{gap:4px}
      .energy-canvas-v2 .flow-source-info strong{font-size:22px}
      .energy-canvas-v2 .energy-directions{gap:2px;margin-top:0}
      .energy-canvas-v2 .energy-directions span{font-size:10px}
      .energy-canvas-v2 .house-tile-info{gap:4px}
      .energy-canvas-v2 .house-tile-info strong{font-size:22px}
      .energy-canvas-v2 .house-tile-shares span{padding:3px 6px}
      @media(max-width:850px){.energy-canvas-v2{min-height:0!important;grid-template-rows:auto!important}.energy-canvas-v2>.flow-source{min-height:112px}.energy-canvas-v2>.house-tile{min-height:126px}}
      @media(max-width:520px){.energy-canvas-v2>.flow-source{min-height:96px;padding:9px;gap:7px}.energy-canvas-v2>.house-tile{min-height:110px;padding:9px;gap:8px}.energy-canvas-v2 .flow-illustration,.energy-canvas-v2 .house-tile-icon{width:48px;height:48px}.energy-canvas-v2 .flow-source-info strong,.energy-canvas-v2 .house-tile-info strong{font-size:19px}}
      .energy-device-panel{margin:16px 0 24px;padding:16px;border:1px solid #35d7ed35;border-radius:16px;background:var(--ha-card-background,var(--card-background-color))}
      .energy-distribution-panel{margin:16px 0 24px;padding:18px;border:1px solid rgba(180,218,248,.24);border-radius:20px;background:linear-gradient(145deg,rgba(18,31,47,.88),rgba(6,13,24,.92));box-shadow:0 18px 42px rgba(0,0,0,.32),inset 0 1px rgba(255,255,255,.08);color:#f2f7ff}
      .energy-distribution-head{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-bottom:8px}
      .energy-distribution-head h2{margin:0;color:#f1f7ff;font-size:16px}
      .energy-distribution-head p,.energy-distribution-note{margin:4px 0 0;color:#aab8ca;font-size:11px}
      .energy-distribution-head>small{flex:none;color:#aab8ca;font-size:11px}
      .energy-distribution-chart-scroll{width:100%;overflow:auto hidden;overscroll-behavior-x:contain}
      .energy-distribution-chart{display:block;width:max(100%,960px);max-width:none;height:170px}
      .energy-distribution-chart text{font-family:var(--paper-font-body1_-_font-family,Roboto,Arial,sans-serif);font-size:12px;font-weight:650}
      .energy-distribution-chart .distribution-label,.energy-distribution-chart .distribution-value{fill:#f1f1f2}
      .energy-distribution-chart .distribution-value{font-size:12px;font-weight:650}
      .energy-distribution-chart .distribution-remainder-label{font-size:11px}
      .energy-distribution-empty{margin:0;color:#aab8ca;font-size:12px}
      .energy-distribution-note{margin-top:0}
      .energy-device-panel-head{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:12px}
      .energy-device-panel-head h2{margin:0 0 4px;font-size:16px;color:var(--primary-text-color)}
      .energy-device-panel-head p{margin:0;font-size:12px;color:var(--secondary-text-color)}
      .energy-added-devices{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:9px}
      .energy-added-device{display:flex;align-items:center;gap:10px;min-width:0;padding:11px;border:1px solid #ffffff1a;border-radius:12px;background:#111b2bd9;color:#eaf4ff}
      .energy-added-icon{display:grid;place-items:center;width:34px;height:34px;flex:none;border-radius:10px;background:#35d7ed14;color:#35d7ed}
      .energy-added-name{display:grid;min-width:0;flex:1}
      .energy-added-name strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px}
      .energy-added-values{display:flex;align-items:flex-end;flex-direction:column;gap:4px;flex:none}
      .energy-added-values>b{font-size:12px;color:#35d7ed;white-space:nowrap}
      .energy-daily-badge{display:inline-flex;align-items:center;padding:3px 6px;border:1px solid rgba(53,215,237,.22);border-radius:7px;background:rgba(53,215,237,.08);color:#a7dfe8;font-size:10px;font-weight:650;white-space:nowrap}
      .energy-added-empty{grid-column:1/-1;margin:0;padding:12px;color:var(--secondary-text-color);font-size:12px}
      @media(max-width:700px){.energy-device-panel-head{align-items:center;flex-direction:row}}
      .choice-trigger-icon{width:42px;height:42px;justify-content:center;padding:0;border-color:rgba(129,225,242,.38);border-radius:13px;background:rgba(62,157,184,.14);color:#a5eff7}
      .choice-trigger-icon:hover,.choice-trigger-icon:focus-visible{background:rgba(92,184,207,.24);box-shadow:0 0 18px rgba(111,225,241,.14)}
      .choice-trigger-icon:disabled{opacity:.45}
      .vehicle-card{background:transparent!important;position:relative;isolation:isolate;overflow:hidden}.vehicle-card:before{content:"";position:absolute;inset:0;z-index:-1;border-radius:inherit;background:linear-gradient(90deg,#091521e8,#0915219c),url('${assetDirectoryUrl}vehicle.webp') center/cover no-repeat;pointer-events:none}
      .energy-summary-grid .summary-tile>strong{font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
      .energy-summary{padding:18px;border:1px solid rgba(180,218,248,.22);border-radius:20px;background:linear-gradient(145deg,rgba(18,31,47,.88),rgba(6,13,24,.92));box-shadow:0 18px 42px rgba(0,0,0,.32),inset 0 1px rgba(255,255,255,.08);backdrop-filter:blur(20px) saturate(135%)}
      .energy-summary-head{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:16px}
      .energy-summary-head h2{margin:0;color:#f1f7ff;font-size:18px}
      .energy-summary-head .choice-control{width:min(240px,100%);flex:none}
      .energy-summary-head .choice-trigger{border-color:rgba(195,225,247,.2);background:rgba(224,241,255,.07);color:#eaf5ff}
      .energy-summary-head .choice-trigger:hover,.energy-summary-head .choice-trigger:focus-visible{border-color:rgba(140,232,244,.55);background:rgba(92,184,207,.14)}
      @media(max-width:520px){.energy-summary{padding:14px}.energy-summary-head{align-items:stretch;flex-direction:column}.energy-summary-head .choice-control{width:100%}}
      .energy-scene{border:1px solid rgba(180,218,248,.24);background:radial-gradient(ellipse at 50% 0%,rgba(51,86,117,.34),transparent 58%),linear-gradient(145deg,rgba(18,31,47,.94),rgba(6,13,24,.96));box-shadow:0 22px 60px rgba(0,0,0,.4),inset 0 1px rgba(255,255,255,.08);backdrop-filter:blur(22px) saturate(140%)}
      .energy-scene-head{height:auto;padding:17px 20px 0;color:#d9eaff}.energy-scene-head strong{font-size:15px;letter-spacing:.04em;color:#f1f7ff}
      .energy-canvas-v2 .flow-source,.energy-canvas-v2 .house-tile{border:1px solid rgba(199,226,250,.24);backdrop-filter:blur(18px) saturate(145%);box-shadow:0 14px 36px rgba(0,0,0,.34),inset 0 1px rgba(255,255,255,.14);color:#f3f8ff}
      .energy-canvas-v2 .flow-source{background:linear-gradient(135deg,rgba(22,39,57,.76),rgba(8,17,29,.72)),url('${assetDirectoryUrl}energy-solar.webp') center/cover no-repeat!important}
      .energy-canvas-v2 .grid-source{background-image:linear-gradient(135deg,rgba(22,39,57,.76),rgba(8,17,29,.72)),url('${assetDirectoryUrl}energy-grid.webp')!important;background-size:cover!important;background-position:center!important}
      .energy-canvas-v2 .battery-source{background-image:linear-gradient(135deg,rgba(22,39,57,.76),rgba(8,17,29,.72)),url('${assetDirectoryUrl}energy-battery.webp')!important;background-size:cover!important;background-position:center!important}
      .energy-canvas-v2 .wallbox-source{background-image:linear-gradient(135deg,rgba(22,39,57,.76),rgba(8,17,29,.72)),url('${assetDirectoryUrl}energy-wallbox.webp')!important;background-size:cover!important;background-position:center!important}
      .energy-canvas-v2 .solar-source:before{display:none}
      .energy-canvas-v2 .house-tile{background:linear-gradient(135deg,rgba(20,39,57,.78),rgba(8,17,29,.76)),url('${assetDirectoryUrl}energy-house.webp') center/cover no-repeat!important}
      .energy-summary-grid .summary-tile{border:1px solid rgba(190,222,247,.22);background:linear-gradient(145deg,rgba(27,45,64,.72),rgba(9,18,31,.78));box-shadow:0 12px 30px rgba(0,0,0,.28),inset 0 1px rgba(255,255,255,.1);backdrop-filter:blur(16px) saturate(135%);color:#f2f7ff}
      .energy-summary-grid .summary-tile>span{display:grid;place-items:center;width:38px;height:38px;border:1px solid rgba(123,216,239,.22);border-radius:12px;background:rgba(68,178,204,.12);color:#8ce8f4}
      .energy-summary-grid .summary-tile small{color:#b8cbe0}.energy-summary-grid .summary-tile strong{color:#a7eff7}
      .vehicle-card{border:1px solid rgba(194,224,247,.28);border-radius:20px;background:rgba(13,25,40,.44)!important;box-shadow:0 18px 42px rgba(0,0,0,.38),inset 0 1px rgba(255,255,255,.14);backdrop-filter:blur(18px) saturate(140%)}
      .vehicle-card:before{background:linear-gradient(135deg,rgba(8,19,32,.68),rgba(7,14,25,.58)),url('${assetDirectoryUrl}vehicle.webp') center/cover no-repeat}
      .vehicle-card:after{content:"";position:absolute;inset:0;z-index:0;border-radius:inherit;background:linear-gradient(135deg,rgba(255,255,255,.09),transparent 46%,rgba(95,180,220,.08));pointer-events:none}
      .vehicle-card>*{position:relative;z-index:1}.vehicle-card header{color:#a9eff7}.vehicle-card h2{color:#f3f8ff}
      .vehicle-metrics span{border:1px solid rgba(205,228,248,.15);background:rgba(220,238,255,.09);backdrop-filter:blur(10px)}
      .vehicle-details{border-color:rgba(129,225,242,.38);background:rgba(62,157,184,.14);color:#a5eff7}
      .vehicle-toolbar{align-items:center;justify-content:flex-end;margin:0 0 18px}.vehicle-toolbar .choice-control{width:auto;min-width:0}
      .area-card{border:1px solid rgba(194,224,247,.28)!important;border-radius:20px!important;background-color:rgba(13,25,40,.4)!important;box-shadow:0 18px 42px rgba(0,0,0,.36),inset 0 1px rgba(255,255,255,.14)!important;backdrop-filter:blur(16px) saturate(140%)}
      .area-card:before{filter:blur(1px) saturate(120%)}
      .area-card-shade{background:linear-gradient(135deg,rgba(8,19,32,.42),rgba(7,14,25,.32) 48%,rgba(7,14,25,.68));backdrop-filter:blur(7px) saturate(125%)}
      .area-card .area-stats span{border:1px solid rgba(205,228,248,.18);border-radius:11px;background:rgba(220,238,255,.1);backdrop-filter:blur(10px)}
      .area-card .area-energy span{padding:5px 8px;border:1px solid rgba(205,228,248,.16);border-radius:10px;background:rgba(220,238,255,.09);backdrop-filter:blur(10px)}
      .overview-mini{border:1px solid rgba(194,224,247,.26)!important;border-radius:17px!important;background-color:rgba(13,25,40,.42)!important;box-shadow:0 14px 34px rgba(0,0,0,.3),inset 0 1px rgba(255,255,255,.12)!important;backdrop-filter:blur(16px) saturate(140%)}
      .overview-mini:after{background:linear-gradient(135deg,rgba(8,19,32,.58),rgba(7,14,25,.38) 58%,rgba(70,142,176,.1));backdrop-filter:blur(7px) saturate(130%)}
      .overview-mini .mini-icon{border:1px solid rgba(205,228,248,.18);background:rgba(220,238,255,.12)!important;box-shadow:inset 0 1px rgba(255,255,255,.12)}
      .energy-device-panel{border:1px solid rgba(180,218,248,.24);border-radius:20px;background:linear-gradient(145deg,rgba(18,31,47,.88),rgba(6,13,24,.92));box-shadow:0 18px 42px rgba(0,0,0,.32),inset 0 1px rgba(255,255,255,.08);backdrop-filter:blur(20px) saturate(135%)}
      .energy-device-panel-head h2{color:#f1f7ff}.energy-device-panel-head p{color:#b8cbe0}
      .energy-added-device{border:1px solid rgba(190,222,247,.18);background:linear-gradient(145deg,rgba(27,45,64,.7),rgba(9,18,31,.76));box-shadow:inset 0 1px rgba(255,255,255,.08);backdrop-filter:blur(12px) saturate(130%)}
      .energy-added-icon{border:1px solid rgba(123,216,239,.2);background:rgba(68,178,204,.12)}
      .flow-source[data-entity],.house-tile[data-entity],.summary-tile[data-entity],.energy-added-device[data-entity],.energy-stat[data-entity],.popup-device[data-entity],.popup-list-row[data-entity],.vehicle-card[data-entity],.vehicle-metrics [data-entity]{cursor:pointer}
      .flow-source[data-entity]:hover,.house-tile[data-entity]:hover,.summary-tile[data-entity]:hover,.energy-added-device[data-entity]:hover,.energy-stat[data-entity]:hover,.popup-device[data-entity]:hover,.popup-list-row[data-entity]:hover,.vehicle-card[data-entity]:hover,.vehicle-metrics [data-entity]:hover{border-color:rgba(140,232,244,.58)}
      .area-card,.overview-mini,.stat,.entity-card,.settings-card,.settings-tabs,.energy-scene,.flow-source,.house-tile,.flow-device,.energy-device-panel,.energy-added-device,.energy-summary,.summary-tile,.energy-stat,.energy-node,.energy-hub,.room-pv-flow,.popup-device,.contact-device,.vehicle-card,.vehicle-metrics span{border-color:rgba(39,215,237,.58)!important}
      .energy-canvas-v2 .solar-source.solar-producing{border-color:#f3c84b!important;box-shadow:0 0 22px rgba(243,200,75,.38),inset 0 1px rgba(255,255,255,.16)!important}
      .energy-canvas-v2 .grid-source.direction-good{border-color:#39d98a!important}
      .energy-canvas-v2 .grid-source.direction-bad{border-color:#ff647c!important}
      .energy-canvas-v2 .house-tile.energy-surplus{border-color:#39d98a!important}
      .energy-canvas-v2 .house-tile.energy-deficit{border-color:#ff647c!important}
      .energy-canvas-v2 .battery-source.direction-good{border-color:#39d98a!important}
      .energy-canvas-v2 .battery-source.direction-bad{border-color:#ff647c!important}
      .energy-canvas-v2 .wallbox-source.wallbox-charging{border-color:#ff647c!important}
      .overview-mini-grid{grid-template-columns:repeat(4,minmax(0,1fr))!important}
      @media(max-width:700px){.overview-mini{min-height:90px;flex-direction:column;align-items:flex-start;gap:5px;padding:8px}.overview-mini .mini-icon{width:28px;height:28px}.overview-mini>span:nth-child(2){min-width:0;width:100%}.overview-mini small{font-size:9px}.overview-mini strong{font-size:12px;line-height:1.2;overflow-wrap:anywhere}.overview-mini em{display:block;font-size:9px;line-height:1.2}.overview-mini .mini-chevron{display:none}}
      @media(max-width:520px){.overview-mini-grid{gap:6px!important}}
      .room-modal,.overview-modal,.header-popup,.choice-dialog{width:min(900px,100%);max-width:900px}
      .header-popup{min-width:0}
      .energy-added-device{position:relative;overflow:hidden;border-color:rgba(107,218,237,.38)!important;background:linear-gradient(125deg,rgba(26,79,98,.72),rgba(10,25,40,.92));box-shadow:inset 3px 0 rgba(77,215,237,.72),0 8px 20px rgba(0,0,0,.22);transition:transform .18s ease,box-shadow .18s ease}
      .energy-added-device:hover{transform:translateY(-2px);box-shadow:inset 3px 0 rgba(77,215,237,.9),0 12px 24px rgba(0,0,0,.3),0 0 18px rgba(77,215,237,.1)}
      .energy-added-icon{border-color:rgba(111,225,241,.34);background:linear-gradient(145deg,rgba(66,185,208,.26),rgba(29,91,117,.3));box-shadow:inset 0 1px rgba(255,255,255,.16),0 4px 12px rgba(21,141,166,.14)}
      .energy-added-device>b{padding:5px 8px;border:1px solid rgba(113,225,241,.2);border-radius:8px;background:rgba(54,168,190,.13);color:#a7eff7}
      .energy-summary-grid .summary-tile{position:relative;overflow:hidden;border-color:rgba(124,211,233,.3)!important;background:linear-gradient(145deg,rgba(35,81,101,.62),rgba(12,29,45,.92));box-shadow:0 10px 24px rgba(0,0,0,.25),inset 0 1px rgba(255,255,255,.14);transition:transform .18s ease,box-shadow .18s ease}
      .energy-summary-grid .summary-tile:before{content:"";position:absolute;top:0;left:16px;right:16px;height:2px;border-radius:0 0 3px 3px;background:linear-gradient(90deg,transparent,rgba(113,226,242,.85),transparent)}
      .energy-summary-grid .summary-tile:hover{transform:translateY(-2px);box-shadow:0 14px 28px rgba(0,0,0,.32),inset 0 1px rgba(255,255,255,.18),0 0 18px rgba(77,215,237,.1)}
      .energy-summary-grid .summary-tile>span{border-color:rgba(124,225,239,.34);background:linear-gradient(145deg,rgba(60,175,197,.24),rgba(28,78,101,.34));box-shadow:inset 0 1px rgba(255,255,255,.16),0 5px 14px rgba(21,141,166,.16)}
      .vehicle-metrics span{position:relative;overflow:hidden;gap:6px;padding:12px 11px;border:1px solid rgba(122,207,231,.28)!important;border-radius:12px;background:linear-gradient(145deg,rgba(32,79,101,.56),rgba(10,26,42,.86));box-shadow:inset 0 1px rgba(255,255,255,.12),0 6px 16px rgba(0,0,0,.22);transition:transform .18s ease,box-shadow .18s ease}
      .vehicle-metrics span:before{content:"";position:absolute;top:0;left:10px;right:10px;height:2px;border-radius:0 0 3px 3px;background:linear-gradient(90deg,transparent,rgba(120,224,239,.82),transparent)}
      .vehicle-metrics span:hover{transform:translateY(-2px);box-shadow:inset 0 1px rgba(255,255,255,.16),0 10px 20px rgba(0,0,0,.3),0 0 16px rgba(77,215,237,.09)}
      .vehicle-metrics small{font-size:9px;letter-spacing:.06em;text-transform:uppercase;color:#b9d6e5}
      .vehicle-metrics b{font-variant-numeric:tabular-nums;color:#f1fbff}
      .hide-room-groups{display:grid;gap:10px;margin:16px 0}
      .hide-room-group{overflow:hidden;border:1px solid rgba(123,216,239,.2);border-radius:13px;background:rgba(9,21,34,.45)}
      .hide-room-head{padding:0;border-bottom:1px solid rgba(123,216,239,.12);background:linear-gradient(100deg,rgba(49,121,145,.2),rgba(14,32,49,.24))}
      .hide-room-toggle{display:flex;align-items:center;gap:10px;width:100%;padding:12px 14px;border:0;background:transparent;color:#eaf4ff;text-align:left;cursor:pointer}
      .hide-room-toggle ha-icon{flex:none;color:#77ddec}
      .hide-room-toggle>span{display:grid;gap:3px;min-width:0}
      .hide-room-toggle strong{font-size:14px}
      .hide-room-toggle small{color:#abc2d4;font-size:11px}
      .hide-room-content{padding:0 12px 12px}
      .hide-room-group.collapsed .hide-room-content{display:none}
      .hide-room-content>.hide-group:first-child{margin-top:0}
      .hide-standalone-group{margin-top:12px}
      .hide-standalone-group h4{margin:0;padding:10px 0 2px;color:#b8cfe0;font-size:12px}
      .hide-room-empty{margin:0;padding:14px 2px;color:#abc2d4;font-size:12px}
      @media(max-width:520px){.hide-room-toggle{padding:11px 10px}.hide-room-content{padding:0 8px 8px}.hide-device-check{white-space:normal}}
      .overview-main-widget{margin:0 0 20px;padding:18px;border:1px solid rgba(125,205,230,.24);border-radius:20px;background:linear-gradient(145deg,rgba(17,35,53,.9),rgba(7,15,27,.94));box-shadow:0 18px 42px rgba(0,0,0,.3),inset 0 1px rgba(255,255,255,.08);backdrop-filter:blur(18px) saturate(135%)}
      .overview-main-head{display:flex;align-items:center;margin-bottom:16px;padding-bottom:12px;border-bottom:1px solid rgba(140,210,231,.16)}
      .overview-main-head h2{margin:0;color:#f1f7ff;font-size:17px;letter-spacing:.02em}
      .overview-main-widget .overview-mini-grid{margin:0}
      .overview-main-widget .area-grid{margin:0}
      @media(max-width:520px){.overview-main-widget{padding:14px;border-radius:16px}.overview-main-head{margin-bottom:12px}}
      .energy-canvas-v2{min-height:390px!important;grid-template-rows:minmax(100px,1fr) minmax(100px,1fr) auto!important}
      .energy-canvas-v2>.flow-source{min-height:104px}
      .energy-canvas-v2>.house-tile{min-height:116px}
      @media(max-width:850px){.energy-canvas-v2{min-height:0!important;grid-template-rows:auto!important}.energy-canvas-v2>.flow-source{min-height:104px}.energy-canvas-v2>.house-tile{min-height:116px}}
      @media(max-width:520px){.energy-canvas-v2>.flow-source{min-height:88px;padding:8px}.energy-canvas-v2>.house-tile{min-height:100px;padding:8px}}
      .overview-main-widget,.energy-scene,.energy-device-panel,.energy-summary,.vehicle-card{border-color:transparent!important}
      .energy-scene-head,.energy-device-panel-head,.energy-summary-head{padding-bottom:12px;border-bottom:1px solid rgba(140,210,231,.16)}
      .energy-scene-head{margin-bottom:12px}
      .overview-mini,.area-card{position:relative;isolation:isolate;overflow:hidden;border:1px solid rgba(107,218,237,.38)!important;border-radius:12px!important;background:linear-gradient(125deg,rgba(26,79,98,.72),rgba(10,25,40,.92))!important;background-image:none!important;box-shadow:inset 3px 0 rgba(77,215,237,.72),0 8px 20px rgba(0,0,0,.22)!important;backdrop-filter:blur(12px) saturate(130%);transition:transform .18s ease,box-shadow .18s ease}
      .overview-mini:before,.overview-mini:after{display:none!important}
      .overview-mini:hover,.area-card:hover{transform:translateY(-2px);border-color:rgba(107,218,237,.38)!important;box-shadow:inset 3px 0 rgba(77,215,237,.9),0 12px 24px rgba(0,0,0,.3),0 0 18px rgba(77,215,237,.1)!important}
      .overview-mini:hover:before{transform:none}
      .overview-mini>*,.area-card-content{position:relative;z-index:1}
      :host{--shp-glass-surface:rgba(5,6,8,.7);--shp-glass-border:rgba(255,255,255,.13);--shp-glass-highlight:rgba(255,255,255,.07)}
      .overview-main-widget,.energy-scene,.energy-device-panel,.energy-summary{margin:0 0 14px!important;padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;backdrop-filter:none!important;overflow:visible!important}
      .overview-main-head,.energy-scene-head,.energy-device-panel-head,.energy-summary-head{margin:0 0 10px!important;padding:0 0 8px!important;border-bottom:1px solid rgba(255,255,255,.1)!important}
      .overview-main-head h2,.energy-scene-head strong,.energy-device-panel-head h2,.energy-summary-head h2{color:#f2f2f3!important;font-size:15px!important;letter-spacing:0}
      .vehicle-card{margin:0;padding:0 0 12px!important;border:0!important;border-bottom:1px solid rgba(255,255,255,.1)!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;backdrop-filter:none!important;overflow:visible!important}
      .vehicle-card:before,.vehicle-card:after,.vehicle-card-shade{display:none!important}
      .overview-mini,.area-card,.entity-card,.stat,.flow-source,.house-tile,.flow-device,.energy-added-device,.summary-tile,.energy-stat,.energy-node,.energy-hub,.room-pv-flow,.popup-device,.contact-device,.vehicle-metrics span,.settings-card,.settings-tabs{border:1px solid var(--shp-glass-border)!important;border-radius:13px!important;background:var(--shp-glass-surface)!important;box-shadow:inset 0 1px var(--shp-glass-highlight),0 6px 18px rgba(0,0,0,.24)!important;backdrop-filter:blur(14px) saturate(110%);color:#f1f1f2}
      .energy-canvas-v2 .flow-source,.energy-canvas-v2 .house-tile{background:var(--shp-glass-surface)!important;background-image:none!important}
      .overview-mini,.area-card{min-height:76px!important;padding:10px 12px!important}
      .area-card-content{height:auto;min-height:0!important;justify-content:flex-start}
      .overview-mini .mini-icon,.energy-added-icon,.energy-summary-grid .summary-tile>span{border:1px solid rgba(255,255,255,.12)!important;background:rgba(255,255,255,.06)!important;color:#e8e8e9!important;box-shadow:none!important}
      .area-card .area-title{font-size:15px!important;text-shadow:none!important}
      .area-card .area-stats,.area-card .area-count,.overview-mini small,.overview-mini em,.energy-added-empty,.energy-device-panel-head p,.energy-summary-grid .summary-tile small{color:rgba(255,255,255,.68)!important}
      .overview-mini strong,.area-card .area-title,.energy-added-name strong,.energy-added-device,.energy-added-device>b,.energy-summary-grid .summary-tile strong,.vehicle-metrics b{color:#f1f1f2!important}
      .area-card .area-stats span,.area-card .area-energy span,.vehicle-metrics span,.energy-added-device>b{border-color:rgba(255,255,255,.11)!important;background:rgba(255,255,255,.045)!important}
      .energy-added-device:hover,.energy-summary-grid .summary-tile:hover,.vehicle-metrics span:hover{transform:translateY(-1px);border-color:rgba(255,255,255,.22)!important;box-shadow:inset 0 1px rgba(255,255,255,.09),0 9px 22px rgba(0,0,0,.32)!important}
      .overview-mini:hover,.area-card:hover,.entity-card:hover{transform:translateY(-1px);border-color:rgba(255,255,255,.22)!important;box-shadow:inset 0 1px rgba(255,255,255,.09),0 9px 22px rgba(0,0,0,.32)!important}
      .overview-mini.is-warning{border-color:rgba(248,113,113,.7)!important}
      .overview-mini.is-on .mini-icon{color:var(--state-active-color,var(--primary-color))!important;background:color-mix(in srgb,var(--state-active-color,var(--primary-color)) 16%,transparent)!important;border-color:color-mix(in srgb,var(--state-active-color,var(--primary-color)) 42%,transparent)!important;box-shadow:0 0 14px color-mix(in srgb,var(--state-active-color,var(--primary-color)) 22%,transparent)!important}
      .energy-canvas-v2{min-height:0!important;grid-template-rows:minmax(78px,auto) minmax(78px,auto) auto!important;gap:10px!important;padding:8px!important}
      .energy-canvas-v2>.flow-source,.energy-canvas-v2>.house-tile{min-height:78px!important;padding:9px!important;gap:8px!important}
      .energy-canvas-v2 .flow-illustration,.energy-canvas-v2 .house-tile-icon{width:42px!important;height:42px!important}
      .energy-canvas-v2 .flow-source-info strong,.energy-canvas-v2 .house-tile-info strong{font-size:19px!important}
      .overview-mini-grid,.area-grid,.entity-grid,.energy-added-devices,.energy-summary-grid,.vehicle-grid{gap:8px!important}
      .overview-mini-grid{margin:0 0 12px!important}
      .energy-added-device{padding:9px!important}
      .energy-summary-grid .summary-tile{padding:11px!important}
      .entity-card{padding:10px!important}
      .area-grid .area-card{min-height:108px!important}
      .energy-summary-grid .summary-tile:before,.vehicle-metrics span:before{display:none!important}
      .energy-added-icon,.energy-summary-grid .summary-tile>span,.vehicle-card header,.vehicle-card h2,.vehicle-card header>span{color:#e8e8e9!important}
      .vehicle-remove,.vehicle-details{border-color:rgba(255,255,255,.14)!important;background:rgba(255,255,255,.06)!important;color:#e8e8e9!important}
      .settings-tabs{padding:4px!important}
      .toggle-switch:disabled,.quick-action:disabled{opacity:.42;cursor:not-allowed;filter:grayscale(1)}
      .room-modal-backdrop{align-items:flex-start!important;padding:24px 22px!important}
      .room-modal{max-height:min(88%,calc(100% - 48px))!important}
      @media(max-width:700px){.room-modal-backdrop{padding:24px 8px 8px!important}.room-modal{max-height:calc(100% - 32px)!important}}
      .room-device-list-toggle{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;padding:0 0 10px;border:0;background:transparent;color:#eaf4ff;text-align:left;font:inherit;cursor:pointer}
      .room-device-list-toggle>span{display:flex;align-items:baseline;gap:9px;min-width:0;font-size:14px;font-weight:650}
      .room-device-list-toggle small{color:#abc2d4;font-size:11px;font-weight:400}
      .room-device-list-toggle ha-icon{flex:none;color:#77ddec}
      .popup-list-row.is-hidden{opacity:.62}
      .room-device-visibility{display:inline-flex;align-items:center;gap:5px;padding:6px 8px;border:1px solid rgba(123,216,239,.28);border-radius:8px;background:rgba(22,52,70,.7);color:#9ce7f1;font:inherit;font-size:11px;white-space:nowrap;cursor:pointer}
      .room-device-visibility:hover{border-color:#77ddec;background:rgba(39,112,134,.35)}
      @media(max-width:850px){.energy-canvas-v2{grid-template-rows:repeat(6,auto)!important}.energy-canvas-v2>.flow-source,.energy-canvas-v2>.house-tile{min-height:78px!important}}
      .energy-scene,.energy-device-panel,.energy-summary{margin-bottom:6px!important}
      .energy-scene-head,.energy-device-panel-head,.energy-summary-head{margin-bottom:6px!important;padding-bottom:5px!important}
      .energy-canvas-v2{grid-template-rows:minmax(66px,auto) minmax(66px,auto) auto!important;gap:6px!important;padding:4px!important}
      .energy-canvas-v2>.flow-source,.energy-canvas-v2>.house-tile{min-height:66px!important;padding:7px!important;gap:6px!important}
      .energy-canvas-v2 .flow-illustration,.energy-canvas-v2 .house-tile-icon{width:36px!important;height:36px!important}
      .energy-canvas-v2 .flow-source-info{gap:3px!important}
      .energy-canvas-v2 .flow-source-info strong,.energy-canvas-v2 .house-tile-info strong{font-size:18px!important}
      .energy-canvas-v2 .energy-directions{gap:0!important;margin-top:0!important}
      .energy-canvas-v2 .energy-directions span{gap:6px;font-size:9px;line-height:1.1}
      .energy-canvas-v2 .house-tile-info{gap:3px!important}
      .energy-canvas-v2 .house-tile-shares span{padding:2px 5px}
      .energy-canvas-v2 .flow-device-strip,.energy-added-devices,.energy-summary-grid{gap:6px!important}
      .energy-canvas-v2 .flow-device{padding:7px!important}
      @media(max-width:850px){.energy-canvas-v2{grid-template-rows:repeat(6,auto)!important}.energy-canvas-v2>.flow-source,.energy-canvas-v2>.house-tile{min-height:66px!important}}
      .energy-canvas-v2{grid-template-columns:minmax(185px,.95fr) minmax(240px,1.1fr) minmax(185px,.95fr)!important;column-gap:30px!important}
      .energy-canvas-v2>.flow-source{width:min(100%,290px)!important}.energy-canvas-v2>.house-tile{width:min(100%,330px)!important}
      .energy-canvas-v2>.flow-source,.energy-canvas-v2>.house-tile{display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:flex-start!important;gap:8px!important;padding:8px 10px 8px 8px!important}
      .energy-canvas-v2 .flow-illustration,.energy-canvas-v2 .house-tile-icon{display:grid!important;place-items:center!important;width:38px!important;height:38px!important;flex:0 0 38px!important;margin:0!important;border:1px solid rgba(255,255,255,.12)!important;border-radius:11px!important;background:rgba(255,255,255,.06)!important;color:rgba(255,255,255,.88)!important;box-shadow:none!important}
      .energy-canvas-v2 .flow-illustration ha-icon,.energy-canvas-v2 .house-tile-icon ha-icon{--mdc-icon-size:28px!important}
      .energy-canvas-v2 .flow-source-info,.energy-canvas-v2 .house-tile-info{flex:1;min-width:0}
      @media(max-width:850px){.energy-canvas-v2{grid-template-columns:1fr!important;column-gap:6px!important}.energy-canvas-v2>.flow-source{width:min(100%,460px)!important}.energy-canvas-v2>.house-tile{width:min(100%,460px)!important}}
      /* Version 3.1.2: besser lesbare Leistungswerte im Energiefluss */
      .energy-canvas-v2 .flow-source-info>strong,.energy-canvas-v2 .house-tile-info>strong{font-size:22px!important;line-height:1.15!important}
      @media(max-width:520px){.energy-canvas-v2 .flow-source-info>strong,.energy-canvas-v2 .house-tile-info>strong{font-size:20px!important}}
      :host(:fullscreen){display:block;width:100vw;height:100vh;height:100dvh;background:var(--primary-background-color)}
      :host(:fullscreen) .app{height:100%;min-height:100%;border:0;border-radius:0}
      :host(:fullscreen) .body{flex:1;min-height:0}
      :host(:fullscreen) .main{min-height:0;overflow:auto}
      :host(:fullscreen) .sidebar{overflow-y:auto}
      .energy-added-device,.overview-mini,.area-card,.vehicle-card,.entity-card{border-color:rgba(124,211,233,.3)!important}
      .vehicle-card{border:0!important}
      .area-card .area-energy [data-room-daily-consumption]{padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;backdrop-filter:none!important}.area-card .area-energy>.area-temperature-badge{flex:none;padding:4px 7px!important;font-size:10px!important}.area-card .area-energy>span{flex:none}
      .sidebar-collapse-toggle{margin-bottom:8px;border-bottom:1px solid var(--divider-color);border-radius:0 0 10px 10px}
      @media(min-width:851px){.app.sidebar-collapsed .body{grid-template-columns:72px minmax(0,1fr)!important}.app.sidebar-collapsed .sidebar{padding-right:7px!important;padding-left:7px!important}.app.sidebar-collapsed .nav{justify-content:center!important;padding-right:6px!important;padding-left:6px!important}.app.sidebar-collapsed .nav span,.app.sidebar-collapsed .nav small,.app.sidebar-collapsed .nav-label{display:none!important}}
      @media(max-width:850px){.sidebar-collapse-toggle{display:none!important}}
      .area-device-icons{display:flex;align-items:center;gap:9px;margin-bottom:8px}
      .area-device-indicator{display:inline-flex;align-items:center;gap:5px}
      .area-device-indicator .entity-icon{display:grid;place-items:center;color:#e8e8e9}
      .area-device-indicator.is-on .entity-icon{color:var(--state-active-color,#35d7ef);filter:drop-shadow(0 0 5px currentColor)}
      .area-device-indicator.room-contact-indicator.is-open .entity-icon{color:#ffd54a;filter:drop-shadow(0 0 5px #ffd54a) drop-shadow(0 0 10px #ffbf00)}
      .area-temperature-badge{display:inline-flex;align-items:center;gap:4px;padding:4px 8px;border:1px solid rgba(255,213,74,.42);border-radius:999px;background:rgba(15,24,36,.72);color:#fff2bf;font-size:11px;font-weight:700;line-height:1.2;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,.18)}
      .area-temperature-badge ha-icon{--mdc-icon-size:14px;color:#ffd54a}
      .area-temperature-badge[hidden],.room-contact-indicator[hidden]{display:none!important}
      .room-title-input{width:min(280px,48%)!important;height:auto!important;padding:8px 10px;border:1px solid var(--divider-color);border-radius:8px;background:rgba(255,255,255,.06);color:var(--primary-text-color);font:inherit}
      .energy-additional-setting>span{flex:1;min-width:120px}
      .energy-additional-setting>.room-title-input{width:min(220px,32%)!important;flex:none}
      .energy-display-check{display:flex;align-items:center;gap:6px;flex:none;color:var(--secondary-text-color);font-size:12px}
      .energy-display-check input{flex:none}
      .energy-distribution-selection-actions{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;color:var(--secondary-text-color);font-size:12px}
      .energy-distribution-selection-actions>span{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
      .energy-distribution-selection-list{max-height:320px;overflow:auto;border-top:1px solid var(--divider-color)}
      .energy-distribution-setting{padding:9px 2px}
      .energy-distribution-setting>span{min-width:0;overflow-wrap:anywhere}
      .energy-added-icon.is-active{color:#ffd54f!important;background:rgba(255,213,79,.16)!important;border-color:rgba(255,213,79,.52)!important;box-shadow:0 0 12px rgba(255,213,79,.2)!important}
      .energy-art-image{display:block;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 2px 6px rgba(0,0,0,.24))}
      .battery-charge{display:flex;flex:none;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-width:66px;padding:7px 6px;border:1px solid rgba(151,203,255,.25);border-radius:10px;background:rgba(43,91,145,.2);text-align:center}
      .battery-charge small{color:#a8c9ef;font-size:8px;font-weight:700;letter-spacing:.7px;white-space:nowrap}
      .battery-charge strong{color:#c3e4ff;font-size:19px;line-height:1.1;white-space:nowrap}
      .battery-charge-meter{width:100%;height:3px;overflow:hidden;border-radius:4px;background:rgba(174,209,255,.2)}
      .battery-charge-meter i{display:block;width:var(--battery-fill,0%);height:100%;border-radius:inherit;background:linear-gradient(90deg,#4f97f6,#91dfff);transition:width .25s ease}
      @media(max-width:520px){.battery-charge{min-width:57px;padding:5px 4px}.battery-charge strong{font-size:16px}.battery-charge small{font-size:7px}}
      .room-popup-actions{display:flex;align-items:center;gap:8px;flex:none}
      .room-widget-order-toggle{display:inline-flex;align-items:center;gap:6px;padding:8px 10px;border:1px solid rgba(123,216,239,.28);border-radius:9px;background:rgba(22,52,70,.7);color:#9ce7f1;font:inherit;font-size:12px;cursor:pointer}
      .room-widget-order-toggle.active{border-color:#77ddec;background:rgba(39,112,134,.35)}
      .room-widget-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}
      .room-widget-head>h3{margin:0}
      .room-widget-head>.room-device-list-toggle{flex:1;min-width:0;width:auto;margin:0;padding:0}
      .room-widget-move{display:flex;gap:5px;flex:none}
      .room-widget-move button{display:grid;place-items:center;width:30px;height:30px;padding:0;border:1px solid rgba(123,216,239,.28);border-radius:8px;background:rgba(22,52,70,.7);color:#9ce7f1;cursor:pointer}
      .room-widget-move button:disabled{opacity:.38;cursor:not-allowed}
      .room-camera-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}
      .room-camera-card{min-width:0;overflow:hidden;border:1px solid rgba(123,216,239,.22);border-radius:13px;background:rgba(8,20,32,.48)}
      .room-camera-preview{display:grid;place-items:center;aspect-ratio:16/9;overflow:hidden;background:rgba(0,0,0,.24)}
      .room-camera-preview img{display:block;width:100%;height:100%;object-fit:cover}
      .room-camera-unavailable{display:flex;flex-direction:column;align-items:center;gap:8px;padding:18px;color:#aab8ca;font-size:12px;text-align:center}
      .room-camera-info{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 10px}
      .room-camera-info strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px}
      @media(max-width:520px){.room-camera-grid{grid-template-columns:1fr}.room-widget-order-toggle span{display:none}.room-widget-order-toggle{padding:8px}}
      @media(max-width:520px){.energy-additional-setting{align-items:flex-start;flex-wrap:wrap}.energy-additional-setting>span{flex-basis:100%}.energy-additional-setting>.room-title-input{width:calc(100% - 92px)!important}}
      /* Frosted Black Glass – globaler Dashboard-Hintergrund */
      .app{
        --primary-text-color:#edf4ff;
        --secondary-text-color:#aab8ca;
        --ha-card-background:rgba(13,17,26,.68);
        --card-background-color:rgba(13,17,26,.68);
        --secondary-background-color:rgba(255,255,255,.055);
        --primary-background-color:rgba(7,10,17,.48);
        --divider-color:rgba(255,255,255,.13);
        color:#edf4ff;
        background:
          radial-gradient(ellipse at 12% 0%,rgba(38,116,145,.30) 0%,transparent 42%),
          radial-gradient(ellipse at 92% 18%,rgba(92,62,140,.24) 0%,transparent 38%),
          radial-gradient(ellipse at 55% 100%,rgba(22,76,103,.20) 0%,transparent 46%),
          linear-gradient(135deg,#090b10 0%,#11141d 48%,#080b12 100%)!important;
        border:1px solid rgba(255,255,255,.16);
        box-shadow:0 24px 70px rgba(0,0,0,.42),inset 0 1px 0 rgba(255,255,255,.08);
        -webkit-backdrop-filter:blur(24px) saturate(145%);
        backdrop-filter:blur(24px) saturate(145%);
      }
      .app .topbar,.app .sidebar,.app .version-footer{
        background:linear-gradient(135deg,rgba(8,11,18,.78),rgba(17,21,31,.66))!important;
        -webkit-backdrop-filter:blur(22px) saturate(140%);
        backdrop-filter:blur(22px) saturate(140%);
        border-color:rgba(255,255,255,.12)!important;
      }
      .app .body,.app .main{background:transparent!important}
      .app .overview-mini,.app .stat,.app .entity-card,.app .settings-card,
      .app .energy-stat,.app .vehicle-card,.app .popup-device,.app .room-modal,
      .app .header-popup{
        background:linear-gradient(145deg,rgba(24,29,41,.78),rgba(9,13,21,.72))!important;
        border-color:rgba(255,255,255,.14)!important;
        box-shadow:0 12px 30px rgba(0,0,0,.18),inset 0 1px 0 rgba(255,255,255,.045);
        -webkit-backdrop-filter:blur(18px) saturate(135%);
        backdrop-filter:blur(18px) saturate(135%);
      }
      .app .nav:hover,.app .nav.selected{
        background:linear-gradient(100deg,rgba(39,215,237,.18),rgba(39,215,237,.055))!important;
      }
      .app .nav-label,.app .version-footer{color:#9eafc4}
      .app .page-title h1,.app .section-head h2{color:#f1f6ff}
      @media(prefers-reduced-transparency:reduce){
        .app,.app .topbar,.app .sidebar,.app .version-footer,
        .app .overview-mini,.app .stat,.app .entity-card,.app .settings-card,
        .app .energy-stat,.app .popup-device,.app .room-modal,.app .header-popup{
          -webkit-backdrop-filter:none!important;backdrop-filter:none!important;
        }
      }
      .app .energy-canvas-v2 .solar-source{
        background-image:linear-gradient(135deg,rgba(7,15,27,.55),rgba(7,15,27,.80)),var(--solar-widget-background)!important;
        background-size:cover!important;background-position:center!important;
      }
      .app .energy-canvas-v2 .wallbox-source{
        background-image:linear-gradient(135deg,rgba(7,15,27,.55),rgba(7,15,27,.80)),var(--wallbox-widget-background)!important;
        background-size:cover!important;background-position:center!important;
      }
      .app .vehicle-card{
        background-image:none!important;background-color:var(--shp-glass-surface)!important;
      }
      .app .vehicle-card:before,.app .vehicle-card:after,.app .vehicle-card-shade{display:none!important}
      /* Reduce expensive glass compositing on small/mobile displays. */
      @media(max-width:700px){
        .app .energy-summary,.app .energy-scene,.app .energy-canvas-v2 .flow-source,.app .energy-canvas-v2 .house-tile,
        .app .energy-summary-grid .summary-tile,.app .vehicle-card,.app .area-card,.app .overview-mini,
        .app .overview-main-widget,.app .energy-device-panel,.app .energy-added-device{backdrop-filter:blur(7px) saturate(115%)}
      }
      @supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){
        .app .energy-summary,.app .energy-scene,.app .energy-canvas-v2 .flow-source,.app .energy-canvas-v2 .house-tile,
        .app .energy-summary-grid .summary-tile,.app .vehicle-card,.app .area-card,.app .overview-mini,
        .app .overview-main-widget,.app .energy-device-panel,.app .energy-added-device{background-color:rgba(13,25,40,.94)}
      }
      /* Version 3.1.3: feste Hintergrundbilder für alle Energiefluss-Widgets. */
      .app .energy-canvas-v2 .solar-source{
        background-image:linear-gradient(135deg,rgba(7,15,27,.55),rgba(7,15,27,.80)),url('${assetDirectoryUrl}energy-solar.webp')!important;
        background-size:cover!important;background-position:center!important;
      }
      .app .energy-canvas-v2 .grid-source{
        background-image:linear-gradient(135deg,rgba(7,15,27,.55),rgba(7,15,27,.80)),url('${assetDirectoryUrl}energy-grid.webp')!important;
        background-size:cover!important;background-position:center!important;
      }
      .app .energy-canvas-v2 .house-tile{
        background-image:linear-gradient(135deg,rgba(7,15,27,.55),rgba(7,15,27,.80)),url('${assetDirectoryUrl}energy-house.webp')!important;
        background-size:cover!important;background-position:center!important;
      }
      .app .energy-canvas-v2 .battery-source{
        background-image:linear-gradient(135deg,rgba(7,15,27,.55),rgba(7,15,27,.80)),url('${assetDirectoryUrl}energy-battery.webp')!important;
        background-size:cover!important;background-position:center!important;
      }
      .app .energy-canvas-v2 .wallbox-source{
        background-image:linear-gradient(135deg,rgba(7,15,27,.55),rgba(7,15,27,.80)),url('${assetDirectoryUrl}energy-wallbox.webp')!important;
        background-size:cover!important;background-position:center!important;
      }
      /* Version 3.1.7 – premium vehicle overview */
      .app .vehicle-hero{position:relative;isolation:isolate;overflow:hidden;display:flex;align-items:center;min-height:250px;margin:0 0 24px;padding:30px 34px;border:1px solid rgba(167,220,239,.22);border-radius:26px;background:#081421;box-shadow:0 20px 48px rgba(0,0,0,.28)}
      .app .vehicle-hero:before{content:"";position:absolute;inset:0;z-index:-2;background:linear-gradient(90deg,rgba(5,14,25,.97) 0%,rgba(5,14,25,.82) 38%,rgba(5,14,25,.08) 100%),url('${assetDirectoryUrl}vehicle-hero.webp') center 54%/cover no-repeat}
      .app .vehicle-hero:after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(0deg,rgba(5,12,22,.38),transparent 55%),radial-gradient(circle at 12% 20%,rgba(44,211,235,.14),transparent 34%);pointer-events:none}
      .app .vehicle-hero-copy{max-width:510px}.app .vehicle-eyebrow{display:inline-flex;align-items:center;gap:8px;margin-bottom:12px;color:#75dceb;font-size:10px;font-weight:800;letter-spacing:.19em}
      .app .vehicle-hero h1{margin:0;color:#f5fbff;font-size:clamp(28px,4vw,42px);line-height:1.05;font-weight:780;letter-spacing:-.035em}.app .vehicle-hero p{max-width:430px;margin:12px 0 18px;color:#d0dfeb;font-size:14px;line-height:1.55}
      .app .vehicle-hero-meta{display:flex;flex-wrap:wrap;gap:9px}.app .vehicle-hero-meta span{display:inline-flex;align-items:center;gap:7px;padding:8px 11px;border:1px solid rgba(255,255,255,.16);border-radius:999px;background:rgba(9,24,39,.58);color:#eaf7fb;font-size:11px;backdrop-filter:blur(10px)}
      .app .vehicle-section-head{display:flex;align-items:center;justify-content:space-between;gap:16px;margin:0 0 14px}.app .vehicle-section-head h2{margin:0;color:var(--primary-text-color);font-size:19px;font-weight:740}.app .vehicle-section-head p{margin:4px 0 0;color:var(--secondary-text-color);font-size:12px}
      .app .vehicle-toolbar{margin:0;justify-content:flex-end}.app .vehicle-toolbar .choice-control{min-width:0}.app .vehicle-toolbar .choice-trigger{border:1px solid rgba(71,211,232,.4)!important;border-radius:12px!important;background:linear-gradient(135deg,rgba(33,190,215,.18),rgba(40,105,145,.14))!important;color:#9beaf4!important;padding:10px 14px!important;box-shadow:0 5px 18px rgba(0,0,0,.16)}
      .app .vehicle-grid{grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:16px}.app .vehicle-card{min-height:260px!important;padding:20px!important;border:1px solid rgba(173,220,241,.23)!important;border-radius:22px!important;background:rgba(7,18,31,.58)!important;box-shadow:0 14px 36px rgba(0,0,0,.24),inset 0 1px rgba(255,255,255,.12)!important;backdrop-filter:blur(16px) saturate(135%)}
      .app .vehicle-card:before{display:block!important;z-index:-2!important;border-radius:inherit;background:linear-gradient(120deg,rgba(5,15,27,.91),rgba(5,15,27,.68) 58%,rgba(5,15,27,.32)),url('${assetDirectoryUrl}vehicle-hero.webp') center/cover no-repeat!important;opacity:.92}
      .app .vehicle-card:after{display:block!important;z-index:-1!important;background:linear-gradient(135deg,rgba(255,255,255,.08),transparent 46%,rgba(51,201,224,.08))!important}
      .app .vehicle-card header{display:flex;align-items:center;gap:12px;margin-bottom:18px;color:#8ce7f1!important}.app .vehicle-card header>span{display:grid;place-items:center;width:44px;height:44px;border:1px solid rgba(112,226,240,.3);border-radius:14px;background:rgba(24,175,199,.15);color:#8ce7f1!important}.app .vehicle-card h2{color:#f4faff!important;font-size:19px;font-weight:740}.app .vehicle-remove{margin-left:auto;border-radius:10px!important;background:rgba(255,255,255,.1)!important;color:#e5f4fa!important}
      .app .vehicle-metrics{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:9px!important;margin:12px 0 15px!important}.app .vehicle-metrics span{min-height:67px;display:flex!important;flex-direction:column;justify-content:center;gap:6px!important;padding:11px 13px!important;border:1px solid rgba(255,255,255,.11)!important;border-radius:14px!important;background:rgba(4,13,24,.56)!important;backdrop-filter:blur(8px)}.app .vehicle-metrics small{font-size:10px!important;letter-spacing:.045em;text-transform:uppercase;color:#b8cbd8!important}.app .vehicle-metrics b{font-size:17px!important;font-weight:760;color:#f2fbff!important}
      .app .vehicle-details{display:inline-flex!important;align-items:center;gap:7px;padding:9px 13px!important;border:1px solid rgba(81,213,232,.32)!important;border-radius:11px!important;background:rgba(26,158,183,.16)!important;color:#a1edf5!important;font-size:12px;font-weight:650}
      .app .vehicle-empty{grid-column:1/-1;display:grid;justify-items:center;gap:9px;padding:34px 20px;border:1px dashed rgba(125,194,217,.3);border-radius:20px;background:linear-gradient(145deg,rgba(18,42,61,.45),rgba(8,19,32,.5));text-align:center}.app .vehicle-empty>span{display:grid;place-items:center;width:62px;height:62px;border-radius:20px;background:rgba(37,194,217,.12);color:#8ce7f1}.app .vehicle-empty strong{color:var(--primary-text-color);font-size:16px}.app .vehicle-empty p{max-width:430px;margin:0;color:var(--secondary-text-color);font-size:13px}.app .vehicle-empty small{color:#7dcbd9;font-size:11px}
      @media(max-width:620px){.app .vehicle-hero{min-height:225px;padding:23px 20px;border-radius:20px}.app .vehicle-hero:before{background:linear-gradient(90deg,rgba(5,14,25,.94),rgba(5,14,25,.68)),url('${assetDirectoryUrl}vehicle-hero.webp') 62% center/cover no-repeat}.app .vehicle-section-head{align-items:flex-start;flex-direction:column}.app .vehicle-toolbar{width:100%;justify-content:flex-start}.app .vehicle-toolbar .choice-control{width:100%}.app .vehicle-toolbar .choice-trigger{width:100%}.app .vehicle-card{padding:16px!important}.app .vehicle-metrics b{font-size:15px!important}}
      @media(prefers-reduced-motion:reduce){.app .vehicle-card,.app .vehicle-details{transition:none!important}}
      @media(prefers-reduced-motion:reduce){
        .app *, .app *:before, .app *:after{scroll-behavior:auto!important;animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}
      }
      .top-info .internet-speed-indicator{display:flex;align-items:center;gap:7px;white-space:nowrap;color:#8ce8f2;font-size:13px;font-weight:700;padding:7px 10px;border:0;border-radius:11px;background:linear-gradient(135deg,#35d7ed12,#35d7ed05)}
      .top-info .internet-speed-indicator ha-icon{color:#35d7ed;--mdc-icon-size:20px}
      @media(max-width:850px){.top-info .internet-speed-indicator{font-size:11px;padding:6px 7px;gap:4px}}
      @media(max-width:520px){.top-info .internet-speed-indicator{font-size:10px;padding:5px 6px}.top-info .internet-speed-indicator ha-icon{--mdc-icon-size:17px}}
      /* Keep room and overview labels legible over user-selected photos. */
      .app .overview-mini{color:#fff!important;text-shadow:0 1px 2px rgba(0,0,0,.95),0 2px 8px rgba(0,0,0,.9)}
      .app .overview-mini small,.app .overview-mini strong,.app .overview-mini em{color:#fff!important;text-shadow:0 1px 3px rgba(0,0,0,.95),0 2px 8px rgba(0,0,0,.85)}
      .app .overview-mini>span:not(.mini-icon):not(.mini-chevron){position:relative;z-index:1;min-width:0;padding:6px 9px;border:1px solid rgba(255,255,255,.2);border-radius:10px;background:rgba(3,8,15,.76);box-shadow:0 3px 10px rgba(0,0,0,.32);backdrop-filter:blur(8px) saturate(115%)}
      .app .overview-mini small,.app .overview-mini em{font-weight:600!important;letter-spacing:.01em}
      .app .overview-mini strong{font-weight:760!important;line-height:1.25}
      .app .overview-mini .mini-icon,.app .overview-mini .mini-chevron{color:#fff!important;filter:drop-shadow(0 1px 2px rgba(0,0,0,.95))}
      .app .overview-mini .mini-icon{border:1px solid rgba(255,255,255,.32)!important;background:rgba(4,10,18,.76)!important;box-shadow:0 2px 8px rgba(0,0,0,.35)!important}
      .app .area-card-content{color:#fff!important;text-shadow:0 1px 2px rgba(0,0,0,.95),0 2px 8px rgba(0,0,0,.9)}
      .app .area-card .area-heading{padding:7px 9px;border:1px solid rgba(255,255,255,.2);border-radius:12px;background:rgba(4,10,18,.72);box-shadow:0 3px 10px rgba(0,0,0,.28);backdrop-filter:blur(8px)}
      .app .area-card .area-title{color:#fff!important;text-shadow:0 1px 2px #000,0 2px 8px rgba(0,0,0,.95)!important}
      .app .area-card .area-energy>span,.app .area-card .area-stats>span,.app .area-card .area-count{color:#fff!important;border:1px solid rgba(255,255,255,.24)!important;border-radius:999px;background:rgba(4,10,18,.78)!important;box-shadow:0 2px 8px rgba(0,0,0,.32);backdrop-filter:blur(8px);text-shadow:0 1px 2px rgba(0,0,0,.95)}
      .app .area-card .area-energy [data-room-daily-consumption]{border:0!important;border-radius:0;background:transparent!important;box-shadow:none;text-shadow:inherit}
      .app .area-card .area-device-indicator{display:inline-flex;align-items:center;justify-content:center;min-width:34px;min-height:34px;padding:5px;border:1px solid rgba(255,255,255,.3);border-radius:11px;background:rgba(4,10,18,.8);box-shadow:0 2px 9px rgba(0,0,0,.4);backdrop-filter:blur(8px)}
      .app .area-card .area-device-indicator .entity-icon{color:#fff!important;filter:drop-shadow(0 1px 2px rgba(0,0,0,.95))}
      .app .overview-mini>span:not(.mini-icon):not(.mini-chevron){padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;backdrop-filter:none!important}
      .app .overview-mini .mini-icon{border:0!important;background:transparent!important;box-shadow:none!important}
      .app .overview-mini.is-on .mini-icon,.app .overview-mini.is-warning .mini-icon{color:#ffd54a!important;filter:drop-shadow(0 0 7px rgba(255,213,74,.8))}
      .app .area-card .area-heading{padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;backdrop-filter:none!important}
      .app .area-card .area-device-indicator,.app .area-card .area-device-indicator .entity-icon{border:0!important;background:transparent!important;box-shadow:none!important}
      .app .area-card .area-energy>span,.app .area-card .area-stats>span,.app .area-card .area-count{padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;backdrop-filter:none!important}
      .app .area-card .area-device-indicator.is-on .entity-icon{color:#ffd54a!important;filter:drop-shadow(0 0 7px rgba(255,213,74,.8))}
      .app .area-card .area-temperature-badge{padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;backdrop-filter:none!important}
      .app .area-card .area-energy{align-items:center;gap:7px!important;font-size:11px!important;line-height:1.2!important}
      .app .area-card .area-energy>span,.app .area-card .area-energy>span>span{display:inline-flex;align-items:center;gap:4px;font-size:11px!important;font-weight:600!important;line-height:1.2!important;white-space:nowrap}
      .app .area-card .area-energy>span{padding:4px 7px!important;border:1px solid rgba(255,255,255,.2)!important;border-radius:999px!important;background:rgba(4,10,18,.72)!important;box-shadow:0 2px 8px rgba(0,0,0,.24)!important;backdrop-filter:blur(6px)!important}
      .app .area-card .area-energy ha-icon{--mdc-icon-size:13px;width:13px;height:13px;flex:none}
      .app .area-grid .area-card{min-height:126px!important}
      .app .area-card .area-card-content{display:grid!important;grid-template-rows:22px 34px auto!important;align-content:start!important;justify-content:stretch!important;gap:8px!important;min-height:102px!important}
      .app .area-card .area-device-icons{min-height:22px;margin:0!important;align-self:start}
      .app .area-card .area-heading{min-height:34px;margin:0!important;gap:9px!important}
      .app .area-card .area-icon{width:30px!important;height:30px!important}
      .app .area-card .area-title{font-size:16px!important;font-weight:750!important;line-height:1.2!important;letter-spacing:.01em}
      .app .area-card .area-energy{display:flex!important;flex-wrap:wrap!important;align-content:flex-start!important;align-items:center!important;min-height:24px;margin:0!important;gap:6px!important}
      .app .area-card .area-energy>span{flex:0 1 auto;min-width:0}
      .app .area-grid .area-card{min-height:158px!important}
      .app .area-card .area-card-content{position:relative!important;display:block!important;min-height:130px!important;height:100%!important}
      .app .area-card .area-heading{display:contents!important}
      .app .area-card .area-icon{position:absolute!important;top:0;left:0;width:44px!important;height:44px!important;margin:0!important;font-size:30px!important}
      .app .area-card .area-title{position:absolute!important;top:50%;left:0;right:0;transform:translateY(-50%);font-size:19px!important;font-weight:760!important;line-height:1.2!important;text-align:left!important}
      .app .area-card .area-device-icons{position:absolute!important;top:0;right:0;left:auto;width:auto;min-height:0!important;margin:0!important;justify-content:flex-end;gap:10px!important}
      .app .area-card .area-device-indicator .entity-icon ha-icon{--mdc-icon-size:24px;width:24px;height:24px}
      .app .area-card .area-energy{position:absolute!important;right:0;bottom:0;left:0;min-height:24px!important}
      .app .area-card .area-icon{display:flex!important;align-items:center!important;justify-content:flex-start!important;padding:0!important}
      .app .area-card .area-title{text-align:left!important}
      .app .area-card .area-device-icons{align-items:flex-start!important}
      .app .area-card .area-energy{justify-content:center!important}
      .app .vehicle-card{background-image:none!important}
      .app .vehicle-card:before,.app .vehicle-card:after,.app .vehicle-card-shade{display:none!important;content:none!important;background-image:none!important}
      .app .main[data-overview-view],.app .main[data-room-view],.app .main[data-energy-view]{background-color:#090d12!important;background-image:linear-gradient(180deg,rgba(5,9,14,.32),rgba(5,9,14,.5)),url('${assetDirectoryUrl}room-overview-black-frosted.jpg')!important;background-size:cover!important;background-position:center!important;background-repeat:no-repeat!important;background-attachment:fixed!important;transform:translateZ(0);backface-visibility:hidden}
      .app .main[data-vehicles-view]{background-color:#090d12!important;background-image:linear-gradient(180deg,rgba(5,9,14,.34),rgba(5,9,14,.56)),url('${assetDirectoryUrl}vehicle-page-night.jpg')!important;background-size:cover!important;background-position:center!important;background-repeat:no-repeat!important;background-attachment:fixed!important;transform:translateZ(0);backface-visibility:hidden}
      .app .energy-distribution-panel{background:linear-gradient(145deg,rgba(18,31,47,.44),rgba(6,13,24,.52))!important}
      .app .energy-added-device{background:linear-gradient(145deg,rgba(18,31,47,.44),rgba(6,13,24,.52))!important}
      .app .energy-summary-grid .summary-tile{background:linear-gradient(145deg,rgba(18,31,47,.44),rgba(6,13,24,.52))!important}
      .app .summary-period-comparison{position:absolute;left:11px;right:auto;bottom:8px;max-width:90%;margin:0;color:rgba(235,243,250,.72)!important;font-size:10px!important;font-weight:550;line-height:1.2;text-align:left;font-variant-numeric:tabular-nums}
      .app .summary-tile-heading{display:flex;align-items:center;gap:10px;min-width:0}
      .app .summary-tile-heading>span{flex:none}
      .app .energy-summary-grid .summary-tile-heading>small{min-width:0;margin:0;color:#f1f6fc!important;font-size:14px!important;font-weight:700!important;line-height:1.2;overflow-wrap:anywhere}
      .app .energy-summary-grid .summary-tile{padding-bottom:29px!important}
      .app .energy-summary-grid .summary-tile{min-height:0!important;padding:8px 9px 23px!important;gap:5px!important}
      .app .energy-summary-grid .summary-tile>strong{font-size:19px!important;line-height:1.15!important}
      .app .summary-period-comparison{left:9px;bottom:6px}
      .app .energy-distribution-chart .distribution-label,.app .energy-distribution-chart .distribution-value{fill:#f1f1f2!important;font-family:var(--paper-font-body1_-_font-family,Roboto,Arial,sans-serif)!important;font-size:12px!important;font-weight:700!important}
      .app .energy-summary-grid .summary-tile{padding:6px 9px 20px!important;gap:4px!important}
      .app .energy-summary-grid .summary-tile-heading>span{width:32px!important;height:32px!important;border-radius:10px!important}
      .app .energy-summary-grid .summary-tile>strong{font-size:18px!important}
      .app .area-card .area-card-content>.area-temperature-badge{top:3px!important}
      .app .energy-summary-grid .summary-tile{position:relative!important;isolation:isolate;overflow:hidden;min-height:112px!important;padding:12px 13px 34px!important;gap:8px!important;border:1px solid rgba(148,205,224,.18)!important;border-radius:16px!important;background:linear-gradient(145deg,rgba(26,48,66,.48),rgba(8,18,31,.58))!important;box-shadow:0 10px 24px rgba(0,0,0,.18),inset 0 1px rgba(255,255,255,.07)!important;backdrop-filter:blur(12px) saturate(120%);transition:transform .18s ease,border-color .18s ease,box-shadow .18s ease}
      .app .energy-summary-grid .summary-tile:before{display:block!important;content:"";position:absolute;inset:0 0 auto;height:2px;border-radius:inherit;background:linear-gradient(90deg,transparent,rgba(100,211,228,.6),transparent);pointer-events:none}
      .app .energy-summary-grid .summary-tile:hover{transform:translateY(-2px);border-color:rgba(124,220,236,.36)!important;box-shadow:0 14px 28px rgba(0,0,0,.24),inset 0 1px rgba(255,255,255,.1)!important}
      .app .summary-tile-heading{gap:9px!important}
      .app .energy-summary-grid .summary-tile-heading>span{display:grid;place-items:center;width:34px!important;height:34px!important;border:1px solid rgba(130,218,232,.23)!important;border-radius:11px!important;background:linear-gradient(145deg,rgba(66,160,180,.2),rgba(24,68,88,.22))!important;color:#a9e7ee!important;box-shadow:inset 0 1px rgba(255,255,255,.1)!important}
      .app .energy-summary-grid .summary-tile-heading>small{font-size:13px!important;font-weight:680!important;letter-spacing:.01em;color:#e8f2f7!important}
      .app .energy-summary-grid .summary-tile>strong{font-size:21px!important;font-weight:760!important;line-height:1.12!important;letter-spacing:-.02em;color:#f1fbff!important;font-variant-numeric:tabular-nums}
      .app .summary-period-comparison{left:13px!important;right:13px!important;bottom:9px!important;max-width:none!important;width:max-content;max-width:calc(100% - 26px)!important;padding:4px 7px;border:1px solid rgba(184,216,229,.1);border-radius:8px;background:rgba(3,10,18,.28);color:rgba(221,235,242,.72)!important;font-size:10px!important;font-weight:600!important;line-height:1.2;text-align:left!important}
      .app .area-grid .area-card{min-height:132px!important}
      .app .area-card .area-card-content{min-height:104px!important}
      .app .overview-mini{background:linear-gradient(145deg,rgba(18,31,47,.44),rgba(6,13,24,.52))!important}
      .app .area-card,.app .main[data-room-view] .entity-card,.app .main[data-room-view] .energy-stat,.app .main[data-room-view] .contact-device,.app .main[data-room-view] .room-camera-card{background:linear-gradient(145deg,rgba(18,31,47,.44),rgba(6,13,24,.52))!important}
      .app .main[data-room-view] .stat,.app .main[data-room-view] .room-pv-flow,.app .main[data-room-view] .energy-room-group .energy-stat{background:linear-gradient(145deg,rgba(18,31,47,.44),rgba(6,13,24,.52))!important}
      .app .energy-summary-head .choice-control{width:auto!important;min-width:0!important;flex:none!important}
      .app .energy-device-panel-head .choice-trigger{border-color:rgba(195,225,247,.2)!important;background:rgba(224,241,255,.07)!important;color:#eaf5ff!important}
      .app .energy-device-panel-head .choice-trigger:hover,.app .energy-device-panel-head .choice-trigger:focus-visible{border-color:rgba(140,232,244,.55)!important;background:rgba(92,184,207,.14)!important}
      .app .area-card .area-heading{position:absolute!important;top:50%!important;left:0!important;right:0!important;display:flex!important;align-items:center!important;justify-content:flex-start!important;gap:12px!important;transform:translateY(-50%)!important}
      .app .area-card .area-icon{position:static!important;flex:none!important;width:44px!important;height:44px!important}
      .app .area-card .area-title{position:static!important;transform:none!important;min-width:0;text-align:left!important}
      .app .area-card .area-energy{justify-content:flex-start!important}
      .app .room-device-card{padding:12px!important;display:flex;flex-direction:column;gap:10px;background:linear-gradient(145deg,rgba(18,31,47,.44),rgba(6,13,24,.52))!important}
      .app .room-device-card-head{display:flex;align-items:center;gap:9px;min-width:0}
      .app .room-device-card-head>.entity-icon{flex:none;color:#b9eaf2}
      .app .room-device-card-head>strong{min-width:0;flex:1;font-size:14px;line-height:1.25;overflow-wrap:anywhere}
      .app .room-device-card-head>small{flex:none;color:rgba(235,243,250,.62);font-size:10px}
      .app .room-device-entities{display:grid;gap:5px}
      .app .room-device-entity{display:flex;align-items:center;gap:7px;min-width:0;padding-top:6px;border-top:1px solid rgba(255,255,255,.09)}
      .app .room-device-entity-details{display:flex;align-items:center;gap:7px;flex:1;min-width:0;padding:0;border:0;background:transparent;color:inherit;text-align:left;cursor:pointer}
      .app .room-device-entity-name{min-width:0;flex:1;color:rgba(241,246,255,.76);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .app .room-device-entity-details>strong{flex:none;font-size:11px;font-weight:650;font-variant-numeric:tabular-nums}
      .app .room-device-entity .quick-action{flex:none;padding:5px 8px!important;font-size:10px!important}
      .app .area-card .area-heading{gap:2px!important}
      .app .area-card .area-card-content>.area-temperature-badge{position:absolute!important;top:0!important;left:0!important;right:auto!important;bottom:auto!important;display:inline-flex!important;align-items:center!important;gap:4px!important;border:0!important;box-shadow:none!important;background:transparent!important;padding:0!important;white-space:nowrap!important}
      .app .area-grid .area-card{min-height:140px!important}
      .app .area-card .area-card-content{min-height:112px!important}
      .app .area-grid .area-card{border:1px solid rgba(164,211,228,.2)!important;border-radius:18px!important;background:linear-gradient(145deg,rgba(27,48,66,.52),rgba(8,18,31,.62))!important;box-shadow:0 12px 26px rgba(0,0,0,.2),inset 0 1px rgba(255,255,255,.07)!important;backdrop-filter:blur(14px) saturate(120%);transition:transform .2s ease,border-color .2s ease,box-shadow .2s ease}
      .app .area-grid .area-card:before{content:"";position:absolute;inset:0 12% auto;height:2px;border-radius:0 0 4px 4px;background:linear-gradient(90deg,transparent,rgba(111,216,233,.55),transparent);pointer-events:none}
      .app .area-grid .area-card:hover{transform:translateY(-2px);border-color:rgba(137,222,238,.4)!important;box-shadow:0 16px 30px rgba(0,0,0,.25),inset 0 1px rgba(255,255,255,.1)!important}
      .app .area-card .area-title{font-size:18px!important;font-weight:720!important;letter-spacing:-.015em;color:#f2f8fb!important;text-shadow:0 2px 10px rgba(0,0,0,.28)!important}
      .app .area-card .area-temperature-badge{padding:4px 7px!important;border-radius:9px!important;background:rgba(4,12,21,.36)!important;color:#f2f6f7!important;font-size:11px!important;font-weight:650!important;font-variant-numeric:tabular-nums;backdrop-filter:blur(8px)!important}
      .app .area-card .area-temperature-badge ha-icon{color:#ffd36b!important;filter:drop-shadow(0 0 5px rgba(255,211,107,.28))}
      .app .area-card .area-device-indicator.is-on .entity-icon{color:#ffd36b!important;filter:drop-shadow(0 0 8px rgba(255,211,107,.72))}
      .app .area-card .area-energy>span{padding:5px 8px!important;border:1px solid rgba(184,216,229,.13)!important;border-radius:10px!important;background:rgba(3,10,18,.34)!important;color:rgba(238,246,250,.88)!important;box-shadow:inset 0 1px rgba(255,255,255,.04)!important;backdrop-filter:blur(8px)!important;font-size:11px!important;font-weight:620!important;font-variant-numeric:tabular-nums}
      .app .area-card .area-energy>span ha-icon{color:#9edce7!important}
      .app .climate-control{display:flex;flex-direction:column;gap:12px;padding:18px!important;border:1px solid rgba(164,211,228,.2)!important;border-radius:20px!important;background:linear-gradient(145deg,rgba(27,48,66,.66),rgba(8,18,31,.78))!important;box-shadow:0 12px 28px rgba(0,0,0,.24),inset 0 1px rgba(255,255,255,.07)!important;backdrop-filter:blur(14px) saturate(120%)}
      .app .climate-control>.popup-device-top{margin:0!important;color:#a9e7ee}
      .app .climate-control>strong{font-size:15px!important;font-weight:700!important;color:#f2f8fb}
      .app .climate-control .popup-pill{border:1px solid rgba(164,211,228,.14);background:rgba(255,255,255,.055);color:rgba(238,246,250,.72)}
      .app .climate-dial-row{display:flex;align-items:center;justify-content:center;gap:22px;padding:8px 0 2px}
      .app .climate-dial{position:relative;display:grid;place-items:center;flex:none;width:190px;aspect-ratio:1;border-radius:50%;background:conic-gradient(from 225deg,#efbd62 0 var(--dial-progress),rgba(196,218,231,.14) var(--dial-progress) 75%,transparent 75% 100%);box-shadow:0 0 28px rgba(239,189,98,.1);cursor:grab;touch-action:none;user-select:none;outline:none}
      .app .climate-dial:before{content:"";position:absolute;inset:7px;border-radius:50%;background:radial-gradient(circle at 35% 20%,rgba(35,59,77,.96),rgba(7,16,28,.98) 72%);box-shadow:inset 0 2px 8px rgba(255,255,255,.07),0 5px 16px rgba(0,0,0,.22)}
      .app .climate-dial:hover{filter:brightness(1.08)}.app .climate-dial:active{cursor:grabbing}.app .climate-dial:focus-visible{box-shadow:0 0 0 3px rgba(128,220,236,.42),0 0 28px rgba(239,189,98,.12)}
      .app .climate-dial-inner{position:relative;z-index:1;display:grid;justify-items:center;gap:5px;pointer-events:none}
      .app .climate-dial-inner small,.app .climate-current small{margin:0!important;color:rgba(225,237,244,.64)!important;font-size:10px!important;font-weight:600;letter-spacing:.04em;text-transform:uppercase}
      .app .climate-dial-inner b{color:#fff5df;font-size:31px;line-height:1;font-weight:720;letter-spacing:-.04em;font-variant-numeric:tabular-nums}
      .app .climate-current{display:grid;gap:7px;min-width:105px;align-content:center}
      .app .climate-current strong{color:#edf7fa;font-size:22px;font-weight:650;font-variant-numeric:tabular-nums}
      .app .climate-current>span{width:max-content;max-width:145px;padding:5px 8px;border:1px solid rgba(164,211,228,.12);border-radius:8px;background:rgba(255,255,255,.045);color:rgba(235,243,250,.72);font-size:10px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .app .climate-control .climate-actions{display:flex;align-items:center;gap:7px;margin:2px 0 0}
      .app .climate-control .climate-actions .detail-action{flex:none;min-width:34px;min-height:34px;border:1px solid rgba(164,211,228,.18);border-radius:10px;background:rgba(255,255,255,.06);color:#eaf5f8;font-size:17px}
      .app .climate-control .climate-actions .choice-control{flex:1 1 120px;min-width:100px}
      .app .climate-control .climate-actions .choice-trigger{padding:8px 9px;border-color:rgba(164,211,228,.14);background:rgba(255,255,255,.05)}
      .app .climate-control .climate-actions .quick-action{flex:none;padding:8px 11px}
      @media(max-width:520px){.app .climate-dial-row{gap:14px}.app .climate-dial{width:min(52vw,176px)}.app .climate-current{min-width:82px}.app .climate-current strong{font-size:19px}.app .climate-dial-inner b{font-size:28px}.app .climate-control .climate-actions{flex-wrap:wrap}.app .climate-control .climate-actions .choice-control{flex:1 1 100%}}
      .app .overview-mini,.app .energy-added-device{position:relative!important;isolation:isolate;overflow:hidden;border:1px solid rgba(164,211,228,.2)!important;border-radius:16px!important;background:linear-gradient(145deg,rgba(27,48,66,.5),rgba(8,18,31,.6))!important;box-shadow:0 10px 24px rgba(0,0,0,.18),inset 0 1px rgba(255,255,255,.07)!important;backdrop-filter:blur(14px) saturate(120%);transition:transform .2s ease,border-color .2s ease,box-shadow .2s ease}
      .app .overview-mini:before,.app .energy-added-device:before{display:block!important;content:"";position:absolute;inset:0 12% auto;height:2px;border-radius:0 0 4px 4px;background:linear-gradient(90deg,transparent,rgba(111,216,233,.55),transparent);pointer-events:none}
      .app .overview-mini:hover,.app .energy-added-device:hover{transform:translateY(-2px);border-color:rgba(137,222,238,.4)!important;box-shadow:0 14px 28px rgba(0,0,0,.24),inset 0 1px rgba(255,255,255,.1)!important}
      .app .overview-mini.is-warning{border-color:rgba(248,113,113,.58)!important}
      .app .energy-added-device{border-radius:16px!important}
      .app .energy-added-device .energy-added-icon{border-color:rgba(145,215,230,.16)!important;background:rgba(115,192,209,.08)!important;color:#a9e7ee!important}
      .app .energy-added-device .energy-added-values>b{color:#f2f8fb!important;font-weight:720!important;font-variant-numeric:tabular-nums}
      .app .energy-added-device .energy-daily-badge{border-color:rgba(184,216,229,.13)!important;background:rgba(3,10,18,.34)!important;color:rgba(238,246,250,.78)!important}

      /* ===== Raum-Seiten und Raum-Popups: doppelte Widget-Breite, nur so hoch wie nötig ===== */
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .popup-device-grid{grid-template-columns:repeat(auto-fill,minmax(min(100%,380px),1fr));gap:8px;align-items:start}
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .contact-device-grid{grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr));gap:8px;align-items:start}
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .room-camera-grid{grid-template-columns:repeat(auto-fill,minmax(min(100%,460px),1fr));gap:8px;align-items:start}
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .room-energy-grid{grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr));gap:8px;align-items:start}
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .room-device-grid{grid-template-columns:repeat(auto-fill,minmax(min(100%,440px),1fr));gap:8px;align-items:start}
      .app .main[data-room-view] .room-section{margin:14px 0 16px}
      .app .main[data-room-view] .room-section-head{margin-bottom:8px}
      .app .room-modal[data-room-area] .popup-section{margin-top:12px}
      .app .room-modal[data-room-area] .room-widget-head{margin-bottom:8px}

      /* Schalter, Lichter: eine Zeile statt Block */
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .popup-device:not(.climate-control){display:grid;grid-template-columns:auto minmax(0,1fr) auto;grid-template-areas:"icon name toggle";align-items:center;gap:12px;padding:10px 14px!important}
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .popup-device:not(.climate-control)>.popup-device-top{display:contents}
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .popup-device:not(.climate-control) .popup-device-icon{grid-area:icon;display:grid;place-items:center}
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .popup-device:not(.climate-control) .toggle-switch{grid-area:toggle}
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .popup-device:not(.climate-control)>strong{grid-area:name;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

      /* Klimaregler: Wählrad links, Werte und Bedienung rechts daneben */
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .climate-control{display:grid;grid-template-columns:136px 28px minmax(0,1fr);grid-template-areas:"dial icon name" "dial cur cur" "dial act act";column-gap:12px;row-gap:6px;align-content:center;align-items:center;padding:12px 14px!important}
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .climate-control>.popup-device-top,.app :is(.main[data-room-view],.room-modal[data-room-area]) .climate-control .climate-dial-row{display:contents}
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .climate-control .popup-device-icon{grid-area:icon;display:grid;place-items:center}
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .climate-control .popup-pill{display:none}
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .climate-control>strong{grid-area:name;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .climate-control .climate-dial{grid-area:dial;width:136px}
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .climate-control .climate-dial-inner{gap:3px}
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .climate-control .climate-dial-inner b{font-size:26px}
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .climate-control .climate-current{grid-area:cur;display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 10px;min-width:0}
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .climate-control .climate-current strong{font-size:19px}
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .climate-control .climate-current>span{max-width:100%}
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .climate-control .climate-actions{grid-area:act;margin:0;gap:6px}
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .climate-control .climate-actions .detail-action{min-height:32px}

      /* Fenster und Türen */
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .contact-device{display:flex;align-items:center;gap:12px;padding:10px 14px}
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .contact-device>strong{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

      /* Kameras: Vorschau links, Name und Details rechts */
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .room-camera-card{display:flex;align-items:stretch}
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .room-camera-preview{flex:none;width:249px;height:140px;aspect-ratio:auto}
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .room-camera-info{flex:1;min-width:0;flex-direction:column;align-items:flex-start;justify-content:center;gap:8px;padding:10px 14px}
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .room-camera-info strong{max-width:100%}

      /* Leistung und Energie */
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .room-energy-grid .energy-stat{flex-direction:row;align-items:center;justify-content:space-between;gap:12px;padding:9px 14px}
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .room-energy-grid .energy-stat small{flex:1;min-width:0;margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .app :is(.main[data-room-view],.room-modal[data-room-area]) .room-energy-grid .energy-stat strong{flex:none}

      /* Weitere Geräte: Entitäten in mehreren Spalten */
      .app .main[data-room-view] .room-device-grid .room-device-card{padding:10px 12px!important;gap:6px}
      .app .main[data-room-view] .room-device-grid .room-device-entities{grid-template-columns:repeat(auto-fit,minmax(190px,1fr));column-gap:14px;row-gap:4px}
      .app .main[data-room-view] .room-device-grid .room-device-entity{padding-top:4px}

      @media(max-width:520px){
        .app :is(.main[data-room-view],.room-modal[data-room-area]) .climate-control{grid-template-columns:28px minmax(0,1fr);grid-template-areas:"icon name" "dial dial" "cur cur" "act act"}
        .app :is(.main[data-room-view],.room-modal[data-room-area]) .climate-control .climate-dial{justify-self:center;width:min(52vw,160px)}
        .app :is(.main[data-room-view],.room-modal[data-room-area]) .room-camera-card{flex-direction:column}
        .app :is(.main[data-room-view],.room-modal[data-room-area]) .room-camera-preview{width:100%;height:auto;aspect-ratio:16/9}
        .app :is(.main[data-room-view],.room-modal[data-room-area]) .room-camera-info{flex-direction:row;align-items:center;justify-content:space-between}
      }

      /* Raumkachel: Temperatur-Badge vertikal auf Höhe der Licht-/Schalter-Icons zentrieren */
      .app .area-card .area-card-content>.area-temperature-badge{top:0!important;min-height:34px!important;box-sizing:border-box!important;align-items:center!important;padding-top:0!important;padding-bottom:0!important}
      .app .area-card .area-device-icons .area-device-indicator{min-height:34px!important;box-sizing:border-box!important;align-items:center!important}

      /* Raumkachel: Leistungs-Badge ohne Rahmen und Hintergrund */
      .app .area-card .area-energy>span[data-room-power]{border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}

      /* Raumkacheln: Rahmen und blau-schwarzer Glas-Hintergrund wie die Heizungskachel,
         mit erhöhter Transparenz, damit der Dashboard-Hintergrund sichtbar bleibt. */
      .app .area-grid .area-card{
        border:1px solid rgba(107,218,237,.38)!important;
        border-radius:12px!important;
        background:linear-gradient(125deg,rgba(26,79,98,.30),rgba(10,25,40,.46))!important;
        background-color:rgba(10,25,40,.28)!important;
        box-shadow:inset 3px 0 rgba(77,215,237,.62),0 8px 20px rgba(0,0,0,.18)!important;
        backdrop-filter:blur(9px) saturate(125%);
        -webkit-backdrop-filter:blur(9px) saturate(125%);
      }
      .app .area-grid .area-card:hover{
        border-color:rgba(107,218,237,.58)!important;
        background:linear-gradient(125deg,rgba(26,79,98,.38),rgba(10,25,40,.54))!important;
        box-shadow:inset 3px 0 rgba(77,215,237,.82),0 12px 24px rgba(0,0,0,.24),0 0 16px rgba(77,215,237,.08)!important;
      }
      .app .area-grid .area-card .area-heading{background:transparent!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}

      /* Raumkachel 3.0.54: Kopfzeile auf einer gemeinsamen, vertikal zentrierten Achse */
      .app .area-grid .area-card .area-card-content{
        position:relative!important;display:grid!important;
        grid-template-columns:minmax(0,1fr) auto!important;
        grid-template-rows:minmax(38px,1fr) auto!important;
        grid-template-areas:"heading devices" "temperature energy"!important;
        align-items:center!important;align-content:stretch!important;
        gap:10px 12px!important;min-height:112px!important;height:100%!important;
        padding:2px 0!important;box-sizing:border-box!important
      }
      .app .area-grid .area-card .area-heading{
        grid-area:heading!important;position:static!important;display:flex!important;
        align-items:center!important;align-self:center!important;justify-content:flex-start!important;
        gap:10px!important;min-width:0!important;margin:0!important;transform:none!important
      }
      .app .area-grid .area-card .area-icon{
        position:static!important;display:flex!important;align-items:center!important;justify-content:center!important;
        flex:0 0 34px!important;width:34px!important;height:34px!important;margin:0!important;padding:0!important;
        border:0!important;background:transparent!important;box-shadow:none!important
      }
      .app .area-grid .area-card .area-icon ha-icon{--mdc-icon-size:25px}
      .app .area-grid .area-card .area-title{
        position:static!important;transform:none!important;min-width:0!important;
        text-align:left!important;font-size:17px!important;line-height:1.2!important
      }
      .app .area-grid .area-card .area-device-icons{
        grid-area:devices!important;position:static!important;display:flex!important;
        align-items:center!important;align-self:center!important;justify-content:flex-end!important;
        gap:12px!important;width:auto!important;min-height:38px!important;margin:0!important
      }
      .app .area-grid .area-card .area-device-indicator{
        display:inline-flex!important;align-items:center!important;justify-content:center!important;
        min-height:34px!important;width:30px!important;padding:0!important;margin:0!important;
        border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important
      }
      .app .area-grid .area-card .area-device-indicator .entity-icon{
        display:inline-flex!important;align-items:center!important;justify-content:center!important;
        color:#ffd34f!important;filter:drop-shadow(0 0 5px rgba(255,211,79,.82)) drop-shadow(0 0 11px rgba(255,190,45,.42))!important;
        background:transparent!important;border:0!important;box-shadow:none!important
      }
      .app .area-grid .area-card .area-device-indicator .entity-icon ha-icon{--mdc-icon-size:23px;color:#ffd34f!important}
      .app .area-grid .area-card .area-device-indicator.is-on .entity-icon{color:#ffd34f!important;filter:drop-shadow(0 0 6px rgba(255,211,79,.9)) drop-shadow(0 0 13px rgba(255,190,45,.55))!important}
      .app .area-grid .area-card .area-card-content>.area-temperature-badge{
        grid-area:temperature!important;position:static!important;display:inline-flex!important;
        align-self:center!important;justify-self:start!important;min-height:30px!important;
        margin:0!important;transform:none!important;white-space:nowrap!important
      }
      .app .area-grid .area-card .area-energy{
        grid-area:energy!important;position:static!important;display:flex!important;
        align-items:center!important;align-self:center!important;justify-content:flex-end!important;
        flex-wrap:wrap!important;gap:7px!important;min-height:30px!important;margin:0!important
      }
      .app .area-grid .area-card .area-energy>span[data-room-power],
      .app .area-grid .area-card .area-energy>span[data-room-daily-badge]{
        display:inline-flex!important;align-items:center!important;justify-content:center!important;
        gap:5px!important;padding:5px 8px!important;border:1px solid rgba(184,216,229,.18)!important;
        border-radius:9px!important;background:rgba(3,10,18,.34)!important;
        box-shadow:inset 0 1px rgba(255,255,255,.04)!important;
        backdrop-filter:blur(8px)!important;-webkit-backdrop-filter:blur(8px)!important;
        color:rgba(238,246,250,.9)!important;font-size:11px!important;font-weight:620!important;
        line-height:1.2!important;font-variant-numeric:tabular-nums
      }
      .app .area-grid .area-card .area-energy>span[data-room-power] ha-icon,
      .app .area-grid .area-card .area-energy>span[data-room-daily-badge] ha-icon{color:#9edce7!important}
      @media(max-width:520px){
        .app .area-grid .area-card .area-card-content{grid-template-columns:minmax(0,1fr) auto!important;gap:8px!important;min-height:108px!important}
        .app .area-grid .area-card .area-title{font-size:15px!important}
        .app .area-grid .area-card .area-device-icons{gap:7px!important}
        .app .area-grid .area-card .area-energy{gap:5px!important}
      }

      /* 3.0.55: Raumtitel links in der vertikalen Kachelmitte;
         Temperatur, Licht und Schalter gemeinsam in der oberen Zeile. */
      .app .area-grid .area-card .area-card-content{
        grid-template-columns:minmax(0,1fr) auto auto!important;
        grid-template-rows:minmax(40px,1fr) auto!important;
        grid-template-areas:"heading temperature devices" "energy energy energy"!important;
        align-items:center!important;
        align-content:stretch!important;
        row-gap:8px!important;
        min-height:112px!important;
      }
      .app .area-grid .area-card .area-heading{
        grid-area:heading!important;
        justify-self:stretch!important;
        align-self:center!important;
        justify-content:flex-start!important;
        text-align:left!important;
      }
      .app .area-grid .area-card .area-card-content>.area-temperature-badge{
        grid-area:temperature!important;
        position:static!important;
        justify-self:center!important;
        align-self:center!important;
        display:inline-flex!important;
        align-items:center!important;
        min-height:34px!important;
        margin:0 2px!important;
        padding:5px 9px!important;
        white-space:nowrap!important;
      }
      .app .area-grid .area-card .area-temperature-badge ha-icon{
        --mdc-icon-size:23px!important;
        width:23px!important;
        height:23px!important;
        color:#ffd54a!important;
      }
      .app .area-grid .area-card .area-device-icons{
        grid-area:devices!important;
        justify-self:end!important;
        align-self:center!important;
        align-items:center!important;
        min-height:40px!important;
      }
      .app .area-grid .area-card .area-energy{
        grid-area:energy!important;
        justify-content:flex-end!important;
        align-self:center!important;
        width:100%!important;
      }
      @media(max-width:520px){
        .app .area-grid .area-card .area-card-content{
          grid-template-columns:minmax(0,1fr) auto auto!important;
          grid-template-rows:minmax(38px,1fr) auto!important;
          grid-template-areas:"heading temperature devices" "energy energy energy"!important;
          column-gap:6px!important;
        }
        .app .area-grid .area-card .area-temperature-badge{
          gap:3px!important;
          padding:4px 6px!important;
          font-size:10px!important;
        }
        .app .area-grid .area-card .area-temperature-badge ha-icon{
          --mdc-icon-size:23px!important;
        }
      }

      /* 3.0.56: Drei-Zeilen-Layout der Raumkacheln. */
      .app .area-grid .area-card .area-card-content{
        grid-template-columns:minmax(0,1fr) auto!important;
        grid-template-rows:auto minmax(42px,1fr) auto!important;
        grid-template-areas:"temperature devices" "heading heading" "energy energy"!important;
        align-items:center!important;
        align-content:stretch!important;
        row-gap:7px!important;
        min-height:124px!important;
        height:100%!important;
        padding:3px 0!important;
      }
      .app .area-grid .area-card .area-card-content>.area-temperature-badge{
        grid-area:temperature!important;
        justify-self:start!important;
        align-self:center!important;
      }
      .app .area-grid .area-card .area-device-icons{
        grid-area:devices!important;
        justify-self:end!important;
        align-self:center!important;
      }
      .app .area-grid .area-card .area-heading{
        grid-area:heading!important;
        justify-self:start!important;
        align-self:center!important;
        justify-content:flex-start!important;
        width:100%!important;
        min-width:0!important;
      }
      .app .area-grid .area-card .area-energy{
        grid-area:energy!important;
        justify-self:stretch!important;
        align-self:end!important;
        justify-content:flex-end!important;
        width:100%!important;
        min-height:30px!important;
      }
      /* Der Rahmen liegt nur um Icon und Wert als gemeinsames Leistungs-Badge,
         niemals um den inneren Text-Span der Wattzahl. */
      .app .area-grid .area-card .area-energy>span[data-room-power] > span,
      .app .area-grid .area-card .area-energy>span[data-room-daily-badge] > span{
        display:inline!important;
        padding:0!important;
        margin:0!important;
        border:0!important;
        border-radius:0!important;
        background:transparent!important;
        box-shadow:none!important;
        backdrop-filter:none!important;
        -webkit-backdrop-filter:none!important;
      }
      @media(max-width:520px){
        .app .area-grid .area-card .area-card-content{
          grid-template-columns:minmax(0,1fr) auto!important;
          grid-template-rows:auto minmax(38px,1fr) auto!important;
          grid-template-areas:"temperature devices" "heading heading" "energy energy"!important;
          min-height:118px!important;
          row-gap:6px!important;
        }
        .app .area-grid .area-card .area-heading{gap:8px!important}
        .app .area-grid .area-card .area-energy{gap:5px!important}
      }

      /* 3.0.57: Rahmen und transparenter Hintergrund nach dem Referenzdesign.
         Ausschließlich die Kartenoberfläche wird verändert; das Drei-Zeilen-Layout
         und sämtliche Positionen der Inhalte bleiben unverändert. */
      .app .area-grid .area-card{
        border:2px solid rgba(32,220,239,.88)!important;
        border-radius:18px!important;
        background:linear-gradient(135deg,rgba(0,34,52,.16),rgba(0,12,25,.22))!important;
        background-color:rgba(0,18,30,.14)!important;
        box-shadow:
          inset 0 1px 0 rgba(165,248,255,.10),
          0 0 0 1px rgba(32,220,239,.10),
          0 0 16px rgba(0,210,235,.16),
          0 8px 22px rgba(0,0,0,.13)!important;
        backdrop-filter:blur(3px) saturate(115%)!important;
        -webkit-backdrop-filter:blur(3px) saturate(115%)!important;
        overflow:hidden;
      }
      .app .area-grid .area-card:hover{
        border-color:rgba(66,237,249,.98)!important;
        background:linear-gradient(135deg,rgba(0,48,66,.20),rgba(0,16,30,.25))!important;
        background-color:rgba(0,20,34,.18)!important;
        box-shadow:
          inset 0 1px 0 rgba(190,252,255,.15),
          0 0 0 1px rgba(32,220,239,.18),
          0 0 20px rgba(0,220,245,.24),
          0 10px 24px rgba(0,0,0,.16)!important;
      }

      /* Kleine vertikale Korrektur der Raumbezeichnung:
         Icon 3 px und Text 5 px nach oben; übriges Layout bleibt unverändert. */
      .app .area-grid .area-card .area-icon{
        transform:translateY(-3px)!important;
      }
      .app .area-grid .area-card .area-title{
        transform:translateY(-5px)!important;
      }

      /* 3.0.60: Rahmen der Raum-Kacheln an das Widget
         "Aktuelle Leistungsverteilung" angleichen; Inhalt bleibt unverändert. */
      .app .area-grid .area-card{
        border:1px solid rgba(180,218,248,.24)!important;
        border-radius:20px!important;
        background:linear-gradient(145deg,rgba(18,31,47,.34),rgba(6,13,24,.40))!important;
        box-shadow:0 18px 42px rgba(0,0,0,.24),inset 0 1px rgba(255,255,255,.08)!important;
        backdrop-filter:blur(8px) saturate(120%)!important;
        -webkit-backdrop-filter:blur(8px) saturate(120%)!important;
      }
      .app .area-grid .area-card:hover{
        border-color:rgba(180,218,248,.34)!important;
        box-shadow:0 18px 42px rgba(0,0,0,.28),inset 0 1px rgba(255,255,255,.10)!important;
      }

      /* 3.0.61: Übersichtskacheln erhalten denselben Rahmen und dieselbe
         transparente Oberfläche wie die Raum-Kacheln. Layout bleibt unverändert. */
      .app .overview-mini{
        border:1px solid rgba(180,218,248,.24)!important;
        border-radius:20px!important;
        background:linear-gradient(145deg,rgba(18,31,47,.34),rgba(6,13,24,.40))!important;
        box-shadow:0 18px 42px rgba(0,0,0,.24),inset 0 1px rgba(255,255,255,.08)!important;
        backdrop-filter:blur(8px) saturate(120%)!important;
        -webkit-backdrop-filter:blur(8px) saturate(120%)!important;
      }
      .app .overview-mini:hover{
        border-color:rgba(180,218,248,.34)!important;
        box-shadow:0 18px 42px rgba(0,0,0,.28),inset 0 1px rgba(255,255,255,.10)!important;
      }

      /* 3.0.62: Leistungssensor- und Zusammenfassungskacheln erhalten
         dieselbe Oberfläche wie Raum-Kacheln; Inhalte/Layout bleiben gleich. */
      .app .energy-added-device,
      .app .energy-summary-grid .summary-tile{
        border:1px solid rgba(180,218,248,.24)!important;
        border-radius:20px!important;
        background:linear-gradient(145deg,rgba(18,31,47,.34),rgba(6,13,24,.40))!important;
        box-shadow:0 18px 42px rgba(0,0,0,.24),inset 0 1px rgba(255,255,255,.08)!important;
        backdrop-filter:blur(8px) saturate(120%)!important;
        -webkit-backdrop-filter:blur(8px) saturate(120%)!important;
      }
      .app .energy-added-device:hover,
      .app .energy-summary-grid .summary-tile:hover{
        border-color:rgba(180,218,248,.34)!important;
        box-shadow:0 18px 42px rgba(0,0,0,.28),inset 0 1px rgba(255,255,255,.10)!important;
      }

      /* 3.0.63: Raumkacheln mit schlichtem 1-px-Cyan-Rahmen;
         das Raum-Icon sitzt 5 px höher auf Höhe des Raumtitels. */
      /* 3.0.64: Schlichter grauer 1px-Rahmen für Raum-Kacheln,
         ohne Schatten, Leuchteffekt oder Hover-Sonderbehandlung. */
      .app .area-grid .area-card{
        border:1px solid rgba(160,160,160,.62)!important;
        box-shadow:none!important;
        backdrop-filter:none!important;
        -webkit-backdrop-filter:none!important;
      }
      .app .area-grid .area-card:hover{
        border:1px solid rgba(160,160,160,.62)!important;
        box-shadow:none!important;
        transform:none!important;
      }
      .app .area-grid .area-card .area-icon{
        transform:translateY(-5px)!important;
      }
      /* Übersicht und Räume verwenden dieselbe Überschrift mit Trennlinie.
         Übersichtskacheln übernehmen Rahmen und Hintergrund der Raum-Kacheln. */
      .app .overview-main-head{
        display:flex!important;align-items:center!important;
        margin:0 0 10px!important;padding:0 0 8px!important;
        border-bottom:1px solid rgba(255,255,255,.1)!important;
      }
      .app .overview-main-head h2{
        margin:0!important;color:#f2f2f3!important;
        font-size:15px!important;letter-spacing:0!important;
      }
      .app .overview-main-widget:not(.overview-rooms-widget) .overview-mini{
        border:1px solid rgba(160,160,160,.62)!important;
        border-radius:20px!important;
        background:linear-gradient(145deg,rgba(18,31,47,.34),rgba(6,13,24,.40))!important;
        box-shadow:none!important;
        backdrop-filter:none!important;
        -webkit-backdrop-filter:none!important;
      }
      .app .overview-main-widget:not(.overview-rooms-widget) .overview-mini:hover{
        border:1px solid rgba(160,160,160,.62)!important;
        box-shadow:none!important;
        transform:none!important;
      }
      /* Version 3.0.66: Leistungs- und Zusammenfassungskacheln erhalten exakt
         Rahmen und Hintergrund der Raum-Kacheln aus Version 3.0.64. */
      .app .energy-added-device,
      .app .energy-summary-grid .summary-tile{
        border:1px solid rgba(160,160,160,.62)!important;
        border-radius:12px!important;
        background:linear-gradient(125deg,rgba(26,79,98,.30),rgba(10,25,40,.46))!important;
        background-color:rgba(10,25,40,.28)!important;
        box-shadow:none!important;
        backdrop-filter:none!important;
        -webkit-backdrop-filter:none!important;
        transition:none!important;
      }
      .app .energy-added-device:hover,
      .app .energy-summary-grid .summary-tile:hover{
        border:1px solid rgba(160,160,160,.62)!important;
        background:linear-gradient(125deg,rgba(26,79,98,.30),rgba(10,25,40,.46))!important;
        box-shadow:none!important;
        transform:none!important;
      }

      /* 3.0.70: Ursprüngliche volle Kachelbreite wiederherstellen und
         die Raumkacheln etwas kompakter in der Höhe darstellen. */
      .app .area-grid .area-card{
        width:100%!important;
        justify-self:stretch!important;
        box-sizing:border-box!important;
        min-height:68px!important;
      }
      .app .area-grid .area-card .area-card-content{
        min-height:108px!important;
        grid-template-rows:auto minmax(34px,1fr) auto!important;
        row-gap:5px!important;
        padding:2px 0!important;
      }
      .app .area-grid .area-card .area-heading{
        display:flex!important;
        align-items:center!important;
      }
      .app .area-grid .area-card .area-icon{
        display:grid!important;
        place-items:center!important;
        align-self:center!important;
        justify-self:center!important;
        flex:0 0 34px!important;
        width:34px!important;
        height:34px!important;
        margin:0!important;
        transform:none!important;
      }
      @media(max-width:520px){
        .app .area-grid .area-card{min-height:64px!important}
        .app .area-grid .area-card .area-card-content{
          min-height:102px!important;
          grid-template-rows:auto minmax(32px,1fr) auto!important;
          row-gap:4px!important;
        }
      }
      /* Vergleichsangabe tiefer setzen und links an Icon/Hauptwert ausrichten. */
      .app .energy-summary-grid .summary-tile .summary-period-comparison{
        left:13px!important;
        right:auto!important;
        bottom:2px!important;
        margin:0!important;
        text-align:left!important;
        justify-self:start!important;
      }

      /* 3.0.71: Raum-Icons ohne eigene Fläche. Die Positionierung bleibt unverändert. */
      .app .area-grid .area-card .area-icon{background:transparent!important;border:0!important;border-radius:0!important;box-shadow:none!important;filter:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
      .app .area-grid .area-card .area-icon{
        border:0!important;
        border-radius:0!important;
        background:transparent!important;
        box-shadow:none!important;
        -webkit-backdrop-filter:none!important;
        backdrop-filter:none!important;
        filter:none!important;
        transform:translateY(-12px)!important;
      }


      /* 3.0.75: Raum-Icons weitere 3 px nach oben verschieben. */
      .app .area-grid .area-card .area-icon{transform:translateY(-15px)!important}

      /* Licht und Schalter auf Raumseiten nebeneinander; Leistung & Energie folgt darunter. */
      .app .main[data-room-view] .room-light-switch-row{
        display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;
        gap:12px!important;align-items:start!important;width:100%!important
      }
      .app .main[data-room-view] .room-light-switch-row>.room-section{min-width:0!important;margin:14px 0 16px!important}
      .app .main[data-room-view] .room-performance-section{grid-column:1/-1!important;margin-top:8px!important}
      @media(max-width:680px){.app .main[data-room-view] .room-light-switch-row{grid-template-columns:1fr!important}}

      /* Licht und Schalter im Raum-Popup nebeneinander; andere Widgets bleiben volle Breite. */
      .app .room-modal[data-room-area]{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;align-content:start!important;column-gap:14px!important}
      .app .room-modal[data-room-area]>.room-modal-head{grid-column:1/-1!important}
      .app .room-modal[data-room-area]>.room-popup-widget[data-room-widget="lights"],
      .app .room-modal[data-room-area]>.room-popup-widget[data-room-widget="switches"]{grid-column:span 1!important;min-width:0!important}
      .app .room-modal[data-room-area]>.room-popup-widget:not([data-room-widget="lights"]):not([data-room-widget="switches"]){grid-column:1/-1!important}
      @media(max-width:680px){.app .room-modal[data-room-area]{grid-template-columns:1fr!important}.app .room-modal[data-room-area]>.room-popup-widget{grid-column:1/-1!important}}

      .energy-breakdown-orbit{position:relative;width:min(100%,560px);margin:8px auto 0}
      .energy-breakdown-orbit svg{display:block;width:100%;height:auto;overflow:visible}
      .energy-breakdown-callout-name{font-size:11px;font-weight:650;paint-order:stroke;stroke:rgba(8,15,25,.75);stroke-width:2px;stroke-linejoin:round}
      .energy-breakdown-callout-value{font-size:10px;font-weight:700}
      .energy-breakdown-panel .energy-breakdown-total{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:flex;align-items:center;justify-content:center;flex-direction:column;pointer-events:none;text-align:center}
      .energy-breakdown-panel .energy-breakdown-total strong{font-size:20px;line-height:1.15;color:#f1f7ff;font-variant-numeric:tabular-nums}
      .energy-breakdown-panel .energy-breakdown-total small{font-size:10px;color:#b8cbe0}
      @media(max-width:520px){.energy-breakdown-callout-name{font-size:10px}.energy-breakdown-callout-value{font-size:9px}}

      /* Energiekacheln erhalten exakt Rahmen und Hintergrund der Raum-Kacheln. */
      .app .energy-added-device,
      .app .energy-summary-grid .summary-tile{
        border:1px solid rgba(160,160,160,.62)!important;
        border-radius:20px!important;
        background:linear-gradient(145deg,rgba(18,31,47,.34),rgba(6,13,24,.40))!important;
        background-color:transparent!important;
        box-shadow:none!important;
        backdrop-filter:none!important;
        -webkit-backdrop-filter:none!important;
        transition:none!important
      }
      .app .energy-added-device:hover,
      .app .energy-summary-grid .summary-tile:hover{
        border:1px solid rgba(160,160,160,.62)!important;
        background:linear-gradient(145deg,rgba(18,31,47,.34),rgba(6,13,24,.40))!important;
        box-shadow:none!important;transform:none!important
      }
    `;
  }

  getCardSize() { return 12; }
  static getConfigElement() { return document.createElement("smart-home-pro-card-editor"); }
  static getStubConfig() { return { title: "Smart Home Pro" }; }
}

class SmartHomeProCardEditor extends HTMLElement {
  setConfig(config) { this._config = config; this.render(); }
  set hass(hass) { this._hass = hass; }
  render() {
    if (!this._config || !this.shadowRoot) return;
    const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
    this.shadowRoot.innerHTML = `<style>div{display:grid;gap:8px}label{display:grid;gap:4px}</style><div><label>Titel<input id="title" value="${escapeHtml(this._config.title || "Smart Home Pro")}"></label><label>Wetter-Entität (optional)<input id="weather_entity" value="${escapeHtml(this._config.weather_entity || "")}" placeholder="weather.home"></label><label>Benutzername (optional)<input id="user_name" value="${escapeHtml(this._config.user_name || "")}" placeholder="Automatisch aus Home Assistant"></label></div>`;
    this.shadowRoot.querySelectorAll("input").forEach(input => input.addEventListener("change", () => {
      this._config = { ...this._config, [input.id]: input.value };
      this.dispatchEvent(new CustomEvent("config-changed", { bubbles: true, composed: true, detail: { config: this._config } }));
    }));
  }
}
customElements.define("smart-home-pro-card", SmartHomeProCard);
customElements.define("smart-home-pro-card-editor", SmartHomeProCardEditor);
window.customCards = window.customCards || [];
window.customCards.push({ type: "smart-home-pro-card", name: "Smart Home Pro", description: "Dynamisches Dashboard mit automatisch erkannten Home-Assistant-Bereichen und Geräten.", preview: true });
