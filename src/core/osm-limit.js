// Límite de velocidad desde OpenStreetMap: maxspeed de la calle o ruta más cercana alineada con el rumbo.
import { segmentDistance, bearing, angleDiff } from "./geo.js";

export const OVERPASS = "https://overpass-api.de/api/interpreter";

const parseSpeed = (v) => { const m = /^\s*(\d{2,3})\s*$/.exec(v || ""); return m ? Number(m[1]) : null; };

/** Devuelve km/h, 0 si no hay dato, o null si falló la consulta. Usa fetch (existe en web y React Native). */
export async function osmMaxspeed(p, heading, fetchImpl = fetch) {
  const q = `[out:json][timeout:8];way(around:35,${p.lat.toFixed(6)},${p.lon.toFixed(6)})[highway][maxspeed];out tags geom;`;
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 9000);
  try {
    const d = await (await fetchImpl(OVERPASS + "?data=" + encodeURIComponent(q), { signal: ctl.signal })).json();
    let best = null;
    for (const w of d.elements || []) {
      const v = parseSpeed(w.tags?.maxspeed), g = w.geometry || [];
      if (!v) continue;
      for (let i = 1; i < g.length; i++) {
        const a = { lat: g[i - 1].lat, lon: g[i - 1].lon }, b = { lat: g[i].lat, lon: g[i].lon };
        let s = segmentDistance(p, a, b);
        // Castigar tramos que no van en mi dirección (calles transversales)
        if (heading != null) { const br = bearing(a, b); if (Math.min(angleDiff(br, heading), angleDiff((br + 180) % 360, heading)) > 40) s += 100; }
        if (!best || s < best.s) best = { s, v };
      }
    }
    return best && best.s < 60 ? best.v : 0;
  } catch { return null; } finally { clearTimeout(t); }
}
