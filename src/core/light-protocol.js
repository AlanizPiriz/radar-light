import { ACCESORIOS, REACCIONES } from "./accesorio.js";
// Protocolo Bluetooth entre la app y la luz de tablero (ESP32 "RadarLight").
// Tiene que coincidir con firmware/radar_light_ble/radar_light_ble.ino.

export const LIGHT_NAME = "RadarLight";
export const LIGHT_UUID = {
  service: "7a6b0001-5f2c-4d8e-9b1a-52adf0c0ffee",
  state:   "7a6b0002-5f2c-4d8e-9b1a-52adf0c0ffee", // app -> luz: [estado, brillo, flags, dist lo, dist hi, límite, velocidad, info]
  button:  "7a6b0003-5f2c-4d8e-9b1a-52adf0c0ffee", // luz -> app (notificación): 1, 2 o 3
};
export const FLAG = { MUTE: 1, RED_CONTINUOUS: 2 };
export const BUTTON = { FIXED: 1, MOBILE: 2, WRONG_WAY: 3 };

// Bits del byte "info" (byte 7), para la luz con pantalla (firmware 0.4+).
export const INFO = { MOBILE: 1, NO_SENSE: 2, GPS_OK: 4 };
export const NO_DIST = 0xffff, NO_LIMIT = 0, NO_SPEED = 255;
// Estilos de ojos de la luz con pantalla (byte 8). El orden tiene que coincidir con el firmware.
export const ESTILOS_OJOS = ["ojos", "ojo", "curiosos", "dormilon", "felices", "robot", "ramon", "guino", "sorpresa", "corazones", "picaros", "fumanchero"];

/**
 * Paquete para la luz.
 *  bytes 0-2: estado 0-3, brillo 0-255, flags (lo único que lee el firmware viejo 0.1-0.3).
 *  bytes 3-7 (solo si se pasa `screen`, para la luz con pantalla, firmware 0.4+):
 *    distancia al radar en metros (2 bytes, little endian; 65535 = sin radar),
 *    límite km/h (0 = sin dato), velocidad km/h (255 = sin dato), info (bits INFO).
 *  bytes 11-13 (firmware 0.7+): accesorio (ACCESORIOS), reacción (REACCIONES), nonce de reacción.
 *  bytes 8-10 (firmware 0.5+): estilo de ojos (índice en ESTILOS_OJOS), cada cuántos segundos (5-255),
 *    contador "mostrá los ojos ya" (cuando cambia, la luz pasa la animación enseguida).
 * El firmware viejo ignora los bytes de más, así que siempre se puede mandar el paquete largo.
 */
export function encodeState(code, brightness, { mute = false, redContinuous = true } = {}, screen = null) {
  const flags = (mute ? FLAG.MUTE : 0) | (redContinuous ? FLAG.RED_CONTINUOUS : 0);
  const head = [code & 3, clamp(brightness, 0, 255), flags];
  if (!screen) return Uint8Array.from(head);
  const { dist = null, limit = null, speed = null, mobile = false, noSense = false, gps = false, eyes = null, extra = null } = screen;
  const d = dist == null || !isFinite(dist) ? NO_DIST : clamp(dist, 0, 65534);
  const info = (mobile ? INFO.MOBILE : 0) | (noSense ? INFO.NO_SENSE : 0) | (gps ? INFO.GPS_OK : 0);
  return Uint8Array.of(...head, d & 255, d >> 8,
    limit == null ? NO_LIMIT : clamp(limit, 1, 254),
    speed == null || !isFinite(speed) ? NO_SPEED : clamp(speed, 0, 254), info,
    ...(eyes ? [Math.max(0, ESTILOS_OJOS.indexOf(eyes.style)), (eyes.every === 0 ? 0 : clamp(eyes.every ?? 20, 5, 255)), (eyes.nonce ?? 0) & 255] : []),
    // bytes 11-13 (firmware 0.7+): accesorio, reacción, nonce de la reacción (cambia = mostrala ya)
    ...(eyes && extra ? [Math.max(0, ACCESORIOS.indexOf(extra.acc || "")), Math.max(0, REACCIONES.indexOf(extra.reac || "")), (extra.nonce ?? 0) & 255] : []));
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, Math.round(v) | 0));
