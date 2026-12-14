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

// Mantener la pantalla encendida mientras se maneja
let lock = null;
export async function keepAwake() { try { lock = await navigator.wakeLock?.request("screen"); } catch {} }
export function releaseAwake() { lock?.release().catch(() => {}); lock = null; }
