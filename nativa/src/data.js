// Base de radares. Se baja de la web de Ramón en GitHub Pages (los mismos archivos que usa la app web)
// y queda guardada en el teléfono para andar sin señal. Si nunca se pudo bajar, usa la lista de ejemplo (MTOP).
import { parseBase, mergeBases } from "../../src/core/radars.js";
import { KEYS, load, save } from "./storage.js";
import EJEMPLO from "../../data/radars-ejemplo.json";

export const DATA_SITE = "https://alanizpiriz.github.io/radar-light/";
const PAISES = {
  uy: ["data/radars-uy.json", "radars-uy.json"],
  ar: ["data/radars-ar.json"],
};
const DAY = 24 * 60 * 60 * 1000;

async function fetchOne(files) {
  for (const f of files) {
    try {
      const r = await fetch(DATA_SITE + f, { headers: { "Cache-Control": "no-cache" } });
      if (!r.ok) continue;
      const doc = await r.json();
      if (parseBase(doc).radars.length) return { doc, file: f };
    } catch {}
  }
  return null;
}

/** Lo que haya guardado (instantáneo). */
export function cachedBase() {
  const c = load(KEYS.baseCache, null);
  const docs = c ? Object.values(c.docs).map((d) => ({ ...parseBase(d.doc), file: d.file })) : [];
  if (!docs.length) return { ...parseBase(EJEMPLO), file: "ejemplo (incluida en la app)", at: null, countries: [] };
  const m = mergeBases(docs);
  return { ...m, file: docs.map((d) => d.file).join(" + "), at: c.at, countries: Object.keys(c.docs) };
}

/** Baja la base de internet si pasó más de un día (o si force). Devuelve la base nueva o null. */
export async function refreshBase(force = false) {
  const c = load(KEYS.baseCache, null);
  if (!force && c && Date.now() - c.at < DAY) return null;
  const got = {};
  await Promise.all(Object.entries(PAISES).map(async ([k, files]) => { const r = await fetchOne(files); if (r) got[k] = r; }));
  if (!Object.keys(got).length) return null;
  save(KEYS.baseCache, { at: Date.now(), docs: { ...(c?.docs || {}), ...got } });
  return cachedBase();
}
