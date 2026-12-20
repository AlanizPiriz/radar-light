// Guardado en el teléfono con AsyncStorage. Se lee todo una vez al arrancar (loadAll) y después
// load() es instantáneo, igual que localStorage en la web. Mismas claves que la web.
import AsyncStorage from "@react-native-async-storage/async-storage";

export const KEYS = {
  radars: "radarlight-radars-v2",
  limits: "radarlight-limits-v1",
  osmLimits: "radarlight-osmlimits-v1",
  wrongWay: "radarlight-wrongway-v1",
  settings: "radarlight-settings-v2",
  light: "ramon-light-v1",         // id Bluetooth de la luz conocida
  baseCache: "ramon-base-cache-v1", // última base de radares bajada de internet
};

const mem = {};
let ready = null;

export function loadAll() {
  ready = ready || AsyncStorage.multiGet(Object.values(KEYS)).then((pairs) => {
    for (const [k, v] of pairs) { try { if (v != null) mem[k] = JSON.parse(v); } catch {} }
  }).catch(() => {});
  return ready;
}
export function load(key, fallback) { return key in mem ? mem[key] : fallback; }
export function save(key, value) {
  mem[key] = value;
  AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => {});
}
export function remove(key) { delete mem[key]; AsyncStorage.removeItem(key).catch(() => {}); }
