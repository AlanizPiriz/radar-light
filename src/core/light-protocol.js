// Protocolo Bluetooth entre la app y la luz de tablero (ESP32 "RadarLight").
// Tiene que coincidir con firmware/radar_light_ble/radar_light_ble.ino.

export const LIGHT_NAME = "RadarLight";
export const LIGHT_UUID = {
  service: "7a6b0001-5f2c-4d8e-9b1a-52adf0c0ffee",
  state:   "7a6b0002-5f2c-4d8e-9b1a-52adf0c0ffee", // app -> luz: [estado 0-3, brillo 0-255, flags]
  button:  "7a6b0003-5f2c-4d8e-9b1a-52adf0c0ffee", // luz -> app (notificación): 1, 2 o 3
};
export const FLAG = { MUTE: 1, RED_CONTINUOUS: 2 };
export const BUTTON = { FIXED: 1, MOBILE: 2, WRONG_WAY: 3 };

/** Paquete de 3 bytes con el estado para la luz. */
export function encodeState(code, brightness, { mute = false, redContinuous = true } = {}) {
  const flags = (mute ? FLAG.MUTE : 0) | (redContinuous ? FLAG.RED_CONTINUOUS : 0);
  return Uint8Array.of(code & 3, Math.max(0, Math.min(255, brightness | 0)), flags);
}
