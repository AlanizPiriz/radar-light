// Rumbo confiable: solo cambia cuando el auto se mueve, así se conserva al frenar en un semáforo.
import { distance, bearing } from "./geo.js";

export const MIN_SPEED_KMH = 8;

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
      else if (moved > 10) { if (!slow) last = bearing(anchor, here); anchor = here; }
      return last;
    },
    reset() { anchor = null; last = null; },
    get value() { return last; },
  };
}
