// Radares ya pasados (2.0.4): una vez que pasaste un radar no te lo vuelve a cantar hasta que te alejes.
// Arregla dos cosas que pasaban justo después del radar:
//  - el GPS "salta" unos metros y la distancia vuelve a bajar de 40 m un instante -> la alerta se prendía de nuevo;
//  - el mismo radar repetido (MTOP + OpenStreetMap a 40-80 m) -> el segundo quedaba "adelante" un momento.
import { distance, bearing, angleDiff } from "./geo.js";

export const PASS_NEAR = 40;     // m: a esta distancia "lo estás pasando"
export const PASS_BEHIND = 12;   // m: quedó atrás y a más de esto -> pasado
export const PASS_FORGET = 300;  // m: lejos de nuevo -> se puede volver a avisar
export const PASS_TWIN = 90;     // m: radares a menos de esto del pasado se toman como el mismo
const U_TURN = 120;              // grados: diste la vuelta -> se olvida

/**
 * Lleva la cuenta de los radares que ya pasaste.
 * update(pos, alert, radars) en cada lectura del GPS, ANTES de evaluar; devuelve el evento {passed: radar, state} cuando pasás uno.
 * skip = Set de ids a ignorar en evaluate().
 */
export function createPassedTracker() {
  let near = null;              // {r, worst} radar que estás pasando y el peor color que tuviste con él
  const passed = new Map();     // id -> {lat, lon, heading}
  const skip = new Set();
  return {
    skip,
    get size() { return passed.size; },
    /** alert = resultado anterior de evaluate(). */
    update(pos, alert, radars) {
      let ev = null;
      if (pos?.heading == null) return null;
      // 1) olvidar los pasados cuando ya estás lejos o diste la vuelta
      for (const [id, p] of passed) {
        if (distance(pos, p) > PASS_FORGET || angleDiff(pos.heading, p.heading) > U_TURN) { passed.delete(id); skip.delete(id); }
      }
      // 2) ¿estoy pasando el radar de la alerta?
      const r = alert?.radar;
      if (r && alert.dist != null && alert.dist <= PASS_NEAR && !skip.has(r.id)) {
        if (!near || near.r.id !== r.id) near = { r, worst: alert.state };
        else if (rank(alert.state) > rank(near.worst)) near.worst = alert.state;
      }
      // 3) ¿ya quedó atrás?
      if (near) {
        const d = distance(pos, near.r), behind = angleDiff(pos.heading, bearing(pos, near.r)) >= 90;
        if (behind && d > PASS_BEHIND) {
          const mark = (x) => { passed.set(x.id, { lat: x.lat, lon: x.lon, heading: pos.heading }); skip.add(x.id); };
          mark(near.r);
          for (const x of radars || []) if (x.id !== near.r.id && distance(x, near.r) <= PASS_TWIN && (x.heading == null || angleDiff(x.heading, pos.heading) <= 60)) mark(x);
          ev = { passed: near.r, state: near.worst };
          near = null;
        } else if (d > PASS_FORGET) near = null;
      }
      return ev;
    },
    reset() { near = null; passed.clear(); skip.clear(); },
  };
}
const rank = (s) => ({ green: 1, orange: 2, red: 3 }[s] || 0);
