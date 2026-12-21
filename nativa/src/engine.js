// Motor de Ramón en la app nativa: GPS -> alertas -> luz Bluetooth + pitidos.
// No depende de React, así sigue andando con la pantalla apagada (la pantalla solo se suscribe para dibujar).
// La lógica de radares es la misma de la web (src/core).
import { AppState } from "react-native";
import {
  createHeadingTracker, evaluate as evaluateAlerts, STATE_CODE,
  combine, dropExpired, markRadar, newId, osmMaxspeed, encodeState, BUTTON,
  mergeSettings, BRIGHTNESS,
} from "../../src/core/index.js";
import { KEYS, load, save, loadAll } from "./storage.js";
import { onGps, startGps as startLocation, stopGps as stopLocation } from "./location.js";
import { createLight } from "./light.js";
import { createAlertSound, initAudio, SOUNDS, vibrate } from "./sound.js";
import { cachedBase, refreshBase } from "./data.js";
import { soundInCar } from "../modules/ramon-audio";

const listeners = new Set();
let version = 0;
const emit = () => { version++; for (const l of listeners) l(version); };

// ---------- Estado ----------
export const E = {
  ready: false,
  S: null,                 // ajustes (mismos que la web)
  radars: [], limits: {}, osmLimits: {}, wrong: {},
  base: [], baseInfo: { version: null, file: null, at: null, countries: [] },
  current: null, alert: { state: "" },
  gps: "off", gpsAcc: null, message: "",
  toast: null,             // {text, kind, undo, id}
  demo: null,              // datos de la simulación en curso
  eyesNonce: 0,
};
const heading = createHeadingTracker(), osmPending = new Set();
let lastMark = null, lastWrong = null, toastTimer = null, demoTimer = null;

const saveSettings = () => save(KEYS.settings, E.S);
const saveRadars = () => { save(KEYS.radars, E.radars); emit(); };

// ---------- Salidas ----------
// Dónde pitar (ajuste soundWhere):
//  "auto":  si el iPhone suena por los parlantes del auto (Bluetooth o CarPlay) pita el teléfono y la luz calla;
//           si no, pita la luz (y el teléfono solo cuando no hay luz conectada).
//  "light": solo la luz (el teléfono solo si no hay luz) · "phone": solo el teléfono. Nunca los dos a la vez.
E.inCar = false;
function beepOn() {
  const w = E.S.soundWhere || "auto", lightOn = light.connected;
  if (w === "phone") return { phone: true, light: false };
  if (w === "light") return { phone: !lightOn, light: true };
  return E.inCar ? { phone: true, light: false } : { phone: !lightOn, light: true };
}
const phoneSoundOn = () => !E.S.mute && beepOn().phone;
const sound = createAlertSound({ enabled: phoneSoundOn, redContinuous: () => E.S.redContinuous, vibrate: () => E.S.vibrate && !E.S.mute && AppState.currentState === "active" });
export const light = createLight({ onStatus: lightStatus, onButton: lightButton, autoRetry: () => E.S.lightAuto });

export const isNight = () => { const h = new Date().getHours(); return h >= 20 || h < 7; };
function lightPacket() {
  const S = E.S;
  const b = S.lightBrightness === "auto" ? (isNight() ? BRIGHTNESS.low : 200) : BRIGHTNESS[S.lightBrightness] ?? 200;
  const eyes = { style: S.anim, every: S.every, nonce: E.eyesNonce }, flags = { mute: S.mute || !beepOn().light, redContinuous: S.redContinuous };
  const demo = E.demo;
  if (demo) return encodeState(STATE_CODE[demo.state] || 0, b, flags, {
    dist: demo.state ? demo.dist : null, limit: demo.limit ?? null, speed: demo.speed ?? null, mobile: demo.type === "mobile", gps: true, eyes });
  const r = E.alert.radar, speed = E.current?.speedKmh;
  return encodeState(STATE_CODE[E.alert.state] || 0, b, flags, {
    dist: r ? E.alert.dist : null, limit: r?.limit ?? null, speed: speed == null ? null : speed,
    mobile: r?.type === "mobile", noSense: !!r && r.heading == null, gps: E.gps === "on", eyes,
  });
}
export const lightSend = (force) => { if (E.S && light.connected) light.send(lightPacket(), force); };

// ---------- Alertas ----------
export function evaluate() {
  if (!E.current || !E.S) { emit(); return; }
  const S = E.S;
  E.alert = evaluateAlerts(E.current, combine(E.radars, E.base, E.limits, E.osmLimits), {
    greenRange: S.greenRange, orangeRange: S.orangeRange, margin: S.margin, mode: S.alertMode,
    yellowMargin: S.yellowMargin, prev: E.alert.state, wrongWay: E.wrong,
  });
  const r = E.alert.radar;
  if (r && r.limit == null && !(r.id in E.osmLimits)) lookupLimit(r);
  if (!E.demo) { sound.update(E.alert.state); lightSend(); }
  emit();
}
function lookupLimit(r) {
  if (osmPending.has(r.id)) return;
  osmPending.add(r.id);
  osmMaxspeed(r, r.heading).then((v) => {
    osmPending.delete(r.id);
    if (v == null) return;
    E.osmLimits[r.id] = v; save(KEYS.osmLimits, E.osmLimits);
    const own = E.radars.find((x) => x.id === r.id);
    if (own && own.limit == null && v) {
      own.limit = v; own.limitSrc = "osm"; saveRadars();
      if (lastMark === own.id) toast(`${own.type === "mobile" ? "🚓 Móvil / control" : "📷 Radar fijo"} marcado · ${v} km/h`, own.type);
    }
    evaluate();
  });
}

// ---------- GPS ----------
onGps((c) => {
  if (!E.ready) boot(); // iOS puede despertar la app en segundo plano antes de que se abra la pantalla
  const h = heading.update(c);
  E.current = { lat: c.lat, lon: c.lon, heading: h, speedKmh: c.speed == null ? null : Math.max(0, c.speed * 3.6), accuracy: c.accuracy };
  E.gps = "on"; E.gpsAcc = c.accuracy;
  E.message = h == null ? "Avanzá unos metros para saber tu sentido de marcha." : "";
  evaluate();
}, (err) => { E.message = "GPS: " + (err?.message || "error"); emit(); });

export async function startGps() {
  if (E.gps === "on" || E.gps === "wait") return;
  E.gps = "wait"; E.message = ""; emit();
  const r = await startLocation();
  if (r.state === "on") { if (E.gps === "wait") emit(); checkIdleGps(); return; }
  E.gps = r.state; E.message = r.state === "denied" ? "Sin permiso de ubicación: habilitalo en Ajustes → Ramón → Ubicación." : r.text || "";
  emit();
}
export async function pauseGps() {
  clearTimeout(gpsOffTimer); gpsOffTimer = null;
  await stopLocation();
  heading.reset(); E.current = null; E.alert = { state: "" }; E.gps = "off"; E.gpsAcc = null; E.message = "";
  sound.stop(); lightSend(); emit();
}

// ---------- GPS solo en el auto ----------
// Al subir: la luz se prende con el USB, iOS reconecta (y despierta a Ramón si estaba dormida) y se prende el GPS.
// Al bajar: con Ramón en segundo plano y sin luz por 3 minutos, se apaga el GPS (no gasta batería todo el día).
// Con la app a la vista el GPS sigue (para mirar o probar sin la luz).
let gpsOffTimer = null;
const LIGHT_GONE_MS = 3 * 60 * 1000;
export function checkIdleGps() {
  if (!E.S) return;
  const idle = E.S.gpsOnlyInCar && light.known && !light.connected && AppState.currentState !== "active" && E.gps !== "off" && !E.demo;
  if (!idle) { clearTimeout(gpsOffTimer); gpsOffTimer = null; return; }
  if (!gpsOffTimer) gpsOffTimer = setTimeout(() => { gpsOffTimer = null; if (!light.connected && AppState.currentState !== "active") pauseGps(); }, LIGHT_GONE_MS);
}
AppState.addEventListener("change", () => checkIdleGps());

// ---------- Luz ----------
function lightStatus(st, msg) {
  if (!E.S) return;
  if (st === "on" && E.S.onboarded && E.S.autoStartGps && E.gps === "off") startGps();
  checkIdleGps();
  if (st === "on") {
    if (!E.S.lightKnown) { E.S.lightKnown = true; saveSettings(); }
    lightSend(true); toast("💡 Luz conectada", "fixed");
  }
  if (msg && st !== "on" && st !== "connecting") E.message = msg;
  if (st === "on" && /luz/i.test(E.message)) E.message = "";
  emit();
}
function lightButton(v) {
  if (v === BUTTON.FIXED || v === BUTTON.MOBILE) {
    if (!E.current) { toast("Esperando el GPS para marcar", "warn"); return; }
    lastWrong = null; mark(v === BUTTON.MOBILE ? "mobile" : "fixed", { ...E.current });
  } else if (v === BUTTON.WRONG_WAY) {
    if (canWrongWay()) wrongWay(); else toast("No hay radar sin sentido para descartar", "info");
  }
}
// Latido cada 3 s: si la luz no recibe nada en 20 s se pone azul. De paso se mira si el sonido sale por el auto.
setInterval(() => {
  const car = soundInCar();
  if (car !== E.inCar) { E.inCar = car; emit(); }
  lightSend(true);
}, 3000);

// ---------- Marcar ----------
const TAP_WINDOW = 600, UNDO_MS = 10000;
let tapCount = 0, tapTimer = null, tapSnap = null;
export function toast(text, kind) {
  clearTimeout(toastTimer);
  const undo = !!(lastMark || lastWrong);
  E.toast = { text, kind, undo, id: Date.now() };
  toastTimer = setTimeout(() => { E.toast = null; lastMark = null; lastWrong = null; emit(); }, undo ? UNDO_MS : 3000);
  emit();
}
export function tap() {
  lastWrong = null;
  if (tapCount === 0) {
    if (!E.current) { vibrate("error"); toast("Esperando el GPS para marcar", "warn"); return; }
    tapSnap = { ...E.current };
  }
  tapCount++; vibrate("tap");
  clearTimeout(tapTimer);
  if (tapCount >= 2) finishTap(); else tapTimer = setTimeout(finishTap, TAP_WINDOW);
}
function finishTap() { clearTimeout(tapTimer); const type = tapCount >= 2 ? "mobile" : "fixed", snap = tapSnap; tapCount = 0; tapSnap = null; mark(type, snap); }
function mark(type, snap) {
  const res = markRadar(E.radars, E.base, E.limits, type, snap);
  if (res.error) { vibrate("error"); toast("Sin rumbo todavía: avanzá unos metros y volvé a marcar", "warn"); return; }
  E.radars = res.list; saveRadars();
  if (res.renewed) { lastMark = null; vibrate("ok"); toast(type === "mobile" ? "Control ya marcado: se renovó el vencimiento" : "Ese radar ya estaba marcado", "info"); evaluate(); return; }
  lastMark = res.radar.id; if (res.radar.limit == null) lookupLimit(res.radar);
  vibrate("ok");
  toast(type === "mobile" ? "🚓 Móvil / control marcado · vence en 4 h" : `📷 Radar fijo marcado${res.radar.limit ? ` · ${res.radar.limit} km/h` : " · buscando límite…"}`, type);
  evaluate();
}
export function undo() {
  if (lastWrong) {
    const { id, h } = lastWrong; E.wrong[id] = (E.wrong[id] || []).filter((x) => x !== h); if (!E.wrong[id].length) delete E.wrong[id];
    lastWrong = null; save(KEYS.wrongWay, E.wrong); evaluate(); toast("Listo, vuelve a avisar", "info"); return;
  }
  if (!lastMark) return;
  E.radars = E.radars.filter((r) => r.id !== lastMark); lastMark = null; saveRadars(); evaluate(); toast("Marca deshecha", "info");
}
export const canWrongWay = () => !!E.alert.radar && E.alert.radar.heading == null && E.current?.heading != null;
export function wrongWay() {
  if (!canWrongWay()) return;
  const r = E.alert.radar, h = Math.round(E.current.heading);
  E.wrong[r.id] = [...(E.wrong[r.id] || []), h]; lastWrong = { id: r.id, h }; lastMark = null; save(KEYS.wrongWay, E.wrong);
  vibrate("ok"); toast("✋ No te aviso más este radar en este sentido", "info"); evaluate();
}
export function setLimit(v) {
  const r = E.alert.radar; if (!r) return;
  const own = E.radars.find((x) => x.id === r.id);
  if (own) { own.limit = v; delete own.limitSrc; saveRadars(); } else { E.limits[r.id] = v; save(KEYS.limits, E.limits); }
  toast(`Límite ${v} km/h guardado`, "info"); evaluate();
}
export function setRadarLimit(id, v) {
  const own = E.radars.find((x) => x.id === id); if (!own) return;
  own.limit = v; delete own.limitSrc; saveRadars(); evaluate();
}
export function deleteRadar(id) { E.radars = E.radars.filter((x) => x.id !== id); saveRadars(); evaluate(); }
export function addManual({ type, limit, note }) {
  if (!E.current) { toast("Primero esperá a tener GPS", "warn"); return false; }
  if (E.current.heading == null) { toast("Todavía no tengo el rumbo: avanzá unos metros", "warn"); return false; }
  E.radars.push({ id: newId(), type, heading: E.current.heading, lat: E.current.lat, lon: E.current.lon, limit, note: (note || "").trim(), createdAt: Date.now(), via: "form" });
  saveRadars(); evaluate(); toast("Radar guardado", "fixed"); return true;
}
export function resetWrong() { E.wrong = {}; save(KEYS.wrongWay, E.wrong); evaluate(); }
export function resetLimits() { E.limits = {}; save(KEYS.limits, E.limits); evaluate(); }
export function clearRadars() { E.radars = []; saveRadars(); evaluate(); }

// ---------- Ajustes ----------
export function setSetting(k, v) {
  E.S[k] = v; saveSettings();
  if (k === "gpsOnlyInCar") checkIdleGps();
  if (k === "anim") E.eyesNonce++;
  if (["mute", "anim", "every", "lightBrightness", "redContinuous", "soundWhere"].includes(k)) lightSend();
  if (["greenRange", "orangeRange", "margin", "alertMode", "yellowMargin"].includes(k)) evaluate();
  emit();
}
export function showEyesOnLight() { E.eyesNonce++; lightSend(); }

// ---------- Simulación ("Simular radar") ----------
const mk = (state, dist, speed) => ({ state, dist, speed, limit: 75, type: "fixed" });
const DEMO = { len: 31, at: (s) => s < 7 ? { state: "" } : s < 15 ? mk("green", 480 - ((s - 7) / 8) * 330, 64) : s < 19 ? mk("orange", 150 - ((s - 15) / 4) * 100, 67) : s < 23 ? mk("red", Math.max(0, 50 - ((s - 19) / 4) * 50), 79) : { state: "" } };
export function startDemo() {
  stopDemo(false);
  const t0 = Date.now(); E.demo = { state: "" }; sound.stop(); emit();
  demoTimer = setInterval(() => {
    const s = (Date.now() - t0) / 1000;
    if (s >= DEMO.len) { stopDemo(); return; }
    const nd = DEMO.at(s), was = E.demo.state; E.demo = nd;
    if (was !== nd.state) sound.update(nd.state);
    lightSend(); emit();
  }, 150);
}
export function stopDemo(re = true) {
  clearInterval(demoTimer); demoTimer = null;
  if (!E.demo) return;
  E.demo = null; sound.stop(); if (re) evaluate();
}
export const testSound = () => SOUNDS.test();

// ---------- Datos ----------
function applyBase(b) {
  E.base = b.radars; E.baseInfo = { version: b.version, file: b.file, at: b.at, countries: b.countries };
  evaluate();
}
export async function updateBase(force) {
  const b = await refreshBase(force);
  if (b) applyBase(b);
  else if (force) toast("No pude bajar la base: sin internet o el sitio no responde", "warn");
  return !!b;
}

// ---------- Arranque ----------
let booting = null;
export function boot() {
  booting = booting || (async () => {
    await loadAll();
    E.S = { gpsOnlyInCar: true, ...mergeSettings(load(KEYS.settings, null), null) };
    if (!E.S.soundWhere || E.S.soundWhere === "both") E.S.soundWhere = E.S.phoneSound === false ? "light" : "auto";
    E.inCar = soundInCar();
    E.radars = dropExpired(load(KEYS.radars, [])); E.limits = load(KEYS.limits, {}); E.osmLimits = load(KEYS.osmLimits, {}); E.wrong = load(KEYS.wrongWay, {});
    save(KEYS.radars, E.radars);
    applyBase(cachedBase());
    await initAudio();
    E.ready = true; emit();
    updateBase(false);
    // Si iOS despertó a Ramón en segundo plano (por la luz), el GPS lo prende la luz al conectarse.
    // Si la abriste vos, arranca ya (como en la web).
    const openGps = () => { if (!openedOnce && E.S.onboarded && E.S.autoStartGps) { openedOnce = true; startGps(); } };
    let openedOnce = false;
    if (AppState.currentState === "active") openGps();
    AppState.addEventListener("change", (st) => { if (st === "active") openGps(); });
    if (E.S.lightAuto) light.auto().catch(() => {});
    setInterval(() => { const v = dropExpired(E.radars); if (v.length !== E.radars.length) { E.radars = v; saveRadars(); evaluate(); } }, 60000);
  })();
  return booting;
}
export function finishOnboarding() { E.S.onboarded = true; saveSettings(); startGps(); if (E.S.lightAuto) light.auto().catch(() => {}); emit(); }

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
