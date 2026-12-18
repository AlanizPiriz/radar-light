// Luz de tablero por Bluetooth (Web Bluetooth).
//
// Qué se puede automatizar en la web:
//  - Si se corta la conexión mientras la app está abierta, se reconecta sola (reintentos).
//  - Si el navegador tiene navigator.bluetooth.getDevices() (Chrome con una opción experimental activada),
//    al abrir la app se reconecta sola con la luz ya emparejada, sin tocar nada.
//  - Si no lo tiene (Chrome normal, Bluefy), la primera conexión de cada apertura necesita UN toque en
//    "Conectar luz": el navegador exige un gesto del usuario para elegir el dispositivo.
//  - Safari de iPhone y el ícono de inicio no tienen Bluetooth: en iPhone hay que abrir la app con Bluefy.
// En la app nativa (Android/iPhone) todo esto se hace solo y también con la pantalla apagada.
import { LIGHT_NAME, LIGHT_UUID } from "../core/light-protocol.js";

export const lightSupported = () => !!navigator.bluetooth;
export const canAutoReconnect = () => !!navigator.bluetooth?.getDevices;

/** status: "unsupported" | "off" | "connecting" | "on" | "lost" */
export function createLight({ onStatus = () => {}, onButton = () => {}, autoRetry = () => true } = {}) {
  let dev = null, chr = null, wanted = false, busy = false, lastKey = null, retryTimer = null, retryMs = 2000, status = lightSupported() ? "off" : "unsupported";
  const set = (s, msg) => { status = s; onStatus(s, msg); };

  function attach(d) {
    if (dev === d) return;
    dev = d;
    dev.addEventListener("gattserverdisconnected", () => {
      chr = null;
      if (wanted && autoRetry()) { set("lost", "Se perdió la luz, reconectando…"); scheduleRetry(); } else { wanted = false; set("off", "Se desconectó la luz."); }
    });
    dev.addEventListener?.("advertisementreceived", () => { if (wanted && !chr) link().catch(() => {}); });
  }
  async function link() {
    if (busy) return; busy = true;
    try {
      const gatt = await dev.gatt.connect(), svc = await gatt.getPrimaryService(LIGHT_UUID.service);
      chr = await svc.getCharacteristic(LIGHT_UUID.state);
      const b = await svc.getCharacteristic(LIGHT_UUID.button);
      b.addEventListener("characteristicvaluechanged", (e) => onButton(new Uint8Array(e.target.value.buffer)[0]));
      await b.startNotifications();
      lastKey = null; retryMs = 2000; clearTimeout(retryTimer);
      set("on", "Luz conectada");
    } finally { busy = false; }
  }
  function scheduleRetry() {
    clearTimeout(retryTimer);
    retryTimer = setTimeout(async () => {
      if (!wanted || chr || !dev) return;
      try { await link(); } catch { retryMs = Math.min(retryMs * 1.6, 15000); scheduleRetry(); }
    }, retryMs);
  }

  return {
    get status() { return status; },
    get connected() { return !!chr; },
    /** Intenta reconectar sin gesto del usuario. Devuelve true si encontró una luz ya emparejada. */
    async auto() {
      if (!canAutoReconnect()) return false;
      try {
        const list = await navigator.bluetooth.getDevices();
        const d = list.find((x) => x.name === LIGHT_NAME) || list[0];
        if (!d) return false;
        attach(d); wanted = true; set("connecting", "Buscando la luz…");
        try { await d.watchAdvertisements?.(); } catch {}
        try { await link(); } catch { scheduleRetry(); }
        return true;
      } catch { return false; }
    },
    /** Conectar con un toque (abre el selector del navegador si hace falta). */
    async connect() {
      if (!lightSupported()) { set("unsupported"); return; }
      wanted = true;
      try {
        if (!dev) { const d = await navigator.bluetooth.requestDevice({ filters: [{ services: [LIGHT_UUID.service] }, { name: LIGHT_NAME }, { name: "Ramon" }], optionalServices: [LIGHT_UUID.service] }); attach(d); }
        set("connecting", "Conectando la luz…");
        await link();
      } catch (e) {
        wanted = false;
        set("off", e?.name === "NotFoundError" ? "No elegiste ninguna luz." : "No pude conectar la luz. ¿Está enchufada y cerca?");
      }
    },
    disconnect() { wanted = false; clearTimeout(retryTimer); try { dev?.gatt.disconnect(); } catch {} chr = null; set("off", "Luz desconectada"); },
    async forget() { this.disconnect(); try { await dev?.forget?.(); } catch {} dev = null; },
    /** Manda el estado. Sin force solo manda si cambió (el latido usa force cada 3 s). */
    async send(packet, force) {
      if (!chr || busy) return;
      const key = packet.join();
      if (!force && key === lastKey) return;
      try { if (chr.writeValueWithoutResponse) await chr.writeValueWithoutResponse(packet); else await chr.writeValue(packet); lastKey = key; } catch {}
    },
  };
}
