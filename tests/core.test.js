// Pruebas de la lógica (sin navegador): npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluate, applies, distance, bearing, combine, markRadar, dropExpired, MOBILE_TTL, encodeState, mergeBases } from "../src/core/index.js";

// Un punto a "m" metros al norte de p
const north = (p, m) => ({ lat: p.lat + m / 111320, lon: p.lon });
const P = { lat: -34.9, lon: -56.16 };

test("distancia y rumbo", () => {
  assert.ok(Math.abs(distance(P, north(P, 300)) - 300) < 1);
  assert.ok(Math.abs(bearing(P, north(P, 300)) - 0) < 0.5);
});

test("verde, naranja y rojo según distancia y velocidad", () => {
  const r = { id: "a", ...north(P, 400), heading: 0, limit: 60 };
  assert.equal(evaluate({ ...P, heading: 0, speedKmh: 40 }, [r]).state, "green");
  assert.equal(evaluate({ ...north(P, 300), heading: 0, speedKmh: 40 }, [r]).state, "orange");
  assert.equal(evaluate({ ...P, heading: 0, speedKmh: 56 }, [r]).state, "red"); // 60 - 5
  assert.equal(evaluate({ ...P, heading: 0, speedKmh: 54 }, [r], { margin: 5 }).state, "green");
  // Modo velocidad (límite 60, naranja desde 10 abajo): verde hasta 49, naranja 50-60, rojo desde 61; a 300 m igual
  const sp = { mode: "speed", yellowMargin: 10 };
  assert.equal(evaluate({ ...P, heading: 0, speedKmh: 49 }, [r], sp).state, "green");
  assert.equal(evaluate({ ...north(P, 300), heading: 0, speedKmh: 49 }, [r], sp).state, "green");
  assert.equal(evaluate({ ...P, heading: 0, speedKmh: 50 }, [r], sp).state, "orange");
  assert.equal(evaluate({ ...P, heading: 0, speedKmh: 60.4 }, [r], sp).state, "orange");
  assert.equal(evaluate({ ...P, heading: 0, speedKmh: 61 }, [r], sp).state, "red");
  // Colchón al bajar: venía en rojo y bajó a 60 -> sigue rojo; a 58 -> naranja. Venía naranja a 49 -> sigue naranja.
  assert.equal(evaluate({ ...P, heading: 0, speedKmh: 60 }, [r], { ...sp, prev: "red" }).state, "red");
  assert.equal(evaluate({ ...P, heading: 0, speedKmh: 58 }, [r], { ...sp, prev: "red" }).state, "orange");
  assert.equal(evaluate({ ...P, heading: 0, speedKmh: 49 }, [r], { ...sp, prev: "orange" }).state, "orange");
  assert.equal(evaluate({ ...P, heading: 0, speedKmh: 47 }, [r], { ...sp, prev: "orange" }).state, "green");
  // Sin velocidad: vuelve a la distancia
  assert.equal(evaluate({ ...north(P, 300), heading: 0, speedKmh: null }, [r], sp).state, "orange");
});

test("no avisa en la mano contraria ni si quedó atrás", () => {
  const r = { id: "a", ...north(P, 300), heading: 0, limit: 60 };
  assert.equal(evaluate({ ...P, heading: 180, speedKmh: 50 }, [r]).state, "");
  assert.equal(evaluate({ ...north(P, 400), heading: 0, speedKmh: 50 }, [r]).state, "");
});

test("radar sin sentido: avisa adelante, descarta paralela y 'no es mi sentido'", () => {
  const r = { id: "b", ...north(P, 400), heading: null, limit: null };
  const pos = { ...P, heading: 0, speedKmh: 50 };
  assert.ok(applies(pos, r, 400));
  const parallel = { id: "c", lat: north(P, 400).lat, lon: P.lon + 90 / 91000, heading: null };
  assert.equal(applies(pos, parallel, distance(pos, parallel)), false);
  assert.equal(applies(pos, r, 400, [10]), false);
});

test("distancias configurables", () => {
  const r = { id: "a", ...north(P, 700), heading: 0, limit: 60 };
  assert.equal(evaluate({ ...P, heading: 0, speedKmh: 40 }, [r]).state, "");
  assert.equal(evaluate({ ...P, heading: 0, speedKmh: 40 }, [r], { greenRange: 800 }).state, "green");
});

test("radar del usuario reemplaza al de la base cercano", () => {
  const base = [{ id: "m1", ...north(P, 500), heading: null, limit: null, src: "mtop" }];
  const user = [{ id: "u1", ...north(P, 520), heading: 0, limit: 75 }];
  assert.deepEqual(combine(user, base).map((x) => x.id), ["u1"]);
  assert.equal(combine([], base, { m1: 90 })[0].limit, 90);
});

test("marcar: nuevo, renovado y sin rumbo", () => {
  let res = markRadar([], [], {}, "fixed", { ...P, heading: 0 });
  assert.equal(res.list.length, 1);
  res = markRadar(res.list, [], {}, "fixed", { ...north(P, 20), heading: 10 });
  assert.equal(res.renewed, true);
  assert.equal(markRadar([], [], {}, "fixed", { ...P, heading: null }).error, "no-heading");
});

test("los móviles vencen a las 4 h", () => {
  const now = Date.now();
  const l = [{ type: "mobile", createdAt: now - MOBILE_TTL - 1 }, { type: "fixed", createdAt: 0 }];
  assert.equal(dropExpired(l, now).length, 1);
});

test("paquete para la luz", () => {
  assert.deepEqual([...encodeState(3, 200, { mute: false, redContinuous: true })], [3, 200, 2]);
  assert.deepEqual([...encodeState(1, 40, { mute: true, redContinuous: false })], [1, 40, 1]);
  // Paquete largo para la luz con pantalla: 350 m, 60 km/h, a 72 km/h, móvil, con GPS
  assert.deepEqual([...encodeState(3, 200, {}, { dist: 350, limit: 60, speed: 71.6, mobile: true, gps: true })], [3, 200, 2, 350 & 255, 350 >> 8, 60, 72, 5]);
  // Con estilo de ojos (firmware 0.5+): "robot" = 5, cada 30 s, contador 7
  assert.deepEqual([...encodeState(0, 200, {}, { eyes: { style: "robot", every: 30, nonce: 7 } })].slice(8), [5, 30, 7]);
  // Sin radar ni velocidad
  assert.deepEqual([...encodeState(0, 200, {}, { dist: null, limit: null, speed: null })], [0, 200, 2, 255, 255, 0, 255, 0]);
});

test("junta las bases de Uruguay y Argentina sin repetir", () => {
  const uy = { version: "2026-12-09", radars: [{ id: "mtop-1", lat: -34.9, lon: -56.1 }, { id: "osm-5", lat: -34.8, lon: -56 }] };
  const ar = { version: "2026-12-18", radars: [{ id: "ansv-1", lat: -34.6, lon: -58.4 }, { id: "osm-5", lat: -34.8, lon: -56 }] };
  const m = mergeBases([uy, ar]);
  assert.deepEqual(m.radars.map((r) => r.id), ["mtop-1", "osm-5", "ansv-1"]);
  assert.equal(m.version, "2026-12-18");
});

// 2.0.4: radar ya pasado
import { createPassedTracker, elegirAccesorio, esCarnaval, pascua } from "../src/core/index.js";
test("radar pasado: no se vuelve a prender con el GPS saltando ni con el repetido", () => {
  const r = { id: "a", ...north(P, 300), heading: null, limit: 60 }, twin = { id: "b", ...north(P, 360), heading: null, limit: 60 };
  const list = [r, twin], pt = createPassedTracker();
  let alert = { state: "" }, ev = null;
  const step = (m) => { const pos = { ...north(P, m), heading: 0, speedKmh: 50 }; const e = pt.update(pos, alert, list); if (e) ev = e; alert = evaluate(pos, list, { skip: pt.skip }); return alert; };
  for (let m = 0; m <= 300; m += 20) step(m);
  assert.equal(alert.radar?.id, "a");
  step(320);                       // 20 m pasado -> queda marcado como pasado (y su gemelo)
  assert.ok(ev && ev.passed.id === "a");
  assert.ok(pt.skip.has("a") && pt.skip.has("b"));
  assert.equal(step(285).state, ""); // el GPS "salta" para atrás: no se prende
  assert.equal(step(340).state, ""); // el repetido 60 m más adelante tampoco
  step(700);                       // lejos: se olvida
  assert.equal(pt.size, 0);
});
test("accesorio automático", () => {
  assert.equal(elegirAccesorio(new Date(2026, 11, 22, 15)), "navidad");
  assert.equal(pascua(2027).getMonth(), 2); assert.equal(pascua(2027).getDate(), 28); // 28/3/2027
  assert.ok(esCarnaval(new Date(2027, 1, 8)) && !esCarnaval(new Date(2027, 1, 20)));
  assert.equal(elegirAccesorio(new Date(2027, 4, 5, 8)), "mate");
  assert.equal(elegirAccesorio(new Date(2027, 4, 5, 8), { lluvia: true }), "lluvia");
  assert.equal(elegirAccesorio(new Date(2027, 0, 20, 14)), "lentes");
  assert.equal(elegirAccesorio(new Date(2027, 0, 20, 14), { setting: "gaucho" }), "gaucho");
  assert.equal(elegirAccesorio(new Date(2026, 11, 22, 15), { setting: "" }), "");
});
test("paquete 14 bytes con accesorio y reacción", () => {
  const b = encodeState(1, 200, {}, { dist: 100, eyes: { style: "ramon", every: 20, nonce: 1 }, extra: { acc: "navidad", reac: "zafaste", nonce: 7 } });
  assert.equal(b.length, 14); assert.deepEqual([...b.slice(11)], [2, 3, 7]);
});

test("parado en un semáforo: la deriva del GPS sin velocidad no cambia el rumbo", async () => {
  const { createHeadingTracker } = await import("../src/core/heading.js");
  const h = createHeadingTracker();
  h.update({ lat: -34.9, lon: -56.15, speed: 10, heading: 90 });
  // parado: iOS manda velocidad -1 (null) y la posición salta 15 m para el costado
  assert.equal(h.update({ lat: -34.90013, lon: -56.15, speed: null, heading: null }), 90);
  assert.equal(h.update({ lat: -34.90013, lon: -56.14985, speed: null, heading: null }), 90);
});
