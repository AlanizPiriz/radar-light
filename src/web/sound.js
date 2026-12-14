// Pitidos en el teléfono (Web Audio) y vibración.
// En iPhone el sonido queda habilitado recién después del primer toque en la pantalla (regla de Safari/WebKit).
let ctx = null;
export function unlockAudio() {
  try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === "suspended") ctx.resume(); } catch {}
}
function tone(freq, ms, at = 0, vol = 0.18) {
  if (!ctx || ctx.state !== "running") return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = "sine"; o.frequency.value = freq;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.setValueAtTime(vol, t + ms / 1000 - 0.02); g.gain.linearRampToValueAtTime(0, t + ms / 1000);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + ms / 1000 + 0.02);
}
export const SOUNDS = {
  green: () => tone(1319, 90),
  orange: () => { tone(1760, 90); tone(2349, 140, 0.11); },
  red: () => { for (let i = 0; i < 3; i++) tone(2637, 90, i * 0.15, 0.22); },
  redTick: () => tone(2637, 120, 0, 0.22),
  test: () => { tone(1047, 80); tone(1319, 80, 0.09); tone(1568, 140, 0.18); },
};
export const vibrate = (p) => { try { navigator.vibrate?.(p); } catch {} };

/**
 * Sonidos de alerta según el estado. opts son funciones que leen los ajustes en el momento:
 * {enabled(), redContinuous(), vibrate()}. Al entrar a verde/naranja/rojo suena una vez;
 * mientras siga en rojo y redContinuous() sea true, pita cada 0,9 s.
 */
export function createAlertSound(opts) {
  let last = "", timer = null;
  const stopTick = () => { clearInterval(timer); timer = null; };
  return {
    update(state) {
      if (state === last) return;
      stopTick();
      if (state && opts.enabled()) SOUNDS[state]?.();
      if (state && opts.vibrate()) vibrate(state === "red" ? [120, 80, 120, 80, 120] : state === "orange" ? [80, 60, 80] : 60);
      if (state === "red") timer = setInterval(() => { if (opts.enabled() && opts.redContinuous()) SOUNDS.redTick(); }, 900);
      last = state;
    },
    stop() { stopTick(); last = ""; },
  };
}
