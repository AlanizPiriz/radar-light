// Luz de tablero por Bluetooth (app nativa, react-native-ble-manager).
//
// Diferencias con la web:
//  - La primera vez se busca la luz (escaneo por el servicio de Ramón) y se guarda su id.
//  - Después se conecta SOLA al abrir la app, sin tocar nada.
//  - Si se corta (apagaste el auto, te alejaste), queda un pedido de conexión pendiente: iOS la vuelve
//    a conectar apenas la luz aparece, también con la pantalla apagada o la app en segundo plano.
import { Platform, PermissionsAndroid } from "react-native";
import BleManager from "react-native-ble-manager";
import { LIGHT_UUID } from "../../src/core/light-protocol.js";
import { KEYS, load, save, remove } from "./storage.js";

const SVC = LIGHT_UUID.service, ST = LIGHT_UUID.state, BTN = LIGHT_UUID.button;
const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

/** status: "off" | "searching" | "connecting" | "on" | "lost" | "bt-off" */
export function createLight({ onStatus = () => {}, onButton = () => {}, autoRetry = () => true } = {}) {
  let started = null, id = load(KEYS.light, null)?.id || null, wanted = false, connected = false, busy = false;
  let lastKey = null, status = "off", btState = "unknown", scanTimer = null, subs = [];
  const set = (s, msg) => { status = s; onStatus(s, msg); };

  async function start() {
    if (started) return started;
    id = id || load(KEYS.light, null)?.id || null; // el guardado se lee recién después de loadAll()
    started = (async () => {
      if (Platform.OS === "android" && Platform.Version >= 31) {
        await PermissionsAndroid.requestMultiple([PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN, PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT]);
      }
      // restoreIdentifierKey: si iOS cierra la app para liberar memoria, la despierta cuando pasa algo con la luz.
      await BleManager.start({ showAlert: false, restoreIdentifierKey: "uy.ramon.luz", discoverIncludedServices: false, logLevel: "none" });
      subs = [
        BleManager.onDidUpdateState(({ state }) => {
          btState = state;
          if (state === "off" || state === "unauthorized") { connected = false; set("bt-off", state === "off" ? "Bluetooth apagado" : "Ramón no tiene permiso de Bluetooth"); }
          else if (state === "on" && wanted && !connected && id) link(id);
        }),
        BleManager.onDisconnectPeripheral(({ peripheral }) => {
          if (!same(peripheral, id)) return;
          connected = false;
          if (wanted && autoRetry()) { set("lost", "Se perdió la luz, reconectando…"); link(id); }
          else { wanted = false; set("off", "Se desconectó la luz."); }
        }),
        BleManager.onDidUpdateValueForCharacteristic(({ peripheral, characteristic, value }) => {
          if (same(peripheral, id) && same(characteristic, BTN) && value?.length) onButton(value[0]);
        }),
        BleManager.onDiscoverPeripheral((p) => {
          if (status !== "searching" || id) return;
          BleManager.stopScan().catch(() => {}); clearTimeout(scanTimer);
          useDevice(p.id, p.name || p.advertising?.localName);
        }),
        BleManager.onStopScan(() => { if (status === "searching" && !id) { wanted = false; set("off", "No encontré la luz. ¿Está enchufada y cerca?"); } }),
      ];
      try { btState = await BleManager.checkState(); } catch {}
    })();
    return started;
  }

  function useDevice(newId, name) {
    id = newId; save(KEYS.light, { id, name: name || "Ramon" });
    link(id);
  }

  // Conecta (en iOS el pedido no vence: si la luz no está, se conecta cuando aparezca).
  async function link(pid) {
    if (busy) return; busy = true;
    if (status !== "lost") set("connecting", "Conectando la luz…");
    try {
      await BleManager.connect(pid);
      await BleManager.retrieveServices(pid, [SVC]);
      await BleManager.startNotification(pid, SVC, BTN);
      connected = true; lastKey = null;
      set("on", "Luz conectada");
    } catch (e) {
      connected = false;
      // En Android connect() sí vence: reintentar cada 5 s mientras se quiera la luz.
      if (wanted && autoRetry()) { set("lost", "Buscando la luz…"); setTimeout(() => { if (wanted && !connected) link(pid); }, 5000); }
      else set("off", "No pude conectar la luz.");
    } finally { busy = false; }
  }

  return {
    get status() { return status; },
    get connected() { return connected; },
    get known() { return !!(id || load(KEYS.light, null)?.id); },
    get name() { return load(KEYS.light, null)?.name || null; },
    /** Al abrir la app: si ya conocemos una luz, se conecta sola (o queda esperando que aparezca). */
    async auto() {
      await start();
      if (!id) return false;
      wanted = true; link(id);
      return true;
    },
    /** Botón "Conectar luz": busca una luz nueva si no hay ninguna guardada. */
    async connect() {
      await start();
      if (btState === "off") { set("bt-off", "Prendé el Bluetooth del teléfono"); return; }
      wanted = true;
      if (id) { link(id); return; }
      set("searching", "Buscando la luz… (enchufala y acercala)");
      try {
        await BleManager.scan({ serviceUUIDs: [SVC], seconds: 12, allowDuplicates: false });
      } catch { wanted = false; set("off", "No pude buscar la luz. ¿Bluetooth prendido?"); }
    },
    async disconnect() {
      wanted = false; clearTimeout(scanTimer);
      try { if (id) await BleManager.disconnect(id); } catch {}
      connected = false; set("off", "Luz desconectada");
    },
    async forget() { await this.disconnect(); id = null; remove(KEYS.light); set("off", "Luz olvidada"); },
    /** Manda el estado. Sin force solo manda si cambió (el latido usa force cada 3 s). */
    async send(packet, force) {
      if (!connected || !id) return;
      const key = packet.join();
      if (!force && key === lastKey) return;
      try { await BleManager.writeWithoutResponse(id, SVC, ST, Array.from(packet), 20); lastKey = key; } catch {}
    },
  };
}
