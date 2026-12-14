# Genera mapa_radares.html con todos los radares de radars-uy.json
import json, os, sys, html
r = json.load(open(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "radars-uy.json"), encoding="utf-8"))["radars"]
pts = [{"lat": x["lat"], "lon": x["lon"], "src": x["src"],
        "t": html.escape(f'{x["src"].upper()} · {x.get("limit") or "sin límite"} km/h · {x.get("note") or ""}')} for x in r]
page = """<!doctype html><meta charset=utf-8><title>Radares</title>
<link rel=stylesheet href=https://unpkg.com/leaflet@1.9.4/dist/leaflet.css>
<script src=https://unpkg.com/leaflet@1.9.4/dist/leaflet.js></script>
<style>html,body,#m{height:100%;margin:0}</style><div id=m></div><script>
const P=__P__,m=L.map('m').setView([-34.88,-56.17],12);
L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',{attribution:'Tiles © Esri'}).addTo(m);
P.forEach(p=>L.circleMarker([p.lat,p.lon],{radius:7,color:p.src==='mtop'?'#e33':'#36f'}).bindPopup(p.t).addTo(m));
</script>""".replace("__P__", json.dumps(pts))
open("mapa_radares.html", "w", encoding="utf-8").write(page)
print(len(pts), "radares -> mapa_radares.html (rojo MTOP, azul OSM)")
