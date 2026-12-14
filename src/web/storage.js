// Guardado en el teléfono (localStorage). En la app nativa esto se reemplaza por AsyncStorage / MMKV.
export const KEYS = {
  radars: "radarlight-radars-v2",
  limits: "radarlight-limits-v1",
  osmLimits: "radarlight-osmlimits-v1",
  wrongWay: "radarlight-wrongway-v1",
  settings: "radarlight-settings-v2",
  legacyScreen: "radarlight-settings-v1",
};

export function load(key, fallback) {
  try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); } catch { return fallback; }
}
export function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}
export function remove(key) { try { localStorage.removeItem(key); } catch {} }
