// Manejo de la lista de radares: combinar los del usuario con la base, vencimientos y marcado.
// Lógica pura: recibe y devuelve datos, no guarda nada.
import { distance, angleDiff } from "./geo.js";

export const MOBILE_TTL = 4 * 60 * 60 * 1000; // un móvil / control vence a las 4 h
export const DEDUP = 60;                       // m: un radar mío a menos de 60 m reemplaza al de la base
const SAME_WAY = 45;

export const newId = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random());

/** Saca los móviles vencidos. */
export const dropExpired = (list, now = Date.now()) => list.filter((r) => r.type !== "mobile" || now - r.createdAt < MOBILE_TTL);

/**
 * Lista final: radares del usuario + base, sin duplicados.
 * limits: límites que el usuario fijó a radares de la base {id: kmh}; osmLimits: límites encontrados en OpenStreetMap.
 */
export function combine(user, base, limits = {}, osmLimits = {}) {
  const b = base
    .filter((x) => !user.some((u) => distance(u, x) < DEDUP))
    .map((x) => limits[x.id] ? { ...x, limit: limits[x.id] }
      : x.limit == null && osmLimits[x.id] ? { ...x, limit: osmLimits[x.id], limitSrc: "osm" } : x);
  return user.concat(b);
}

/**
 * Marca un radar donde estaba el auto (snap = posición del primer toque).
 * Devuelve {list, radar, renewed} o {error}.
 */
export function markRadar(list, base, limits, type, snap, now = Date.now()) {
  if (snap.heading == null) return { error: "no-heading" };
  const dup = list.find((r) => r.type === type && distance(r, snap) < DEDUP && (r.heading == null || angleDiff(r.heading, snap.heading) <= SAME_WAY));
  if (dup) {
    const upd = { ...dup, createdAt: now, heading: dup.heading ?? snap.heading };
    return { list: list.map((r) => (r.id === dup.id ? upd : r)), radar: upd, renewed: true };
  }
  // Si hay un radar de la base cerca con límite conocido, se copia el límite.
  const near = base.map((b) => ({ b, d: distance(b, snap) })).filter((x) => x.d < DEDUP).sort((a, b) => a.d - b.d)[0];
  const limit = near ? limits[near.b.id] || near.b.limit || null : null;
  const radar = { id: newId(), type, heading: snap.heading, lat: snap.lat, lon: snap.lon, limit, note: "", createdAt: now, via: "boton" };
  return { list: [...list, radar], radar, renewed: false };
}

/** Lee el archivo de datos (radars-uy.json o el de ejemplo) y descarta puntos inválidos. */
export function parseBase(doc) {
  const radars = (doc?.radars || []).filter((x) => Number.isFinite(x.lat) && Number.isFinite(x.lon));
  return { radars, version: doc?.version || null };
}

/** Junta varias bases (por ejemplo Uruguay + Argentina) sin repetir ids. */
export function mergeBases(docs) {
  const seen = new Set(), radars = [], versions = [];
  for (const d of docs) {
    if (d.version) versions.push(d.version);
    for (const r of d.radars) if (!seen.has(r.id)) { seen.add(r.id); radars.push(r); }
  }
  return { radars, version: versions.sort().pop() || null };
}
