// Ramón (antes Radar Light) · app web (PWA)
// Este archivo solo conecta piezas: la lógica está en src/core (reutilizable en Android/iPhone),
// el GPS, Bluetooth y sonido en src/web, y la pantalla completa en src/screen.
import {
  createHeadingTracker, evaluate as evaluateAlerts, STATE_CODE,
  combine, dropExpired, markRadar, parseBase, mergeBases, MOBILE_TTL, newId,
  osmMaxspeed, formatDistance, encodeState, BUTTON,
  mergeSettings, BRIGHTNESS, DEFAULT_SETTINGS,
} from "../core/index.js";
import { KEYS, load, save } from "./storage.js";
import { watchGps, gpsPermission, keepAwake, releaseAwake } from "./gps.js";
import { createLight, lightSupported, canAutoReconnect } from "./light-ble.js";
import { createAlertSound, unlockAudio, SOUNDS, vibrate } from "./sound.js";
import { createMenu } from "./menu.js";
import { createScreen } from "../screen/screen.js";

export const VERSION = "1.5.0";
const $ = (id) => document.getElementById(id);
// Una lista por país: de cada una se usa el primer archivo que exista. Por ahora se cargan todos los países juntos.
const DATA_URLS = [
  ["data/radars-uy.json", "radars-uy.json", "data/radars-ejemplo.json"], // Uruguay
  ["data/radars-ar.json"], // Argentina
];
const SPEEDS = [30, 45, 60, 75, 90, 105, 110, 120];
const TAP_WINDOW = 600, UNDO_MS = 10000;

// ---------- Estado ----------
const S = mergeSettings(load(KEYS.settings, null), load(KEYS.legacyScreen, null));
let radars = dropExpired(load(KEYS.radars, []));
let limits = load(KEYS.limits, {}), osmLimits = load(KEYS.osmLimits, {}), wrong = load(KEYS.wrongWay, {});
let base = [], baseInfo = { version: null, file: null };
let current = null, alert = { state: "" }, stopGps = null, gpsState = "off", gpsAcc = null;
const heading = createHeadingTracker(), osmPending = new Set();

const saveSettings = () => save(KEYS.settings, S);
const saveRadars = () => { save(KEYS.radars, radars); menu.rerender(); };

// ---------- Salidas: pantalla completa, sonido, luz ----------
const screen = createScreen({ settings: () => S, onDemoState: (st) => sound.update(st), onDemoData: () => lightSend() });
let eyesNonce = 0; // cambia para que la luz con pantalla pase los ojos enseguida
const phoneSoundOn = () => !S.mute && S.phoneSound && (S.phoneSoundWithLight || !light.connected);
const sound = createAlertSound({ enabled: phoneSoundOn, redContinuous: () => S.redContinuous, vibrate: () => S.vibrate && !S.mute });
const light = createLight({ onStatus: lightStatus, onButton: lightButton, autoRetry: () => S.lightAuto });

function isNight() { const h = new Date().getHours(); return h >= 20 || h < 7; }
function lightPacket() {
  const b = S.lightBrightness === "auto" ? (isNight() ? BRIGHTNESS.low : 200) : BRIGHTNESS[S.lightBrightness] ?? 200;
  const eyes = { style: S.anim, every: S.every, nonce: eyesNonce }, flags = { mute: S.mute, redContinuous: S.redContinuous };
  const demo = screen.demoData; // "Simular radar": la luz muestra lo mismo que la simulación
  if (demo) return encodeState(STATE_CODE[demo.state] || 0, b, flags, {
    dist: demo.state ? demo.dist : null, limit: demo.limit ?? null, speed: demo.speed ?? null, mobile: demo.type === "mobile", gps: true, eyes });
  const r = alert.radar, speed = current?.speedKmh;
  return encodeState(STATE_CODE[alert.state] || 0, b, flags, {
    dist: r ? alert.dist : null, limit: r?.limit ?? null, speed: speed == null ? null : speed,
    mobile: r?.type === "mobile", noSense: !!r && r.heading == null, gps: gpsState === "on", eyes,
  });
}
const lightSend = (force) => light.send(lightPacket(), force);
setInterval(() => lightSend(true), 3000); // latido: si la luz no recibe nada en 20 s se pone azul

// ---------- Evaluación de alertas ----------
function evaluate() {
  if (!current) return;
  alert = evaluateAlerts(current, combine(radars, base, limits, osmLimits), { greenRange: S.greenRange, orangeRange: S.orangeRange, margin: S.margin, mode: S.alertMode, yellowMargin: S.yellowMargin, prev: alert.state, wrongWay: wrong });
  const { state, radar: r, dist: d } = alert;
  $("speed").textContent = current.speedKmh == null ? "—" : Math.round(current.speedKmh);
  sound.update(state); lightSend();
  if (!r) {
    $("wrongWay").hidden = true; $("sign").hidden = true; $("limitRow").hidden = true; $("heroDist").hidden = true;
    $("limit").textContent = "—"; $("distance").textContent = "Ramón está atento"; radarCard(null);
    setHero("", "EN ESPERA", `Sin radares adelante a menos de ${formatDistance(S.greenRange)}`, `Avisa a ${formatDistance(S.greenRange)} del radar`);
    screen.update({ state: "", speed: current.speedKmh });
    return;
  }
  if (r.limit == null && !(r.id in osmLimits)) lookupLimit(r);
  $("wrongWay").hidden = r.heading != null;
  $("sign").hidden = false; $("signVal").textContent = r.limit ?? "?"; $("sign").classList.toggle("unknown", r.limit == null);
  $("limitRow").hidden = !(r.src || r.limit == null || r.limitSrc === "osm");
  $("limit").textContent = r.limit != null ? r.limit + " km/h" : "Sin dato";
  $("distance").textContent = "A " + formatDistance(d); radarCard(r); $("heroDist").hidden = false; $("heroDistVal").textContent = formatDistance(d);
  const ok = r.note ? "Venís bien · " + r.note : "Venís bien";
  const bySpeed = S.alertMode === "speed" && r.limit != null && current.speedKmh != null;
  if (state === "red") setHero("red", bySpeed ? "TE PASASTE DEL LÍMITE" : "VELOCIDAD ALTA", "Reducí la velocidad de forma segura", "ROJO · alerta preventiva");
  else if (state === "orange") setHero("orange", bySpeed ? "CERCA DEL LÍMITE" : "RADAR PRÓXIMO", bySpeed ? "Radar adelante · cuidá la velocidad" : ok, bySpeed ? `NARANJA · a ${S.yellowMargin} km/h del límite` : `NARANJA · ${S.orangeRange} m`);
  else setHero("green", "RADAR ADELANTE", ok, bySpeed ? "VERDE · vas bien" : `VERDE · ${S.greenRange} m`);
  screen.update({ state, speed: current.speedKmh, limit: r.limit, dist: d, type: r.type || "fixed", noSense: r.heading == null });
}
function radarCard(r) {
  $("rcard").classList.toggle("on", !!r);
  $("rcKind").textContent = !r ? "Sin radares adelante" : (r.type === "mobile" ? "Radar móvil o control" : "Radar fijo") + (r.heading == null ? " · sentido ?" : "");
  $("rcIcon").classList.toggle("mobile", r?.type === "mobile");
}
function setHero(c, t, d, m) {
  $("hero").className = "hero" + (c ? " " + c : ""); document.body.dataset.state = c || "";
  $("status").textContent = t; $("description").textContent = d; $("mode").textContent = m;
}
function lookupLimit(r) {
  if (osmPending.has(r.id) || !navigator.onLine) return;
  osmPending.add(r.id);
  osmMaxspeed(r, r.heading).then((v) => {
    osmPending.delete(r.id);
    if (v == null) return;
    osmLimits[r.id] = v; save(KEYS.osmLimits, osmLimits);
    const own = radars.find((x) => x.id === r.id);
    if (own && own.limit == null && v) { own.limit = v; own.limitSrc = "osm"; saveRadars(); if (lastMark === own.id) toast(`${own.type === "mobile" ? "🚓 Móvil / control" : "📷 Radar fijo"} marcado · ${v} km/h`, own.type); }
    evaluate();
  });
}

// ---------- GPS (arranca solo) ----------
function setGps(st, acc) {
  gpsState = st; gpsAcc = acc ?? null;
  const chip = $("gpsChip"); chip.dataset.s = st;
  chip.querySelector("span").textContent = st === "on" ? `GPS ±${Math.round(acc)} m` : st === "wait" ? "Buscando GPS" : st === "denied" ? "Sin permiso" : "GPS apagado";
  screen.setGps(st === "on", acc);
  if (st !== "on" && !current) setHero("", "EN ESPERA", st === "denied" ? "Sin permiso de ubicación: habilitalo en los ajustes del navegador" : st === "wait" ? "Buscando señal de GPS…" : "GPS en pausa", "");
  menu.rerender();
}
function startGps() {
  if (stopGps) return;
  setGps("wait");
  stopGps = watchGps((c) => {
    const h = heading.update(c);
    current = { lat: c.lat, lon: c.lon, heading: h, speedKmh: c.speed == null ? null : Math.max(0, c.speed * 3.6), accuracy: c.accuracy };
    if (gpsState !== "on" || Math.abs((gpsAcc ?? 0) - c.accuracy) >= 3) setGps("on", c.accuracy);
    $("message").textContent = h == null ? "Avanzá unos metros para saber tu sentido de marcha." : "";
    evaluate();
  }, (e) => {
    if (e.code === 3) { setGps("wait"); return; } // se sigue intentando
    stopGps?.(); stopGps = null; releaseAwake();
    setGps(e.code === 1 ? "denied" : "off"); $("message").textContent = e.text;
  });
  keepAwake();
}
function pauseGps() {
  stopGps?.(); stopGps = null; releaseAwake(); heading.reset(); current = null; alert = { state: "" };
  sound.stop(); lightSend(); screen.update({ state: "" }); setGps("off"); $("message").textContent = "";
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && stopGps) keepAwake(); });

// ---------- Luz Bluetooth (un solo botón) ----------
function lightStatus(st, msg) {
  const chip = $("lightChip"); chip.dataset.s = st;
  chip.querySelector("span").textContent = { on: "Luz", connecting: "Conectando…", lost: "Reconectando…", unsupported: "Sin Bluetooth" }[st] || "Conectar luz";
  chip.classList.toggle("cta", st === "off" && S.lightKnown);
  if (st === "on") { if (!S.lightKnown) { S.lightKnown = true; saveSettings(); } lightSend(true); }
  if (msg && st !== "on" && st !== "connecting") $("message").textContent = msg;
  if (st === "on") toast("💡 Luz conectada", "fixed");
  screen.setLight(st === "on"); menu.rerender();
}
function lightButton(v) {
  if (v === BUTTON.FIXED || v === BUTTON.MOBILE) { if (!current) { toast("Esperando el GPS para marcar", "warn"); return; } lastWrong = null; mark(v === BUTTON.MOBILE ? "mobile" : "fixed", { ...current }); }
  else if (v === BUTTON.WRONG_WAY) { if (!$("wrongWay").hidden) wrongWay(); else toast("No hay radar sin sentido para descartar", "info"); }
}
function lightChip() {
  const st = light.status;
  if (st === "unsupported") { toast(/iPhone|iPad/.test(navigator.userAgent) ? "En iPhone, abrí Ramón con la app Bluefy para usar la luz." : "Este navegador no tiene Bluetooth. Usá Chrome.", "warn"); return; }
  if (st === "on" || st === "lost") { menu.open("light"); return; }
  if (st === "off") light.connect();
}
$("lightChip").onclick = lightChip;
$("gpsChip").onclick = () => (stopGps ? menu.open("gps") : startGps());

// ---------- Botón MARCAR ----------
let tapCount = 0, tapTimer = null, tapSnap = null, undoTimer = null, lastMark = null, lastWrong = null;
function toast(text, cls) {
  const t = $("toast"); t.className = "toast show " + (cls || ""); $("toastText").textContent = text;
  $("undo").hidden = !(lastMark || lastWrong); clearTimeout(undoTimer);
  undoTimer = setTimeout(() => { t.className = "toast"; lastMark = null; lastWrong = null; }, lastMark || lastWrong ? UNDO_MS : 3000);
}
function tap() {
  lastWrong = null;
  if (tapCount === 0) { if (!current) { vibrate(200); toast("Esperando el GPS para marcar", "warn"); return; } tapSnap = { ...current }; }
  tapCount++; $("mark").classList.add("pressed"); setTimeout(() => $("mark").classList.remove("pressed"), 120); vibrate(30);
  clearTimeout(tapTimer);
  if (tapCount >= 2) finishTap(); else tapTimer = setTimeout(finishTap, TAP_WINDOW);
}
function finishTap() { clearTimeout(tapTimer); const type = tapCount >= 2 ? "mobile" : "fixed", snap = tapSnap; tapCount = 0; tapSnap = null; mark(type, snap); }
function mark(type, snap) {
  const res = markRadar(radars, base, limits, type, snap);
  if (res.error) { vibrate(200); toast("Sin rumbo todavía: avanzá unos metros y volvé a marcar", "warn"); return; }
  radars = res.list; saveRadars();
  if (res.renewed) { lastMark = null; vibrate([40, 60, 40]); toast(type === "mobile" ? "Control ya marcado: se renovó el vencimiento" : "Ese radar ya estaba marcado", "info"); evaluate(); return; }
  lastMark = res.radar.id; if (res.radar.limit == null) lookupLimit(res.radar);
  vibrate(type === "mobile" ? [60, 80, 60] : 80);
  toast(type === "mobile" ? "🚓 Móvil / control marcado · vence en 4 h" : `📷 Radar fijo marcado${res.radar.limit ? ` · ${res.radar.limit} km/h` : " · buscando límite…"}`, type);
  evaluate();
}
function undo() {
  if (lastWrong) { const { id, h } = lastWrong; wrong[id] = (wrong[id] || []).filter((x) => x !== h); if (!wrong[id].length) delete wrong[id]; lastWrong = null; save(KEYS.wrongWay, wrong); evaluate(); toast("Listo, vuelve a avisar", "info"); return; }
  if (!lastMark) return;
  radars = radars.filter((r) => r.id !== lastMark); lastMark = null; saveRadars(); evaluate(); toast("Marca deshecha", "info");
}
function wrongWay() {
  const r = alert.radar;
  if (!r || r.heading != null || current?.heading == null) return;
  const h = Math.round(current.heading);
  wrong[r.id] = [...(wrong[r.id] || []), h]; lastWrong = { id: r.id, h }; lastMark = null; save(KEYS.wrongWay, wrong);
  vibrate([40, 60, 40]); toast("✋ No te aviso más este radar en este sentido", "info"); evaluate();
}
$("mark").addEventListener("pointerdown", (e) => { e.preventDefault(); tap(); });
$("mark").addEventListener("contextmenu", (e) => e.preventDefault());
$("undo").onclick = undo;
$("wrongWay").onclick = wrongWay;
$("setLimit").onclick = () => {
  const r = alert.radar; if (!r) return;
  const v = Number($("quickLimit").value), own = radars.find((x) => x.id === r.id);
  if (own) { own.limit = v; delete own.limitSrc; saveRadars(); } else { limits[r.id] = v; save(KEYS.limits, limits); }
  toast(`Límite ${v} km/h guardado`, "info"); evaluate();
};
// Un botón Bluetooth tipo "disparador de selfie" o un teclado mandan Enter / espacio
document.addEventListener("keydown", (e) => {
  if (e.repeat || menu.isOpen || /INPUT|SELECT|TEXTAREA|BUTTON/.test(document.activeElement?.tagName || "")) return;
  if (e.key === " " || e.key === "Enter" || e.key === "MediaPlayPause") { e.preventDefault(); tap(); }
});
screen.bind({ mark: tap, wrong: wrongWay, gps: startGps });

// ---------- Silenciar ----------
const BELL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';
const BELL_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.7 3A6 6 0 0 1 18 8a21 21 0 0 0 .6 5M17 17H3s3-2 3-9a4.7 4.7 0 0 1 .3-2M10.3 21a1.94 1.94 0 0 0 3.4 0M2 2l20 20"/></svg>';
function muteUI() { $("muteBtn").innerHTML = S.mute ? BELL_OFF : BELL; $("muteBtn").classList.toggle("muted", S.mute); $("muteBtn").setAttribute("aria-label", S.mute ? "Activar pitidos" : "Silenciar pitidos"); }
$("muteBtn").onclick = () => { setSetting("mute", !S.mute); toast(S.mute ? "🔕 Pitidos silenciados" : "🔔 Pitidos activados", "info"); };

// ---------- Ajustes ----------
function setSetting(k, v) {
  S[k] = v; saveSettings();
  if (k === "mute") { muteUI(); lightSend(); }
  if (["screen", "anim", "every"].includes(k)) screen.settingsChanged();
  if (k === "anim") { eyesNonce++; lightSend(); } // la luz con pantalla muestra el estilo nuevo enseguida
  if (k === "every") lightSend();
  if (["greenRange", "orangeRange", "margin", "alertMode", "yellowMargin"].includes(k)) evaluate();
  if (["lightBrightness", "redContinuous"].includes(k)) lightSend();
  if (k === "nightDim") autoDim();
  menu.rerender();
}
const yes = (v) => (v ? "Sí" : "No");
const PAGES = [
  { id: "alerts", group: "Manejo", icon: "🔔", title: "Alertas y sonido",
    summary: () => (S.alertMode === "speed" ? `Color por velocidad · naranja a ${S.yellowMargin} km/h` : `Color por distancia · rojo a ${S.margin} km/h`) + (S.mute ? " · silenciado" : ""),
    items: [
      { type: "toggle", key: "mute", label: "Silenciar todo", hint: "Apaga los pitidos del teléfono y de la luz. También con la campana de arriba." },
      { type: "toggle", key: "phoneSound", label: "Pitidos en el teléfono" },
      { type: "toggle", key: "phoneSoundWithLight", label: "Pitar también con la luz conectada", hint: "Apagado: si la luz está conectada, suena solo la luz." },
      { type: "toggle", key: "redContinuous", label: "Pitido continuo en rojo", hint: "Mientras vayas por encima del límite sigue pitando. En la luz necesita el firmware 0.3." },
      { type: "toggle", key: "vibrate", label: "Vibrar" },
      { type: "choice", key: "alertMode", label: "Color de la luz", options: [["speed", "Según mi velocidad"], ["distance", "Según la distancia"]], hint: "Velocidad: con un radar adelante, verde si vas bien, naranja cerca del límite, rojo si te pasaste. Distancia: verde al acercarte, naranja cerca del radar, rojo cerca del límite." },
      { type: "choice", key: "yellowMargin", label: "Naranja desde (modo velocidad)", options: [[5, "5 km/h abajo"], [10, "10 km/h abajo"], [15, "15 km/h abajo"]], hint: "Ej. con 10 y un límite de 60: verde hasta 49, naranja de 50 a 60, rojo desde 61." },
      { type: "choice", key: "margin", label: "Rojo desde (modo distancia)", options: [[0, "0"], [3, "3 km/h"], [5, "5 km/h"], [10, "10 km/h"]], hint: "Rojo cuando llegás al límite menos este margen. Es preventivo, no una tolerancia legal." },
      { type: "button", label: "Probar sonido", action: "testSound" },
    ] },
  { id: "distances", group: "Manejo", icon: "📏", title: "Distancias",
    summary: () => `Verde a ${formatDistance(S.greenRange)} · naranja a ${S.orangeRange} m`,
    items: [
      { type: "choice", key: "greenRange", label: "Primer aviso (verde)", options: [[300, "300 m"], [500, "500 m"], [800, "800 m"], [1000, "1 km"]], hint: "En ruta conviene más distancia; en ciudad, menos." },
      { type: "choice", key: "orangeRange", label: "Radar cerca (naranja)", options: [[100, "100 m"], [150, "150 m"], [200, "200 m"], [300, "300 m"]] },
    ] },
  { id: "screen", group: "Manejo", icon: "📱", title: "Pantalla",
    summary: () => S.screen ? `Pantalla completa al girar · ${screen.anims[S.anim]?.nombre || ""}` : "Pantalla completa apagada",
    items: [
      { type: "toggle", key: "screen", label: "Pantalla completa al girar el teléfono", hint: "En horizontal la pantalla queda negra y solo se enciende cerca de un radar." },
      { type: "select", key: "anim", label: "Animación de espera", options: () => Object.values(screen.anims).map((a) => [a.key, a.nombre]) },
      { type: "choice", key: "every", label: "Cada cuánto pasa la animación", options: [[10, "10 s"], [20, "20 s"], [30, "30 s"], [60, "1 min"], [120, "2 min"]] },
      { type: "toggle", key: "nightDim", label: "Atenuar de noche", hint: "De 20 a 7 h baja el brillo de la app y de la luz." },
      { type: "button", buttons: [{ label: "👁 Ver animación", action: "demoAnim" }, { label: "▶ Simular radar", action: "demoAll" }] },
    ] },
  { id: "gps", group: "Conexiones", icon: "📍", title: "GPS e inicio",
    summary: () => ({ on: "GPS activo", wait: "Buscando señal", denied: "Sin permiso de ubicación", off: "GPS en pausa" })[gpsState] + (S.autoStartGps ? " · arranca solo" : ""),
    items: [
      { type: "html", id: "gpsPanel" },
      { type: "toggle", key: "autoStartGps", label: "Arrancar el GPS al abrir la app" },
    ] },
  { id: "light", group: "Conexiones", icon: "💡", title: "Luz Bluetooth",
    summary: () => ({ on: "Conectada", connecting: "Conectando…", lost: "Reconectando…", unsupported: "Este navegador no tiene Bluetooth" })[light.status] || (S.lightKnown ? "Desconectada" : "Sin configurar"),
    items: [
      { type: "html", id: "lightPanel" },
      { type: "toggle", key: "lightAuto", label: "Reconectar sola", hint: "Si se corta, vuelve a conectarse sin tocar nada. Al abrir la app, también donde el navegador lo permite." },
      { type: "choice", key: "lightBrightness", label: "Brillo de la luz", options: [["auto", "Auto"], ["low", "Bajo"], ["mid", "Medio"], ["high", "Alto"]], hint: "Auto: más bajo de noche." },
      { type: "note", html: lightHelp() },
    ] },
  { id: "radars", group: "Datos", icon: "🗂️", title: "Radares y datos",
    summary: () => `${base.length} en la base · ${radars.length} marcados por vos`,
    items: [
      { type: "html", id: "baseInfo" },
      { type: "title", label: "Mis radares" },
      { type: "html", id: "myRadars" },
      { type: "title", label: "Cargar uno a mano (con el auto detenido)" },
      { type: "html", id: "manualAdd" },
      { type: "title", label: "Restablecer" },
      { type: "button", buttons: [{ label: "Olvidar sentidos", action: "resetWrong" }, { label: "Olvidar límites", action: "resetLimits" }] },
      { type: "button", buttons: [{ label: "Eliminar mis radares", action: "clearRadars", style: "danger" }] },
    ] },
  { id: "about", group: "Ramón", icon: "ℹ️", title: "Acerca de", summary: () => `Versión ${VERSION}`,
    items: [{ type: "html", id: "aboutPanel" }] },
];
function lightHelp() {
  return `<b>Qué hace sola y qué no</b><ul>
<li>Si se corta la conexión con la app abierta, <b>se reconecta sola</b>.</li>
<li>Al abrir la app, Chrome solo puede reconectarla sin tocar si tiene activada la función experimental <i>getDevices</i>. Si no, hace falta <b>un toque en “Conectar luz”</b> (regla de seguridad del navegador).</li>
<li>En iPhone, Safari no tiene Bluetooth: hay que abrir Ramón con <b>Bluefy</b>.</li>
<li>Con la pantalla bloqueada la web no puede seguir. La app nativa (próximo paso) se conecta sola y funciona en segundo plano.</li></ul>
<span>Este navegador: Bluetooth <b class="${lightSupported() ? "ok" : "no"}">${lightSupported() ? "sí" : "no"}</b> · reconexión automática al abrir <b class="${canAutoReconnect() ? "ok" : "no"}">${canAutoReconnect() ? "sí" : "no"}</b></span>`;
}
const BT_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7l10 10-5 4V3l5 4L7 17"/></svg>';
function fillPage(id) {
  if (id === "light") {
    const st = light.status, on = st === "on";
    $("lightPanel").innerHTML = `<div class="lstatus ${on ? "on" : ""}"><span class="big">${BT_ICON}</span><span class="txt"><b>${({ on: "Luz conectada", connecting: "Conectando…", lost: "Reconectando…", unsupported: "Sin Bluetooth en este navegador" })[st] || "Luz desconectada"}</b><small>${on ? "Recibe el estado cada 3 segundos." : S.lightKnown ? "Ya la conectaste antes en este teléfono." : "Enchufá la luz: parpadea en azul cuando está lista."}</small></span></div>
      <div class="btnrow">${st === "unsupported" ? "" : on || st === "lost" ? `<button class="secondary" data-a="lightOff">Desconectar</button>` : `<button class="primary" data-a="lightOn">Conectar luz</button>`}${S.lightKnown ? `<button class="secondary" data-a="lightForget">Olvidar luz</button>` : ""}</div>`;
  }
  if (id === "gps") {
    $("gpsPanel").innerHTML = `<div class="txt"><b>${({ on: `GPS activo · precisión ±${Math.round(gpsAcc || 0)} m`, wait: "Buscando señal de GPS…", denied: "Sin permiso de ubicación", off: "GPS en pausa" })[gpsState]}</b><small>${gpsState === "denied" ? "Habilitá la ubicación para este sitio en los ajustes del navegador y volvé a abrir la app." : "La pantalla queda encendida mientras el GPS está activo."}</small></div>
      <div class="btnrow">${stopGps ? `<button class="secondary" data-a="gpsOff">Pausar GPS</button>` : `<button class="primary" data-a="gpsOn">Activar GPS</button>`}</div>`;
  }
  if (id === "radars") {
    const nS = (s) => base.filter((x) => x.src === s).length, nM = nS("mtop"), nA = nS("ansv");
    $("baseInfo").innerHTML = base.length
      ? `<div class="txt"><b>${base.length} radares fijos en la base</b><small>${nM ? `MTOP ${nM} · ` : ""}${nA ? `ANSV ${nA} · ` : ""}OpenStreetMap ${base.length - nM - nA}${baseInfo.version ? " · " + baseInfo.version : ""}${baseInfo.file?.includes("ejemplo") ? " · archivo de ejemplo" : ""}<br>Límites fijados por vos: ${Object.keys(limits).length} · sentidos aprendidos: ${Object.keys(wrong).length}</small></div>`
      : `<div class="txt"><b>Sin base de radares</b><small>Poné radars-uy.json y/o radars-ar.json en la carpeta data/ (ver README).</small></div>`;
    const el = $("myRadars");
    if (!radars.length) el.innerHTML = '<p class="hint" style="margin:0">Todavía no marcaste radares. Usá el botón MARCAR mientras manejás.</p>';
    else {
      el.innerHTML = "";
      [...radars].reverse().forEach((r) => {
        const row = document.createElement("div"); row.className = "radar"; row.style.borderTop = "0";
        const fecha = new Date(r.createdAt).toLocaleString([], { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
        row.innerHTML = `<div><strong>${r.type === "fixed" ? "📷 Radar fijo" : "🚓 Móvil / control"}</strong><small></small></div><div class="ctl"><select aria-label="Límite"></select><button class="danger">Eliminar</button></div>`;
        row.querySelector("small").textContent = `${fecha}${r.note ? " · " + r.note : ""}${r.type === "mobile" ? " · vence " + new Date(r.createdAt + MOBILE_TTL).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}`;
        const sel = row.querySelector("select");
        [["", "Límite ?"], ...SPEEDS.map((v) => [v, v + " km/h"])].forEach(([v, t]) => { const o = new Option(t, v); if ((r.limit ?? "") == v) o.selected = true; sel.append(o); });
        sel.onchange = () => { r.limit = sel.value ? Number(sel.value) : null; delete r.limitSrc; save(KEYS.radars, radars); evaluate(); };
        row.querySelector("button").onclick = () => { radars = radars.filter((x) => x.id !== r.id); saveRadars(); evaluate(); };
        el.append(row);
      });
    }
    $("manualAdd").innerHTML = `<div class="formgrid"><div class="field"><label for="mType">Tipo</label><select id="mType"><option value="fixed">Radar fijo</option><option value="mobile">Móvil / control (4 h)</option></select></div><div class="field"><label for="mLimit">Límite</label><select id="mLimit">${SPEEDS.map((v) => `<option ${v === 60 ? "selected" : ""}>${v}</option>`).join("")}</select></div></div><div class="field"><label for="mNote">Referencia (opcional)</label><input id="mNote" maxlength="60" placeholder="Ej. hacia el Centro, Ruta 1"></div><button class="secondary" data-a="manualAdd">Guardar radar aquí</button>`;
  }
  if (id === "about") {
    $("aboutPanel").innerHTML = `<div class="lstatus"><img src="assets/icons/icon-192.png" alt="" style="width:52px;height:52px;border-radius:14px"><span class="txt"><b>Ramón ${VERSION}</b><small>Alertas de radares · con luz de tablero.</small></span></div>
      <p class="hint" style="margin:0">${S.alertMode === "speed" ? `Con un radar a menos de ${formatDistance(S.greenRange)}: verde si vas bien · naranja desde ${S.yellowMargin} km/h abajo del límite · rojo si te pasás del límite.` : `Verde: radar a menos de ${formatDistance(S.greenRange)} · Naranja: a menos de ${S.orangeRange} m · Rojo: vas a ${S.margin} km/h o menos del límite, o por encima.`}</p>
      <p class="hint" style="margin:0">Los avisos son preventivos. El GPS, el sentido y los datos pueden tener errores. Respetá siempre la señalización y no manipules el teléfono mientras manejás.</p>
      <p class="hint" style="margin:0">Datos: Ministerio de Transporte y Obras Públicas (MTOP, Uruguay) · Agencia Nacional de Seguridad Vial (ANSV, Argentina, CC BY 4.0) · © colaboradores de OpenStreetMap (ODbL). Tus radares y ajustes quedan solo en este teléfono.</p>`;
  }
}
const menu = createMenu({
  pages: PAGES, get: (k) => S[k], set: setSetting, onPage: (id) => document.getElementById("menuBody") && PAGES.some((p) => p.id === id) && fillPage(id),
  actions: {
    testSound: () => { unlockAudio(); SOUNDS.test(); },
    demoAnim: () => { menu.close(); screen.demo("ojo"); eyesNonce++; lightSend(); },
    demoAll: () => { menu.close(); unlockAudio(); screen.demo("todo"); },
    lightOn: () => light.connect(),
    lightOff: () => light.disconnect(),
    lightForget: async () => { await light.forget(); S.lightKnown = false; saveSettings(); lightStatus(light.status); },
    gpsOn: () => startGps(),
    gpsOff: () => pauseGps(),
    resetWrong: () => { if (confirm("¿Volver a avisar todos los radares que marcaste como “no es mi sentido”?")) { wrong = {}; save(KEYS.wrongWay, wrong); evaluate(); menu.rerender(); } },
    resetLimits: () => { if (confirm("¿Olvidar los límites que fijaste a radares de la base?")) { limits = {}; save(KEYS.limits, limits); evaluate(); menu.rerender(); } },
    clearRadars: () => { if (radars.length && confirm("¿Eliminar todos los radares que marcaste en este teléfono?")) { radars = []; saveRadars(); evaluate(); } },
    manualAdd: () => {
      if (!current) { toast("Primero esperá a tener GPS", "warn"); return; }
      if (current.heading == null) { toast("Todavía no tengo el rumbo: avanzá unos metros", "warn"); return; }
      radars.push({ id: newId(), type: $("mType").value, heading: current.heading, lat: current.lat, lon: current.lon, limit: Number($("mLimit").value), note: $("mNote").value.trim(), createdAt: Date.now(), via: "form" });
      saveRadars(); evaluate(); toast("Radar guardado", "fixed");
    },
  },
});
$("menuBtn").onclick = () => menu.open();
$("aboutLink").onclick = (e) => { e.preventDefault(); menu.open("about"); };

// ---------- Datos de radares ----------
async function loadOne(urls) {
  for (const url of urls) {
    try {
      const r = await fetch(url, { cache: "no-cache" }); if (!r.ok) continue;
      const d = parseBase(await r.json()); if (d.radars.length) return { ...d, file: url };
    } catch {}
  }
  return null;
}
async function loadBase() {
  const docs = (await Promise.all(DATA_URLS.map(loadOne))).filter(Boolean);
  const m = mergeBases(docs);
  base = m.radars; baseInfo = { version: m.version, file: docs.map((d) => d.file).join(" ") };
  menu.rerender(); evaluate();
}

// ---------- Varios ----------
function autoDim() { document.body.classList.toggle("dim", S.nightDim && isNight()); }
setInterval(autoDim, 60000);
setInterval(() => { const v = dropExpired(radars); if (v.length !== radars.length) { radars = v; saveRadars(); evaluate(); } }, 60000);
addEventListener("pointerdown", unlockAudio, { passive: true }); // iPhone: el sonido se habilita con el primer toque

// ---------- Arranque ----------
async function boot() {
  muteUI(); autoDim(); save(KEYS.radars, radars);
  lightStatus(light.status);
  loadBase();
  if (!S.onboarded) {
    $("welcome").hidden = false;
    $("welcomeGo").onclick = () => { S.onboarded = true; saveSettings(); $("welcome").hidden = true; unlockAudio(); startGps(); };
    return;
  }
  if (S.autoStartGps) startGps(); // si el permiso no estaba dado, el navegador lo pide ahora
  else setGps("off");
  if (S.lightAuto && lightSupported()) {
    const found = await light.auto();
    if (!found && S.lightKnown) toast("Tocá “Conectar luz” para conectar tu luz", "info");
  }
}
boot();

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));

// Para probar en la computadora (consola): RadarLight.sim({lat, lon, heading, speedKmh})
window.Ramon = window.RadarLight = { version: VERSION, sim(p) { stopGps?.(); stopGps = null; $("message").textContent = ""; current = { accuracy: 5, ...p }; setGps("on", 5); evaluate(); }, settings: S, defaults: DEFAULT_SETTINGS };
