// Pitidos y voz en el teléfono, y vibración.
// 2.0.4: en iPhone suenan como AVISO DE NAVEGACIÓN (módulo propio ramon-audio, modo voicePrompt):
// el audio se activa solo mientras suena y después se suelta, así CarPlay vuelve a la radio y la música
// vuelve a su volumen. En Android (o si el módulo no está) se usa expo-audio como en la 2.0.3.
import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
import { Asset } from "expo-asset";
import * as Haptics from "expo-haptics";
import { Vibration } from "react-native";
import { hasNativeAudio, playPrompt, stopPrompt } from "../modules/ramon-audio";
import { JACINTO } from "./voz-archivos.js";

const FILES = {
  green: require("../assets/sonidos/verde.wav"),
  orange: require("../assets/sonidos/naranja.wav"),
  red: require("../assets/sonidos/rojo.wav"),
  redTick: require("../assets/sonidos/rojo-tick.wav"),
  test: require("../assets/sonidos/prueba.wav"),
};
const VOCES = { jacinto: JACINTO };
let players = null;              // expo-audio (Android / respaldo)
// 2.0.6: modo "aviso de navegación" solo cuando hace falta (lo decide el motor: auto + radio). Si no, volumen normal.
let promptMode = () => false;
export const setPromptMode = (fn) => { promptMode = fn; };
const uris = {};                 // archivo local de cada sonido (iPhone)

async function uriOf(key, mod) {
  if (uris[key]) return uris[key];
  try { const a = Asset.fromModule(mod); await a.downloadAsync(); uris[key] = a.localUri || a.uri; } catch {}
  return uris[key];
}

export async function initAudio() {
  if (hasNativeAudio) {
    // No se toca la sesión de audio hasta que haya que sonar (así no le "roba" el parlante a la radio al abrir).
    await Promise.all(Object.entries(FILES).map(([k, f]) => uriOf(k, f)));
    return;
  }
  try { await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: "mixWithOthers" }); } catch {}
  if (!players) players = Object.fromEntries(Object.entries(FILES).map(([k, f]) => [k, createAudioPlayer(f)]));
}
export function play(name) {
  if (hasNativeAudio) { const pm = promptMode(), u = uris[name]; if (u) playPrompt(u, false, pm); else uriOf(name, FILES[name]).then((x) => x && playPrompt(x, false, pm)); return; }
  const p = players?.[name];
  if (!p) return;
  try { p.seekTo(0); p.play(); } catch {}
}
export const SOUNDS = { green: () => play("green"), orange: () => play("orange"), red: () => play("red"), redTick: () => play("redTick"), test: () => play("test") };

/** Dice una frase con la voz elegida. Devuelve false si no existe. Variantes: "rojo" elige rojo-1/2/3 al azar. */
const vplayers = {};
export function say(voice, phrase) {
  const V = VOCES[voice]; if (!V) return false;
  let key = phrase;
  if (!V[key]) { const vs = Object.keys(V).filter((k) => k.startsWith(phrase + "-") && /-\d$/.test(k)); if (!vs.length) return false; key = vs[Math.floor(Math.random() * vs.length)]; }
  const id = voice + "/" + key;
  if (hasNativeAudio) { const pm = promptMode(); uriOf(id, V[key]).then((u) => u && playPrompt(u, true, pm)); return true; }
  try { vplayers[id] = vplayers[id] || createAudioPlayer(V[key]); vplayers[id].seekTo(0); vplayers[id].play(); return true; } catch { return false; }
}
export const hasVoice = (voice) => !!VOCES[voice];
export const stopSounds = () => { if (hasNativeAudio) stopPrompt(); };

export function vibrate(kind) {
  try {
    if (kind === "red") { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error); Vibration.vibrate(); }
    else if (kind === "orange") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    else if (kind === "error") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    else if (kind === "ok") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  } catch {}
}

/**
 * Igual que la web: suena una vez al cambiar de color; en rojo pita cada 0,9 s si redContinuous().
 * 2.0.4: opts.speak(state, prev) puede decir una frase en vez del pitido (devuelve true si habló).
 */
export function createAlertSound(opts) {
  let last = "", timer = null, wait = null;
  const stopTick = () => { clearInterval(timer); clearTimeout(wait); timer = null; wait = null; };
  return {
    update(state) {
      if (state === last) return;
      stopTick();
      let spoke = false;
      if (opts.enabled() && (state || last)) { spoke = !!(opts.speak && opts.speak(state, last)); if (!spoke && state) SOUNDS[state]?.(); }
      if (state && opts.vibrate()) vibrate(state === "green" ? "tap" : state);
      // en rojo: pitido cada 0,9 s (si habló, arranca después de la frase)
      if (state === "red") wait = setTimeout(() => { timer = setInterval(() => { if (opts.enabled() && opts.redContinuous()) SOUNDS.redTick(); }, 900); }, spoke ? 1600 : 0);
      last = state;
    },
    stop() { stopTick(); last = ""; },
  };
}
