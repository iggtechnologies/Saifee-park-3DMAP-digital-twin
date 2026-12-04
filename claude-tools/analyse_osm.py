"""Summarise references/export.geojson: named features in local metres (origin = Saifee Masjid anchor).

Local frame matches src/utils/osmLoader.ts: x = east, z = south (z = -north).
"""
import json
import math
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GJ = ROOT / "references" / "export.geojson"

ORIGIN_LAT = 19.11413
ORIGIN_LON = 72.875916
M_PER_LAT = 110690
M_PER_LON = 111320 * math.cos(math.radians(ORIGIN_LAT))


def xz(lon, lat):
    return (lon - ORIGIN_LON) * M_PER_LON, -(lat - ORIGIN_LAT) * M_PER_LAT


def centroid(geom):
    t = geom["type"]
    if t == "Point":
        return xz(*geom["coordinates"])
    if t == "LineString":
        pts = [xz(*c) for c in geom["coordinates"]]
    elif t == "Polygon":
        pts = [xz(*c) for c in geom["coordinates"][0]]
    elif t == "MultiPolygon":
        pts = [xz(*c) for c in geom["coordinates"][0][0]]
    else:
        return None
    return sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)


data = json.loads(GJ.read_text(encoding="utf-8"))
feats = data["features"]
types = Counter(f["geometry"]["type"] for f in feats if f.get("geometry"))
print("features", len(feats), dict(types))

bld = [f for f in feats if f["properties"].get("building")]
print("buildings", len(bld))
print("building tag values", Counter(f["properties"]["building"] for f in bld).most_common(12))
print("with building:levels", sum(1 for f in bld if f["properties"].get("building:levels")))
print("with height", sum(1 for f in bld if f["properties"].get("height")))
print("with name", sum(1 for f in bld if f["properties"].get("name")))

roads = [f for f in feats if f["properties"].get("highway")]
print("highway features", len(roads), Counter(f["properties"]["highway"] for f in roads).most_common())
print("named roads", sorted({f["properties"].get("name") for f in roads if f["properties"].get("name")}))

other = Counter()
for f in feats:
    p = f["properties"]
    for k in ("landuse", "leisure", "natural", "amenity", "shop", "barrier", "railway", "waterway", "man_made", "power"):
        if p.get(k):
            other[f"{k}={p[k]}"] += 1
print("other tags", other.most_common(40))

print("\n--- NAMED FEATURES (x east m, z south m) ---")
rows = []
for f in feats:
    p = f["properties"]
    if p.get("name") and f.get("geometry"):
        c = centroid(f["geometry"])
        if c:
            kind = p.get("building") and "bldg" or p.get("highway") and "road" or p.get("amenity") or p.get("shop") or f["geometry"]["type"]
            rows.append((p["name"], kind, round(c[0], 1), round(c[1], 1), p.get("building:levels", "")))
for r in sorted(rows):
    print(r)
