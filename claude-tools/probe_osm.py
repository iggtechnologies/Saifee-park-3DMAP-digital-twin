"""Probe: bbox + id format of references/export.geojson, and Overpass API reachability."""
import json
import math
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
data = json.loads((ROOT / "references" / "export.geojson").read_text(encoding="utf-8"))
lons, lats = [], []


def walk(c):
    if isinstance(c[0], (int, float)):
        lons.append(c[0])
        lats.append(c[1])
    else:
        for x in c:
            walk(x)


for f in data["features"]:
    if f.get("geometry"):
        walk(f["geometry"]["coordinates"])
print("lon", min(lons), max(lons), "lat", min(lats), max(lats))
print("sample ids", [f.get("id") for f in data["features"][:5]], [list(f["properties"].keys())[:6] for f in data["features"][:2]])
print("top-level keys", [k for k in data.keys()])

ORIGIN_LAT, ORIGIN_LON = 19.11413, 72.875916
mlon = 111320 * math.cos(math.radians(ORIGIN_LAT))
print("bbox metres: west %.0f east %.0f north %.0f south %.0f" % ((min(lons) - ORIGIN_LON) * mlon, (max(lons) - ORIGIN_LON) * mlon, (max(lats) - ORIGIN_LAT) * 110690, (min(lats) - ORIGIN_LAT) * 110690))

q = "[out:json][timeout:25];way(19.1135,72.8755,19.1137,72.8762)[building];out tags 1;"
for url in ("https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"):
    try:
        req = urllib.request.Request(url, data=urllib.parse.urlencode({"data": q}).encode(), headers={"User-Agent": "saifee-park-twin/1.0 (internship project)"})
        with urllib.request.urlopen(req, timeout=40) as r:
            print("OVERPASS OK", url, r.status, r.read(300))
            break
    except Exception as exc:  # noqa: BLE001
        print("OVERPASS FAIL", url, exc)
