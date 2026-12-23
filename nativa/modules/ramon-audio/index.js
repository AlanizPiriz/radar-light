// Módulo propio de Ramón (Swift, en ios/): por dónde sale el sonido y avisos tipo navegación.
// En Android (todavía) no existe: devuelve valores neutros y Ramón usa expo-audio como antes.
import { requireOptionalNativeModule } from "expo-modules-core";

const M = requireOptionalNativeModule("RamonAudio");
export const hasNativeAudio = !!M?.play;

/** Lista de salidas de audio actuales: [{type, name}], ej. {type: "BluetoothA2DPOutput", name: "Mi auto"}. */
export function audioOutputs() {
  try { return M?.outputs() ?? []; } catch { return []; }
}

// CarPlay o Bluetooth (en el auto, el Bluetooth del auto).
const EXTERNAS = ["CarAudio", "BluetoothA2DPOutput", "BluetoothHFP", "BluetoothLE"];
/** true si el sonido del teléfono está saliendo por los parlantes del auto (CarPlay o Bluetooth). */
export function soundInCar() {
  return audioOutputs().some((o) => EXTERNAS.includes(o.type));
}
/** true si otra app suena en el celular (música, podcast...). La radio del auto NO cuenta. */
export function otherAudioPlaying() {
  try { return !!M?.otherAudioPlaying(); } catch { return false; }
}
/**
 * Reproduce un archivo local y después suelta el audio. duck = baja un poco la música mientras habla.
 * prompt = modo aviso de navegación (CarPlay lo mezcla con la radio, pero más bajo); false = volumen normal.
 */
export function playPrompt(uri, duck = false, prompt = false) {
  try { M?.play(uri, !!duck, !!prompt); return true; } catch { return false; }
}
export function stopPrompt() { try { M?.stop(); } catch {} }
