#!/usr/bin/env python3
"""Genera radars-ar.json (Argentina) para Ramón, con el mismo formato que radars-uy.json.

Fuentes:
  1. ANSV (oficial, rutas nacionales): la planilla pública de Google que usa el mapa de
     argentina.gob.ar/seguridadvial/radares-fijos-y-moviles-autorizados-para-operar-en-rutas-nacionales
     (pestaña "fijo": provincia, municipio, serie, sentido, ruta, km, latitud, longitud). Sin límite.
     Licencia: argentina.gob.ar es CC BY 4.0 -> mostrar "Fuente: ANSV" en la app.
  2. OpenStreetMap: highway=speed_camera + enforcement=maxspeed (completa límite/sentido y suma
     radares de ciudades y rutas provinciales).

Uso:  py tools/build_radars_ar.py [salida.json]   (sin argumento guarda en data/radars-ar.json)
"""
import sys, os, json, datetime, collections, csv, io, urllib.request
import build_radars as b  # reutiliza descarga, dedupe y completado de límites

b.QUERY = b.QUERY.replace('"ISO3166-1"="UY"', '"ISO3166-1"="AR"').replace("timeout:120", "timeout:300")

ANSV_SHEET = "1qKy9Ok4BSOkuFpmeTvLMsre6ZkHGZRY7aYwmnUbpTwE"
ANSV_CSV = f"https://docs.google.com/spreadsheets/d/{ANSV_SHEET}/gviz/tq?tqx=out:csv&headers=1&sheet=fijo"

def fnum(v):
    try: return float(str(v).strip().replace(",", "."))
    except ValueError: return None

def ansv():
    req = urllib.request.Request(ANSV_CSV, headers={"User-Agent": "radar-light-build/0.4"})
    with urllib.request.urlopen(req, timeout=120) as r:
        rows = list(csv.DictReader(io.StringIO(r.read().decode("utf-8"))))
    norm = lambda k: k.lower().replace(" ", "").replace("_", "").replace("/", "")
    def col(row, *names):
        for k, v in row.items():
            if any(k.startswith(n) for n in names): return v
        return None
    out = []
    for i, row in enumerate(rows):
        row = {norm(k): (v or "").strip() for k, v in row.items() if k}
        lat, lon = fnum(col(row, "latitud", "lat")), fnum(col(row, "longitud", "lon", "lng"))
        if lat is None or lon is None:  # a veces vienen juntas: "-27.88, -59.28"
            both = col(row, "coordenada", "ubicacion", "latlon", "latitud")
            if both and both.count(",") == 1 and both.count(".") >= 2:
                lat, lon = (fnum(x) for x in both.split(","))
        if lat is not None and lon is not None and abs(lat) > 1000:  # sin punto decimal: -2788123 -> -27.88123
            lat, lon = lat / 10 ** (len(str(int(abs(lat)))) - 2), lon / 10 ** (len(str(int(abs(lon)))) - 2)
        if lat is None or lon is None or not (-56 < lat < -21 and -74 < lon < -53):
            continue  # sin coordenadas válidas
        ruta = col(row, "ruta") or ""; km = col(row, "km") or ""
        note = " · ".join(x for x in [f"RN {ruta} km {km}".strip() if ruta else "", col(row, "sentido") or "",
                                      col(row, "municipio") or "", col(row, "provincia") or ""] if x)
        out.append({"id": f"ansv-{row.get('id') or col(row, 'serie') or i}", "src": "ansv", "type": "fixed",
                    "lat": round(lat, 6), "lon": round(lon, 6), "limit": None, "heading": None, "note": note})
    if rows and not out:  # para ver qué columnas trae la planilla
        print("  ANSV columnas:", list(rows[0].keys()))
        for r in rows[:3]: print("  ejemplo:", dict(r))
    print(f"ANSV: {len(rows)} filas, {len(out)} con coordenadas")
    return out

def main():
    path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "radars-ar.json")
    try:
        radars = ansv()
    except Exception as ex:
        print("ANSV no disponible:", ex); radars = []
    try:
        extra = b.osm()
        print("OSM Argentina:", len(extra), "| con límite:", sum(r["limit"] is not None for r in extra),
              "| con sentido:", sum(r["heading"] is not None for r in extra))
        nuevos, oficiales = 0, list(radars)
        for o in extra:
            near = [r for r in oficiales if b.dist(r, o) < b.DEDUP_M]
            if near:  # mismo radar: OSM completa lo que la ANSV no trae
                for r in near:
                    r["limit"] = r["limit"] or o["limit"]
                    r["heading"] = r["heading"] if r["heading"] is not None else o["heading"]
            else:
                radars.append(o); nuevos += 1
        print("  OSM que no estaban en la ANSV:", nuevos)
    except Exception as ex:
        print("OSM no disponible:", ex)
    # Por zona aproximada (para ver dónde está mapeado)
    zonas = collections.Counter()
    for r in radars:
        if -34.95 < r["lat"] < -34.5 and -58.55 < r["lon"] < -58.33: zonas["CABA"] += 1
        elif -41 < r["lat"] < -33.2 and -63.5 < r["lon"] < -56.5: zonas["Prov. Buenos Aires"] += 1
        elif -35 < r["lat"] < -29.5 and -65.8 < r["lon"] < -61.7: zonas["Córdoba"] += 1
        elif -34.4 < r["lat"] < -28 and -62.9 < r["lon"] < -58.8: zonas["Santa Fe"] += 1
        elif -37.6 < r["lat"] < -32 and -70.6 < r["lon"] < -66.5: zonas["Mendoza"] += 1
        else: zonas["resto"] += 1
    for z, n in zonas.most_common(): print(f"  {z}: {n}")
    try:
        print("Límites completados con maxspeed de OSM:", b.fill_limits(radars))
    except Exception as ex:
        print("No pude completar límites:", ex)
    print("Sin límite:", sum(r["limit"] is None for r in radars))
    doc = {"version": datetime.date.today().isoformat(), "country": "AR",
           "sources": sorted({r["src"] for r in radars}), "radars": radars}
    with open(path, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    print("Total:", len(radars), "->", path)

if __name__ == "__main__":
    main()
