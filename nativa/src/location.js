// GPS en segundo plano. La tarea se define al cargar el módulo (index.js lo importa primero),
// así iOS puede entregar posiciones aunque la pantalla esté apagada o estés usando otra app.
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";

export const GPS_TASK = "ramon-gps";
let listener = null, errListener = null;

TaskManager.defineTask(GPS_TASK, ({ data, error }) => {
  if (error) { errListener?.(error); return; }
  const list = data?.locations || [];
  for (const l of list) listener?.(toCoords(l));
});

/** Pasa la posición de Expo al formato de src/core: {lat, lon, speed (m/s o null), heading (o null), accuracy}. */
function toCoords(l) {
  const c = l.coords;
  return {
    lat: c.latitude, lon: c.longitude, accuracy: c.accuracy ?? 999, time: l.timestamp,
    speed: c.speed != null && c.speed >= 0 ? c.speed : null,
    heading: c.heading != null && c.heading >= 0 ? c.heading : null,
  };
}

export function onGps(fn, onErr) { listener = fn; errListener = onErr; }

/** Devuelve "on", "denied" u "off" (con el motivo). */
export async function startGps() {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (!fg.granted) return { state: "denied" };
  // "Permitir siempre" es opcional: con "Al usar la app" igual sigue en segundo plano (barrita azul arriba).
  Location.requestBackgroundPermissionsAsync().catch(() => {});
  if (await Location.hasStartedLocationUpdatesAsync(GPS_TASK).catch(() => false)) return { state: "on" };
  try {
    await Location.startLocationUpdatesAsync(GPS_TASK, {
      accuracy: Location.Accuracy.BestForNavigation,
      activityType: Location.ActivityType.AutomotiveNavigation,
      distanceInterval: 0,
      timeInterval: 1000,
      pausesUpdatesAutomatically: false,       // que iOS no lo pause en un semáforo largo
      showsBackgroundLocationIndicator: true,  // barrita azul: así iOS no corta el GPS con la pantalla apagada
      foregroundService: { notificationTitle: "Ramón está atento", notificationBody: "Te avisa de los radares que tenés adelante.", notificationColor: "#FFB800" },
    });
    return { state: "on" };
  } catch (e) {
    return { state: "off", text: "No pude prender el GPS: " + (e?.message || e) };
  }
}

export async function stopGps() {
  try { if (await Location.hasStartedLocationUpdatesAsync(GPS_TASK)) await Location.stopLocationUpdatesAsync(GPS_TASK); } catch {}
}

export async function gpsPermission() {
  const fg = await Location.getForegroundPermissionsAsync().catch(() => null);
  const bg = await Location.getBackgroundPermissionsAsync().catch(() => null);
  return { foreground: !!fg?.granted, always: !!bg?.granted, canAsk: fg?.canAskAgain !== false };
}
