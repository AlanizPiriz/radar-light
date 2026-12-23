// Rumbo confiable: solo cambia cuando el auto se mueve, así se conserva al frenar en un semáforo.
import { distance, bearing } from "./geo.js";

export const MIN_SPEED_KMH = 8;
export const DRIFT_M = 30; // m sin velocidad del GPS para recalcular el rumbo (2.0.6)

export function createHeadingTracker() {
  let anchor = null, last = null;
  return {
    /** coords: {lat, lon, speed (m/s o null), heading (grados o null)}. Devuelve el rumbo o null. */
    update(c) {
      const here = { lat: c.lat, lon: c.lon };
      if (!anchor) anchor = here;
      const moved = distance(anchor, here);
      const slow = c.speed != null && c.speed * 3.6 < MIN_SPEED_KMH;
      if (!slow && c.speed != null && Number.isFinite(c.heading) && c.heading >= 0) { last = c.heading; anchor = here; }
      // Sin velocidad del GPS (el iPhone manda -1 cuando estás parado) no se sabe si te moviste o si el GPS "deriva":
      // en un semáforo la posición baila 10-20 m y daba un rumbo cualquiera -> el radar de adelante "desaparecía".
      // Por eso sin velocidad pide 30 m de movimiento antes de cambiar el rumbo.
      else if (moved > (c.speed == null ? DRIFT_M : 10)) { if (!slow) last = bearing(anchor, here); anchor = here; }
      return last;
    },
    reset() { anchor = null; last = null; },
    get value() { return last; },
  };
}
