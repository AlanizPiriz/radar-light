// Geometría básica sobre la Tierra. Sin dependencias del navegador:
// sirve igual en la web, en React Native (Android/iPhone) o en tests.

export const rad = (x) => (x * Math.PI) / 180;

/** Distancia en metros entre dos puntos {lat, lon} (fórmula de Haversine). */
export function distance(a, b) {
  const R = 6371000, dl = rad(b.lat - a.lat), dn = rad(b.lon - a.lon);
  const x = Math.sin(dl / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dn / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

/** Rumbo en grados (0 = norte, 90 = este) para ir de a a b. */
export function bearing(a, b) {
  const p1 = rad(a.lat), p2 = rad(b.lat), dl = rad(b.lon - a.lon);
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** Diferencia entre dos rumbos, de 0 a 180 grados. */
export const angleDiff = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

/** Distancia en metros desde p al segmento a-b (aproximación plana, válida para distancias cortas). */
export function segmentDistance(p, a, b) {
  const k = Math.cos(rad(p.lat));
  const ax = (a.lon - p.lon) * k, ay = a.lat - p.lat, bx = (b.lon - p.lon) * k, by = b.lat - p.lat;
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0;
  return Math.hypot(ax + t * dx, ay + t * dy) * 111320;
}

/** "450 m" o "1.2 km". */
export const formatDistance = (m) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`);
