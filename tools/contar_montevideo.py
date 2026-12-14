import json, os, sys
r = json.load(open(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "radars-uy.json"), encoding="utf-8"))["radars"]
m = [x for x in r if -34.94 < x["lat"] < -34.70 and -56.43 < x["lon"] < -56.02]
print(len(m), "radares en Montevideo,", sum(x["src"] != "mtop" for x in m), "de OSM")
for x in m:
    print(" ", x["src"], x["lat"], x["lon"], x.get("limit"), x.get("note") or "")
