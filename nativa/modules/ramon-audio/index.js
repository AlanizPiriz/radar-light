// Módulo propio de Ramón (Swift, en ios/): por dónde está saliendo el sonido del iPhone.
// En Android (todavía) no existe: devuelve [] y Ramón se comporta como si sonara el teléfono.
import { requireOptionalNativeModule } from "expo-modules-core";

const M = requireOptionalNativeModule("RamonAudio");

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
