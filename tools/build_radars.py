#!/usr/bin/env python3
"""Genera radars-uy.json para Radar Light.

Fuentes:
  1. MTOP (oficial): capa WFS inf_tte_ttelog_terrestre:radares_rutas
  2. OpenStreetMap (opcional): highway=speed_camera y relaciones enforcement=maxspeed via Overpass

Uso:  python3 tools/build_radars.py [salida.json]
      (sin argumento guarda en data/radars-uy.json, al lado de la app)
Sin dependencias externas. Si Overpass no responde, sigue solo con MTOP.
"""
import json, math, os, sys, urllib.parse, urllib.request, datetime

MTOP = ("https://geoservicios.mtop.gub.uy/geoserver/ows?service=WFS&version=2.0.0&request=GetFeature"
        "&typeNames=inf_tte_ttelog_terrestre:radares_rutas&outputFormat=application/json&srsName=EPSG:4326")
OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter", "https://overpass.private.coffee/api/interpreter"]
QUERY = """[out:json][timeout:120];
area["ISO3166-1"="UY"][admin_level=2]->.uy;
(node["highway"="speed_camera"](area.uy);relation["type"="enforcement"]["enforcement"="maxspeed"](area.uy);)->.r;
.r out body; rel.r; >; out body qt;"""
DEDUP_M = 60

def get(url, data=None):
    req = urllib.request.Request(url, data=data, headers={"User-Agent": "radar-light-build/0.4"})
    with urllib.request.urlopen(req, timeout=180) as r:
        return json.load(r)

def dist(a, b):
    R = 6371000; p1, p2 = math.radians(a["lat"]), math.radians(b["lat"])
    dl, dn = p2 - p1, math.radians(b["lon"] - a["lon"])
    x = math.sin(dl/2)**2 + math.cos(p1)*math.cos(p2)*math.sin(dn/2)**2
    return 2*R*math.atan2(math.sqrt(x), math.sqrt(1-x))

def num(v):
    try: return int(str(v).split(";")[0].split()[0])
    except Exception: return None

def heading(tags):
    d = tags.get("direction") or tags.get("camera:direction")
    if d is None: return None
    card = {"N":0,"NE":45,"E":90,"SE":135,"S":180,"SW":225,"W":270,"NW":315}
    if d.upper() in card: return card[d.upper()]
    try: return float(d) % 360
    except ValueError: return None  # forward/backward necesita la geometría de la vía

def mtop():
    out = []
    for f in get(MTOP)["features"]:
        p, (lon, lat) = f["properties"], f["geometry"]["coordinates"]
        ruta = "Accesos a Montevideo" if p.get("ruta") in (0, "0") else f"Ruta {p.get('ruta')}"
        out.append({"id": "mtop-" + f["id"].split(".")[-1], "src": "mtop", "type": "fixed",
                    "lat": round(lat, 6), "lon": round(lon, 6), "limit": None, "heading": None,
                    "note": f"{ruta} km {p.get('progresiva','').strip()} · {(p.get('descrip') or '').strip()}"})
    return out

def osm():
    body = urllib.parse.urlencode({"data": QUERY}).encode()
    err = None
    for url in OVERPASS:
        try:
            d = get(url, body); print("OSM desde", url); break
        except Exception as e:
            print("  falló", url, "->", e); err = e
    else:
        raise err
    nodes = {e["id"]: e for e in d["elements"] if e["type"] == "node"}
    out = []
    for e in d["elements"]:
        t = e.get("tags", {})
        if e["type"] == "node" and t.get("highway") == "speed_camera":
            out.append((e, t))
        elif e["type"] == "relation":
            dev = next((nodes.get(m["ref"]) for m in e.get("members", []) if m["role"] == "device" and m["type"] == "node"), None)
            if dev: out.append((dev, {**dev.get("tags", {}), **t}))
    res, seen = [], set()
    for n, t in out:
        if n["id"] in seen: continue
        seen.add(n["id"])
        res.append({"id": f"osm-{n['id']}", "src": "osm", "type": "fixed", "lat": round(n["lat"], 6), "lon": round(n["lon"], 6),
                    "limit": num(t.get("maxspeed")), "heading": heading(t), "note": t.get("name") or "OpenStreetMap"})
    return res

def seg_dist(p, a, b):
    k = math.cos(math.radians(p["lat"]))
    ax, ay, bx, by = (a["lon"]-p["lon"])*k, a["lat"]-p["lat"], (b["lon"]-p["lon"])*k, b["lat"]-p["lat"]
    dx, dy = bx-ax, by-ay; L = dx*dx+dy*dy
    t = max(0, min(1, -(ax*dx+ay*dy)/L)) if L else 0
    return math.hypot(ax+t*dx, ay+t*dy)*111320

def fill_limits(radars, radius=35):
    """Completa el límite de los radares que no lo traen con el maxspeed de la vía de OSM más cercana."""
    todo = [r for r in radars if r["limit"] is None]
    if not todo: return 0
    filled = 0
    for i in range(0, len(todo), 60):  # en tandas para no pasarse de tamaño de consulta
        chunk = todo[i:i+60]
        q = "[out:json][timeout:120];(" + "".join(f'way(around:{radius},{r["lat"]},{r["lon"]})[highway][maxspeed];' for r in chunk) + ");out tags geom;"
        body = urllib.parse.urlencode({"data": q}).encode(); d = None
        for url in OVERPASS:
            try: d = get(url, body); break
            except Exception as e: print("  falló", url, "->", e)
        if d is None: continue
        ways = [(num(w["tags"].get("maxspeed")), w.get("geometry") or []) for w in d["elements"] if w["type"] == "way"]
        for r in chunk:
            best = None
            for v, g in ways:
                if not v: continue
                for a, b in zip(g, g[1:]):
                    s = seg_dist(r, a, b)
                    if best is None or s < best[0]: best = (s, v)
            if best and best[0] < radius + 10:
                r["limit"] = best[1]; r["limitSrc"] = "osm-via"; filled += 1
    return filled

DEFAULT_OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "radars-uy.json")

def main():
    path = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_OUT
    radars = mtop(); print("MTOP:", len(radars))
    try:
        extra = osm(); print("OSM:", len(extra))
        for o in extra:
            near = [r for r in radars if dist(r, o) < DEDUP_M]
            if near:  # mismo radar: completar datos que el MTOP no trae
                for r in near:
                    r["limit"] = r["limit"] or o["limit"]; r["heading"] = r["heading"] if r["heading"] is not None else o["heading"]
            else:
                radars.append(o)
    except Exception as ex:
        print("OSM no disponible, sigo solo con MTOP:", ex)
    try:
        print("Límites completados con maxspeed de OSM:", fill_limits(radars))
    except Exception as ex:
        print("No pude completar límites:", ex)
    print("Sin límite:", sum(r["limit"] is None for r in radars))
    doc = {"version": datetime.date.today().isoformat(), "sources": sorted({r["src"] for r in radars}), "radars": radars}
    with open(path, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    print("Total:", len(radars), "->", path)

if __name__ == "__main__":
    main()
