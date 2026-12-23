// Arma firmware/radar_light_pantalla/accesorios.h a partir de src/screen/anims/accesorios.js,
// así la pantallita de la luz dibuja los accesorios igual que la app. Correr después de cambiar accesorios.js:
//   node tools/gen-accesorios-h.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { ACC, REAC } from "../src/screen/anims/accesorios.js";
import { ACCESORIOS, REACCIONES } from "../src/core/accesorio.js";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const rgb565 = (h) => { const n = parseInt(h.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return "0x" + (((r & 0xf8) << 8) | ((g & 0xfc) << 3) | (b >> 3)).toString(16).toUpperCase().padStart(4, "0"); };
const fl = (x) => (Number.isInteger(x) ? x + ".0" : String(x)) + "f";
const TIPO = { rr: 1, c: 2, t: 3, l: 4, p: 5 };
let out = `// GENERADO por tools/gen-accesorios-h.mjs a partir de src/screen/anims/accesorios.js. No editar a mano.
// Accesorios y reacciones de Ramón en unidades de logo (centro de la cara = 0,0), igual que ramon_forma.h.
#pragma once
#include <stdint.h>
struct Figura { uint8_t tipo; int16_t v[6]; uint16_t color; const int16_t *puntos; uint8_t n; };   // tipo: 1 rect. redondeado, 2 círculo, 3 triángulo, 4 línea gruesa, 5 polígono
struct Extra { const Figura *atras; uint8_t na; const Figura *adelante; uint8_t nd; bool sinBoina, sinOjos; float ojo, k; int16_t dy; float parpado; int16_t saltoBoina; };
`;
const polys = [];
function figs(name, list) {
  if (!list?.length) return "NULL";
  const rows = list.map((p) => {
    const t = p[0], col = rgb565(p[p.length - 1]);
    if (t === "p") { const id = `${name}_P${polys.length}`; polys.push(`const int16_t ${id}[] = {${p[1].join(",")}};`); return `{5,{0,0,0,0,0,0},${col},${id},${p[1].length / 2}}`; }
    const v = p.slice(1, -1); while (v.length < 6) v.push(0);
    return `{${TIPO[t]},{${v.join(",")}},${col},NULL,0}`;
  });
  return { id: name, body: `const Figura ${name}[] = {\n  ${rows.join(",\n  ")}\n};` , n: list.length };
}
const bloques = [], tabla = (nombre, claves, M) => {
  const filas = claves.map((k) => {
    const x = M[k] || {}, U = k.toUpperCase() || "NADA";
    const a = figs(`${nombre}_${U}_ATRAS`, x.back), d = figs(`${nombre}_${U}_ADELANTE`, x.front);
    for (const f of [a, d]) if (f !== "NULL") bloques.push(f.body);
    return `  {${a === "NULL" ? "NULL,0" : a.id + "," + a.n}, ${d === "NULL" ? "NULL,0" : d.id + "," + d.n}, ${!!x.hideCap}, ${!!x.hideEyes}, ${fl(x.eye || 1)}, ${fl(x.k || 1)}, ${x.dy || 0}, ${fl(x.o ?? -1)}, ${x.capLift || 0}},   // ${k || "nada"}`;
  });
  return `const Extra ${nombre}[${claves.length}] = {\n${filas.join("\n")}\n};`;
};
const tA = tabla("ACCESORIO", ACCESORIOS, ACC), tR = tabla("REACCION", REACCIONES, REAC);
out += polys.join("\n") + "\n" + bloques.join("\n") + "\n" + tA + "\n" + tR + "\n";
out += `const uint8_t CANT_ACCESORIOS = ${ACCESORIOS.length}, CANT_REACCIONES = ${REACCIONES.length};\n`;
out += `// Índices: ${ACCESORIOS.map((k, i) => `${i} ${k || "ninguno"}`).join(", ")} · reacciones ${REACCIONES.map((k, i) => `${i} ${k || "ninguna"}`).join(", ")}\n`;
writeFileSync(path.join(aqui, "../firmware/radar_light_pantalla/accesorios.h"), out);
console.log("accesorios.h listo");
