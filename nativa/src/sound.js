// Pitidos en el teléfono (mismos tonos que la web, grabados en assets/sonidos) y vibración.
// Suenan también con la pantalla apagada: la app tiene el modo de fondo "audio" y la sesión de audio
// se mezcla con la música o Waze ENCIMA, sin bajarle el volumen (2.0.2: antes la bajaba y a veces quedaba baja).
import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
import * as Haptics from "expo-haptics";
import { Vibration } from "react-native";

const FILES = {
  green: require("../assets/sonidos/verde.wav"),
  orange: require("../assets/sonidos/naranja.wav"),
  red: require("../assets/sonidos/rojo.wav"),
  redTick: require("../assets/sonidos/rojo-tick.wav"),
  test: require("../assets/sonidos/prueba.wav"),
};
let players = null;

export async function initAudio() {
  try { await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: "mixWithOthers" }); } catch {}
  if (!players) players = Object.fromEntries(Object.entries(FILES).map(([k, f]) => [k, createAudioPlayer(f)]));
}
export function play(name) {
  const p = players?.[name];
  if (!p) return;
  try { p.seekTo(0); p.play(); } catch {}
}
export const SOUNDS = { green: () => play("green"), orange: () => play("orange"), red: () => play("red"), redTick: () => play("redTick"), test: () => play("test") };

export function vibrate(kind) {
  try {
    if (kind === "red") { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error); Vibration.vibrate(); }
    else if (kind === "orange") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    else if (kind === "error") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    else if (kind === "ok") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  } catch {}
}

/** Igual que la web: suena una vez al cambiar de color; en rojo pita cada 0,9 s si redContinuous(). */
export function createAlertSound(opts) {
  let last = "", timer = null;
  const stopTick = () => { clearInterval(timer); timer = null; };
  return {
    update(state) {
      if (state === last) return;
      stopTick();
      if (state && opts.enabled()) SOUNDS[state]?.();
      if (state && opts.vibrate()) vibrate(state === "green" ? "tap" : state);
      if (state === "red") timer = setInterval(() => { if (opts.enabled() && opts.redContinuous()) SOUNDS.redTick(); }, 900);
      last = state;
    },
    stop() { stopTick(); last = ""; },
  };
}
