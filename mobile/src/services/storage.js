const STORAGE_KEY = 'ehsaas_f1_settings_v1';

export const DEFAULT_SETTINGS = {
  team: 'w11',
  controlMode: 'tilt',
  hudMode: 'casual',
  speedUnit: 'kmh',
  lockAngle: 120,
  deadzone: 1,
  sensitivity: 1.2,
  zeroOffset: 0,
  haptics: true,
  pcIp: '192.168.1.42',
  pin: '',
  udpPort: 20777,
  wsPort: 8080,
  telemetryRate: 60
};

let currentSettings = loadFromStorage();
const listeners = new Set();

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function getSettings() {
  return { ...currentSettings };
}

export function saveSettings(partial) {
  currentSettings = { ...currentSettings, ...partial };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(currentSettings));
  } catch {
    // Ignore storage quota errors in restricted webviews
  }
  listeners.forEach((fn) => fn(getSettings()));
  return getSettings();
}

export function subscribeSettings(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
