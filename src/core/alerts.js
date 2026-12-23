// Motor de alertas: decide si hay un radar adelante y de qué color se pone la luz.
// Es lógica pura (no toca pantalla, GPS ni Bluetooth), así se reutiliza tal cual en la app nativa.
import { distance, bearing, angleDiff, rad } from "./geo.js";

export const DEFAULTS = {
  greenRange: 500,   // m: empieza a avisar (verde)
  orangeRange: 150,  // m: radar cerca (naranja)
  margin: 5,         // km/h: rojo si velocidad >= límite - margen (modo "distance")
  mode: "distance",  // "distance": verde/naranja por distancia · "speed": verde/naranja/rojo según tu velocidad
  yellowMargin: 10,  // km/h (modo "speed"): naranja desde el límite menos esto; rojo si te pasás del límite
};

// Filtro de sentido
const SAME_WAY = 45;          // grados: el radar apunta para donde voy
const PASSING = 40;           // m: estoy pasando por el radar
const LANE = 30, LANE_PER_M = 0.05;               // radar con sentido: ancho de "mi calle"
const NOSENSE_LANE = 25, NOSENSE_PER_M = 0.06;    // radar sin sentido: desvío lateral permitido

export const STATE = { NONE: "", GREEN: "green", ORANGE: "orange", RED: "red" };
/** Código que se manda a la luz Bluetooth. */
export const STATE_CODE = { "": 0, green: 1, orange: 2, red: 3 };

/**
 * ¿Este radar corresponde a la calle y al sentido en que voy?
 * pos: {lat, lon, heading}; r: radar; d: distancia en m; ignored: rumbos aprendidos con "no es mi sentido" para este radar.
 */
export function applies(pos, r, d, ignored = []) {
  if (pos.heading == null) return false;
  const toRadar = bearing(pos, r);
  if (r.heading == null) {
    // Radares sin sentido (base oficial): solo se mira que estén adelante, sobre mi línea de marcha.
    if (ignored.some((h) => angleDiff(pos.heading, h) <= SAME_WAY)) return false;
    if (d <= PASSING) return true;
    const off = angleDiff(pos.heading, toRadar);
    if (off >= 90) return false; // quedó atrás
    return d * Math.sin(rad(off)) <= NOSENSE_LANE + d * NOSENSE_PER_M; // descarta calles paralelas
  }
  if (angleDiff(pos.heading, r.heading) > SAME_WAY) return false; // transversal o mano contraria
  if (d <= PASSING) return true;
  const off = angleDiff(toRadar, r.heading);
  if (off >= 90) return false;
  return d * Math.sin(rad(off)) <= LANE + d * LANE_PER_M;
}

/**
 * Evalúa todos los radares y devuelve la alerta actual.
 * pos: {lat, lon, heading, speedKmh}
 * radars: lista combinada (usuario + base)
 * opts: {greenRange, orangeRange, margin, wrongWay: {id: [rumbos]}, skip: Set de ids ya pasados}
 * => {state, radar, dist, over, speedKmh}
 */
export function evaluate(pos, radars, opts = {}) {
  const o = { ...DEFAULTS, ...opts }, wrong = o.wrongWay || {}, skip = o.skip;
  const list = radars
    .map((r) => ({ r, d: distance(pos, r) }))
    .filter(({ r, d }) => !(skip && skip.has(r.id)) && d <= o.greenRange && applies(pos, r, d, wrong[r.id]))
    .sort((a, b) => a.d - b.d);
  if (!list.length) return { state: STATE.NONE, radar: null, dist: null, over: false, speedKmh: pos.speedKmh };
  const known = ({ r }) => r.limit != null && pos.speedKmh != null;
  if (o.mode === "speed") {
    // Color según tu velocidad frente al límite del radar más cercano (o del que te estás pasando).
    // Si no se sabe el límite o la velocidad, se usa la distancia como antes.
    // o.prev (estado anterior) agrega 2 km/h de "colchón" al bajar de color, para que no titile ni pite de más.
    const v = Math.round(pos.speedKmh ?? 0), hold = (st) => (o.prev === st || (st === STATE.ORANGE && o.prev === STATE.RED) ? 2 : 0);
    const over = (x) => known(x) && v > x.r.limit - hold(STATE.RED);
    const near = (x) => known(x) && v >= x.r.limit - o.yellowMargin - hold(STATE.ORANGE);
    const hit = list.find(over) || list.find(near) || list[0];
    const state = over(hit) ? STATE.RED : near(hit) ? STATE.ORANGE : known(hit) ? STATE.GREEN : hit.d <= o.orangeRange ? STATE.ORANGE : STATE.GREEN;
    return { state, radar: hit.r, dist: hit.d, over: over(hit), speedKmh: pos.speedKmh };
  }
  const isOver = (x) => known(x) && pos.speedKmh >= x.r.limit - o.margin;
  const hit = list.find(isOver) || list[0], over = isOver(hit);
  const state = over ? STATE.RED : hit.d <= o.orangeRange ? STATE.ORANGE : STATE.GREEN;
  return { state, radar: hit.r, dist: hit.d, over, speedKmh: pos.speedKmh };
}
