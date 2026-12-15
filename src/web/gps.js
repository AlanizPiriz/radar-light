// GPS del navegador. Arranca solo si el permiso ya estaba dado; si no, lo pide al iniciar.
export const gpsSupported = () => "geolocation" in navigator;

/** "granted" | "prompt" | "denied" | "unknown" (Safari viejo no tiene permissions.query para geolocalización). */
export async function gpsPermission() {
  try { return (await navigator.permissions.query({ name: "geolocation" })).state; } catch { return "unknown"; }
}

/**
 * Empieza a seguir la posición. onPos recibe {lat, lon, speed, heading, accuracy}.
 * onError recibe {code, text}. Devuelve una función para detenerlo.
 */
export function watchGps(onPos, onError) {
  if (!gpsSupported()) { onError({ code: 0, text: "Este navegador no ofrece ubicación." }); return () => {}; }
  if (!isSecureContext) { onError({ code: 0, text: "El GPS necesita que la app se abra con https://" }); return () => {}; }
  const id = navigator.geolocation.watchPosition(
    (p) => { const c = p.coords; onPos({ lat: c.latitude, lon: c.longitude, speed: c.speed, heading: c.heading, accuracy: c.accuracy }); },
    (e) => onError({ code: e.code, text: ({
      1: "Sin permiso de ubicación. Habilitalo en los ajustes del navegador.",
      2: "No se pudo obtener la ubicación.",
      3: "El GPS tardó demasiado. Reintentando…",
    })[e.code] || e.message }),
    { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 },
  );
  return () => navigator.geolocation.clearWatch(id);
}

// Mantener la pantalla encendida mientras se maneja.
// 1) Screen Wake Lock (Chrome, Safari 16.4+). El sistema lo suelta solo al bloquear o cambiar de app:
//    lo volvemos a pedir al volver y ante cualquier toque.
// 2) Si el navegador no lo tiene o falla (Bluefy, iPhone viejo): un video negro mudo en bucle,
//    que mantiene la pantalla prendida. Necesita un toque para arrancar la primera vez.
let lock = null, wanted = false, video = null;

async function requestLock() {
  if (!navigator.wakeLock || document.visibilityState !== "visible") return false;
  try {
    lock = await navigator.wakeLock.request("screen");
    lock.addEventListener?.("release", () => { lock = null; if (wanted && document.visibilityState === "visible") setTimeout(ensureAwake, 500); });
    return true;
  } catch { lock = null; return false; }
}
function startVideo() {
  if (!video) {
    video = document.createElement("video");
    video.setAttribute("playsinline", ""); video.setAttribute("muted", ""); video.muted = true; video.loop = true;
    video.setAttribute("aria-hidden", "true");
    video.style.cssText = "position:fixed;left:0;bottom:0;width:1px;height:1px;opacity:0.01;pointer-events:none";
    video.src = VIDEO_NEGRO;
    document.body.appendChild(video);
  }
  return video.play().then(() => true, () => false);
}
async function ensureAwake() {
  if (!wanted) return;
  if (lock) return;
  if (await requestLock()) { video?.pause(); return; }
  await startVideo();
}
export async function keepAwake() { wanted = true; await ensureAwake(); }
export function releaseAwake() { wanted = false; lock?.release().catch(() => {}); lock = null; video?.pause(); }
export const isAwake = () => !!lock || (!!video && !video.paused);

// El primer toque habilita el video (iPhone); y si el sistema soltó el bloqueo, se vuelve a pedir.
addEventListener("pointerdown", () => { if (wanted && !isAwake()) ensureAwake(); }, { passive: true });
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && wanted) ensureAwake(); });

// Video negro de 4 s (64x64, mudo), dentro del código para que ande sin internet y sin service worker.
const VIDEO_NEGRO = "data:video/mp4;base64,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";
