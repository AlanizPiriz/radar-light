// Ajustes de la app con sus valores por defecto. La forma de guardarlos (localStorage, AsyncStorage...) la pone cada plataforma.
export const SETTINGS_VERSION = 2;

export const DEFAULT_SETTINGS = {
  // Inicio
  autoStartGps: true,
  // Alertas y sonido
  mute: false,            // silencia todo (teléfono y luz)
  phoneSound: true,       // pitidos en el teléfono
  phoneSoundWithLight: false, // si la luz está conectada, suena solo la luz
  redContinuous: true,    // pitido continuo mientras está en rojo
  vibrate: true,
  alertMode: "speed",     // "speed": color según tu velocidad · "distance": según la distancia (como hasta la 1.2)
  yellowMargin: 10,       // km/h abajo del límite para el naranja (modo velocidad)
  margin: 5,              // km/h para el rojo (modo distancia)
  // Distancias
  greenRange: 500,
  orangeRange: 150,
  // Pantalla
  screen: true,           // pantalla completa negra al girar el teléfono
  anim: "ramon",
  every: 20,
  nightDim: true,
  // Luz Bluetooth
  lightAuto: true,        // reconectar sola
  lightBrightness: "auto",// auto | low | mid | high
  lightKnown: false,      // ya se conectó alguna vez (para ofrecer reconectar)
  // Interno
  onboarded: false,
};

export const BRIGHTNESS = { low: 40, mid: 120, high: 230 };

/** Une lo guardado con los valores por defecto. Migra los ajustes de pantalla de la 0.9 (radarlight-settings-v1). */
export function mergeSettings(saved, legacyScreen) {
  const s = { ...DEFAULT_SETTINGS };
  if (legacyScreen) {
    if (typeof legacyScreen.screen === "boolean") s.screen = legacyScreen.screen;
    if (legacyScreen.every) s.every = legacyScreen.every;
    if (legacyScreen.anim) s.anim = legacyScreen.anim;
  }
  return { ...s, ...(saved || {}) };
}
