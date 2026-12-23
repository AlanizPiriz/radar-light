// Motor de Ramón en la app nativa: GPS -> alertas -> luz Bluetooth + pitidos.
// No depende de React, así sigue andando con la pantalla apagada (la pantalla solo se suscribe para dibujar).
// La lógica de radares es la misma de la web (src/core).
import { AppState } from "react-native";
import {
  createHeadingTracker, evaluate as evaluateAlerts, STATE_CODE,
  combine, dropExpired, markRadar, newId, osmMaxspeed, encodeState, BUTTON,
  mergeSettings, BRIGHTNESS, createPassedTracker, elegirAccesorio, esCarnaval, pascua,
} from "../../src/core/index.js";
import { KEYS, load, save, loadAll } from "./storage.js";
import { onGps, startGps as startLocation, stopGps as stopLocation } from "./location.js";
import { createLight } from "./light.js";
import { createAlertSound, initAudio, SOUNDS, vibrate, say, hasVoice, setPromptMode } from "./sound.js";
import { cachedBase, refreshBase } from "./data.js";
import { soundInCar, otherAudioPlaying } from "../modules/ramon-audio";
import { liveUpdate, liveEnd } from "./live.js";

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
  // 2.0.4
  acc: "",                 // accesorio que lleva Ramón ahora (src/core/accesorio.js)
  rain: false,             // llueve donde estás (open-meteo)
  sleeping: false,         // parado hace rato -> Ramón se duerme
  reacNow: null,           // {key, until} reacción en curso (zafaste, susto, cansado)
  reacNonce: 0,
  ask: null,               // {id, until} "¿Sigue ahí?" para un móvil / control tuyo
};
const passed = createPassedTracker();
const heading = createHeadingTracker(), osmPending = new Set();
let lastMark = null, lastWrong = null, lastRemoved = null, toastTimer = null, demoTimer = null;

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
  // 2.0.4: con "la radio del auto, que pite la luz": si en el celular no suena nada (ej. radio FM), pita la luz
  if (E.inCar && E.S.radioToLight && lightOn && !otherAudioPlaying()) return { phone: false, light: true };
  return E.inCar ? { phone: true, light: false } : { phone: !lightOn, light: true };
}
const phoneSoundOn = () => !E.S.mute && beepOn().phone;
const sound = createAlertSound({ enabled: phoneSoundOn, redContinuous: () => E.S.redContinuous, speak: speakAlert, vibrate: () => E.S.vibrate && !E.S.mute && AppState.currentState === "active" });

// Modo de audio (2.0.6): "aviso de navegación" (CarPlay lo mezcla con la radio, pero más bajo) solo en el auto
// cuando el celular no está reproduciendo nada (radio FM o silencio). Con música del celular o fuera del auto:
// volumen normal (la música baja un poco mientras habla y vuelve). Ajuste "Volumen de Ramón": "loud" = siempre normal.
setPromptMode(() => !!E.S && E.S.voiceVolume !== "loud" && E.inCar && !otherAudioPlaying());

// ---------- Voz de Ramón (2.0.4) ----------
// Habla por el teléfono (nunca la luz). Solo si el sonido va al teléfono (ver beepOn) y la voz está elegida.
const voiceOn = () => !!E.S && E.S.voice && E.S.voice !== "off" && hasVoice(E.S.voice) && phoneSoundOn();
export const sayNow = (phrase) => voiceOn() && say(E.S.voice, phrase);
const LIMITES_CON_VOZ = [45, 60, 75, 90, 110];
function speakAlert(state, prev) {
  if (!voiceOn() || E.demo && !state) return false;
  const r = E.demo ? { type: E.demo.type, limit: E.demo.limit } : E.alert.radar, d = E.demo ? E.demo.dist : E.alert.dist;
  if (state === "green") {
    if (prev === "orange" || prev === "red") return say(E.S.voice, "bien");
    if (r?.type === "mobile") return say(E.S.voice, "movil");
    if (LIMITES_CON_VOZ.includes(r?.limit)) return say(E.S.voice, `radar-limite-${r.limit}`);
    return say(E.S.voice, d > 400 ? "radar-500" : d > 200 ? "radar-300" : d > 70 ? "radar-150" : "radar-cerca");
  }
  if (state === "orange") return say(E.S.voice, E.S.alertMode === "speed" ? "naranja" : "radar-150");
  if (state === "red") return say(E.S.voice, "rojo");
  return false;
}
export const light = createLight({ onStatus: lightStatus, onButton: lightButton, autoRetry: () => E.S.lightAuto });

export const isNight = () => { const h = new Date().getHours(); return h >= 20 || h < 7; };
function lightPacket() {
  const S = E.S;
  const b = S.lightBrightness === "auto" ? (isNight() ? BRIGHTNESS.low : 200) : BRIGHTNESS[S.lightBrightness] ?? 200;
  const anims = S.animations !== false;
  const eyes = { style: S.anim, every: anims ? S.every : 0, nonce: E.eyesNonce }, extra = { acc: E.acc, reac: anims ? reacKey() : "", nonce: E.reacNonce }, flags = { mute: S.mute || !beepOn().light, redContinuous: S.redContinuous };
  const demo = E.demo;
  if (demo) return encodeState(STATE_CODE[demo.state] || 0, b, flags, {
    dist: demo.state ? demo.dist : null, limit: demo.limit ?? null, speed: demo.speed ?? null, mobile: demo.type === "mobile", gps: true, eyes, extra });
  const r = E.alert.radar, speed = E.current?.speedKmh;
  return encodeState(STATE_CODE[E.alert.state] || 0, b, flags, {
    dist: r ? E.alert.dist : null, limit: r?.limit ?? null, speed: speed == null ? null : speed,
    mobile: r?.type === "mobile", noSense: !!r && r.heading == null, gps: E.gps === "on", eyes, extra,
  });
}
export const lightSend = (force) => { if (E.S && light.connected) light.send(lightPacket(), force); };

// ---------- Alertas ----------
export function evaluate() {
  if (!E.current || !E.S) { emit(); return; }
  const S = E.S;
  E.combined = combine(E.radars, E.base, E.limits, E.osmLimits);
  E.alert = evaluateAlerts(E.current, E.combined, {
    greenRange: S.greenRange, orangeRange: S.orangeRange, margin: S.margin, mode: S.alertMode,
    yellowMargin: S.yellowMargin, prev: E.alert.state, wrongWay: E.wrong, skip: passed.skip,
  });
  const r = E.alert.radar;
  if (r && r.limit == null && !(r.id in E.osmLimits)) lookupLimit(r);
  if (!E.demo) { sound.update(E.alert.state); lightSend(); liveUpdate(E); }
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
  const ev = E.ready && !E.demo ? passed.update(E.current, E.alert, E.combined) : null;
  evaluate();
  if (ev) onPassed(ev);
  if (E.ready) { motion(E.current); checkRain(); }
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
  heading.reset(); passed.reset(); E.current = null; E.alert = { state: "" }; E.gps = "off"; E.gpsAcc = null; E.message = "";
  E.sleeping = false; stillSince = null;
  sound.stop(); lightSend(); liveEnd(); emit();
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
AppState.addEventListener("change", (st) => { checkIdleGps(); if (st === "active" && E.ready) liveUpdate(E); });

// ---------- Luz ----------
function lightStatus(st, msg) {
  if (!E.S) return;
  if (st === "on" && E.S.onboarded && E.S.autoStartGps && E.gps === "off") startGps();
  checkIdleGps();
  if (st === "on") {
    if (!E.S.lightKnown) { E.S.lightKnown = true; saveSettings(); }
    lightSend(true); toast("💡 Luz conectada", "fixed");
    setTimeout(greet, 4000);   // espera a saber si el teléfono suena por el auto
  }
  if (st === "lost" && E.current?.speedKmh > 20) sayNow("luz-perdida");
  if (msg && st !== "on" && st !== "connecting") E.message = msg;
  if (st === "on" && /luz/i.test(E.message)) E.message = "";
  emit();
}
function lightButton(v) {
  if (E.ask && (v === BUTTON.FIXED || v === BUTTON.MOBILE)) { answerAsk(true); return; }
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
  if (E.reacNow && Date.now() > E.reacNow.until) { E.reacNow = null; emit(); }
  if (E.ask && Date.now() > E.ask.until) answerAsk(false, true);
  lightSend(true);
}, 3000);

// ---------- Marcar ----------
const TAP_WINDOW = 600, UNDO_MS = 10000;
let tapCount = 0, tapTimer = null, tapSnap = null;
export function toast(text, kind) {
  clearTimeout(toastTimer);
  const undo = !!(lastMark || lastWrong || lastRemoved);
  E.toast = { text, kind, undo, id: Date.now() };
  toastTimer = setTimeout(() => { E.toast = null; lastMark = null; lastWrong = null; lastRemoved = null; emit(); }, undo ? UNDO_MS : 3000);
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
  vibrate("ok"); sayNow(type === "mobile" ? "marcado-movil" : "marcado-fijo");
  toast(type === "mobile" ? "🚓 Móvil / control marcado · vence en 4 h" : `📷 Radar fijo marcado${res.radar.limit ? ` · ${res.radar.limit} km/h` : " · buscando límite…"}`, type);
  evaluate();
}
export function undo() {
  if (lastRemoved) { E.radars.push(lastRemoved); lastRemoved = null; saveRadars(); evaluate(); toast("Listo, lo dejé", "info"); return; }
  if (lastWrong) {
    const { id, h } = lastWrong; E.wrong[id] = (E.wrong[id] || []).filter((x) => x !== h); if (!E.wrong[id].length) delete E.wrong[id];
    lastWrong = null; save(KEYS.wrongWay, E.wrong); evaluate(); toast("Listo, vuelve a avisar", "info"); return;
  }
  if (!lastMark) return;
  E.radars = E.radars.filter((r) => r.id !== lastMark); lastMark = null; saveRadars(); evaluate(); toast("Marca deshecha", "info"); sayNow("deshecho");
}
export const canWrongWay = () => !!E.alert.radar && E.alert.radar.heading == null && E.current?.heading != null;
export function wrongWay() {
  if (!canWrongWay()) return;
  const r = E.alert.radar, h = Math.round(E.current.heading);
  E.wrong[r.id] = [...(E.wrong[r.id] || []), h]; lastWrong = { id: r.id, h }; lastMark = null; save(KEYS.wrongWay, E.wrong);
  vibrate("ok"); sayNow("no-es-mi-sentido"); toast("✋ No te aviso más este radar en este sentido", "info"); evaluate();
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
  if (k === "liveCard" && !v) liveEnd();
  if (k === "anim") E.eyesNonce++;
  if (k === "accesorio") { updateAcc(); E.eyesNonce++; }
  if (["mute", "anim", "every", "lightBrightness", "redContinuous", "soundWhere", "radioToLight", "animations"].includes(k)) lightSend();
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
export const testVoice = () => { if (!say(E.S.voice === "off" ? "jacinto" : E.S.voice, "zafaste")) SOUNDS.test(); react("zafaste"); };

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
    E.S = { gpsOnlyInCar: true, voice: "jacinto", accesorio: "auto", radioToLight: false, animations: true, voiceVolume: "auto", ...mergeSettings(load(KEYS.settings, null), null) };
    if (!E.S.soundWhere || E.S.soundWhere === "both") E.S.soundWhere = E.S.phoneSound === false ? "light" : "auto";
    E.inCar = soundInCar();
    E.radars = dropExpired(load(KEYS.radars, [])); E.limits = load(KEYS.limits, {}); E.osmLimits = load(KEYS.osmLimits, {}); E.wrong = load(KEYS.wrongWay, {});
    save(KEYS.radars, E.radars);
    applyBase(cachedBase());
    updateAcc(); setInterval(updateAcc, 60000);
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

// ---------- Radar ya pasado: ¡Zafaste! y "¿Sigue ahí?" (2.0.4) ----------
const ASK_MS = 15000, ASK_MIN_AGE = 3 * 60 * 1000;
function onPassed({ passed: r, state }) {
  const own = E.radars.find((x) => x.id === r.id);
  if (own && own.type === "mobile" && Date.now() - own.createdAt > ASK_MIN_AGE) { askStillThere(own); return; }
  if (state === "red") { sayNow("pasaste-rojo"); return; }
  react("zafaste"); sayNow("zafaste");
}
function askStillThere(r) {
  E.ask = { id: r.id, until: Date.now() + ASK_MS };
  if (!sayNow("sigue-ahi")) SOUNDS.test();
  vibrate("orange"); emit();
}
/** yes: sigue (se renueva 4 h) · no / sin respuesta: se borra (con Deshacer). */
export function answerAsk(yes, timeout = false) {
  const a = E.ask; if (!a) return;
  E.ask = null;
  const r = E.radars.find((x) => x.id === a.id);
  if (!r) { emit(); return; }
  if (yes) { r.createdAt = Date.now(); saveRadars(); sayNow("gracias"); vibrate("ok"); toast("🚓 Gracias: queda marcado 4 h más", "mobile"); }
  else { E.radars = E.radars.filter((x) => x.id !== a.id); lastRemoved = r; lastMark = null; lastWrong = null; saveRadars(); toast(timeout ? "No contestaste: borré ese control" : "Listo, borré ese control", "info"); }
  evaluate();
}

// ---------- Reacciones de Ramón (2.0.4): se duerme, susto, ¡Zafaste!, cansado ----------
/** Accesorio y reacción para dibujar a Ramón en la app. */
export const currentExtras = () => ({ acc: E.acc, reac: reacKey() });
function reacKey() {
  if (E.reacNow && Date.now() < E.reacNow.until) return E.reacNow.key;
  return E.sleeping ? "duerme" : "";
}
export function react(key, ms = 3500) {
  if (E.S?.animations === false) return;   // "sin distracciones"
  E.reacNow = { key, until: Date.now() + ms }; E.reacNonce = (E.reacNonce + 1) & 255;
  lightSend(true); emit();
}
let prevSpeed = null, prevAt = 0, lastSusto = 0, stillSince = null, tripStart = null, lastMove = 0, cansadoAt = 0;
const SLEEP_AFTER = 2 * 60 * 1000, TRIP_GAP = 15 * 60 * 1000, CANSADO_1 = 2 * 3600 * 1000, CANSADO_CADA = 3600 * 1000;
function motion(c) {
  const v = c?.speedKmh, now = Date.now();
  if (v == null) return;
  // susto: frenada fuerte (más de 11 km/h menos por segundo, viniendo a más de 30)
  if (prevSpeed != null && now - prevAt < 2500) {
    const dec = (prevSpeed - v) / Math.max(0.5, (now - prevAt) / 1000);
    if (dec >= 11 && prevSpeed >= 30 && now - lastSusto > 60000) { lastSusto = now; react("susto", 3000); }
  }
  prevSpeed = v; prevAt = now;
  // dormido: parado más de 2 minutos
  if (v < 3) { stillSince = stillSince || now; if (!E.sleeping && now - stillSince > SLEEP_AFTER) { E.sleeping = true; lightSend(true); emit(); } }
  else if (v > 8) { stillSince = null; if (E.sleeping) { E.sleeping = false; lightSend(true); emit(); } }
  // cansado: 2 h manejando (paradas de menos de 15 min no cortan el viaje); después cada 1 h
  if (v > 15) {
    if (!tripStart || now - lastMove > TRIP_GAP) { tripStart = now; cansadoAt = now + CANSADO_1; }
    lastMove = now;
    if (cansadoAt && now >= cansadoAt) { cansadoAt = now + CANSADO_CADA; react("cansado", 4500); sayNow("cansado"); }
  }
}

// ---------- Accesorio y clima (2.0.4) ----------
let lastRainCheck = 0, rainSaid = "";
export function updateAcc() {
  if (!E.S) return;
  const a = elegirAccesorio(new Date(), { setting: E.S.accesorio ?? "auto", lluvia: E.rain });
  if (a !== E.acc) {
    E.acc = a; lightSend(true); emit();
    const hoy = new Date().toDateString();
    if (a === "lluvia" && E.current?.speedKmh > 10 && rainSaid !== hoy) { rainSaid = hoy; sayNow("lluvia"); }
  }
}
// Una consulta cada 30 min mientras anda el GPS (ubicación redondeada a ~1 km). Sin clave, gratis: open-meteo.com
async function checkRain() {
  if (!E.current || (E.S.accesorio ?? "auto") !== "auto" || Date.now() - lastRainCheck < 30 * 60 * 1000) return;
  lastRainCheck = Date.now();
  try {
    const { lat, lon } = E.current;
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&current=precipitation,weather_code`);
    const j = await r.json(), c = j?.current || {}, w = c.weather_code;
    E.rain = (c.precipitation ?? 0) >= 0.1 || (w >= 51 && w <= 67) || (w >= 80 && w <= 82) || (w >= 95);
    updateAcc();
  } catch { lastRainCheck = Date.now() - 25 * 60 * 1000; }   // sin internet: reintenta en 5 min
}

// ---------- Saludo al conectar la luz (2.0.4) ----------
let lastHello = 0;
function greet(intentos = 0) {
  if (!light.connected || Date.now() - lastHello < 30 * 60 * 1000) return;
  E.inCar = soundInCar();
  const d = new Date(), m = d.getMonth() + 1, dia = d.getDate(), h = d.getHours();
  const p = pascua(d.getFullYear()), hoy = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const carnaval = hoy === p.getTime() - 48 * 86400000 || hoy === p.getTime() - 47 * 86400000;
  const frase = m === 12 && (dia === 24 || dia === 25) ? "navidad" : m === 1 && dia === 1 ? "anio-nuevo" : carnaval ? "carnaval"
    : h >= 5 && h < 12 ? "hola-manana" : h >= 12 && h < 20 ? "hola-tarde" : "hola-noche";
  // si todavía no puede hablar (el audio del auto no está listo), reintenta cada 5 s durante 1 minuto
  if (sayNow(frase)) lastHello = Date.now();
  else if (intentos < 12) setTimeout(() => greet(intentos + 1), 5000);
}
