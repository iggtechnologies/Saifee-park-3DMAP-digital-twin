import json, math
import numpy as np
ORIGIN_LAT, ORIGIN_LON = 19.11413, 72.875916
M_LAT = 110690.0
M_LON = 111320.0 * math.cos(math.radians(ORIGIN_LAT))
def xz(lon, lat):
    return ((lon - ORIGIN_LON) * M_LON, -(lat - ORIGIN_LAT) * M_LAT)
g = json.load(open('public/data/saifee_park_osm.geojson', encoding='utf8'))
bl = []
lu = []
for f in g['features']:
    p = f['properties']; t = f['geometry']['type']
    if t == 'Polygon':
        ring = [xz(*c) for c in f['geometry']['coordinates'][0]]
    else:
        ring = None
    if p.get('building') and ring: bl.append((p.get('name', ''), ring))
    for k in ('landuse', 'leisure', 'natural'):
        if k in p and ring and not p.get('building'):
            lu.append((k + '=' + p[k], p.get('name', ''), ring))
def cen(r):
    a = np.array(r); return a.mean(0)
def area(r):
    a = np.array(r); x, y = a[:, 0], a[:, 1]
    return 0.5 * abs(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)))
print('LANDUSE near origin (<500m):')
for k, n, r in lu:
    c = cen(r)
    if math.hypot(*c) < 500:
        print(f'  {k:28s} {n[:22]:22s} c=({c[0]:.0f},{c[1]:.0f}) area={area(r):.0f} pts={len(r)}')
print('total landuse polygons', len(lu))
bc = np.array([cen(r) for _, r in bl])
print('buildings', len(bl), 'near origin(<300m):', int((np.hypot(bc[:,0], bc[:,1]) < 300).sum()))
areas = np.array([area(r) for _, r in bl])
print('bldg area pct 10/50/90/99:', np.percentile(areas, [10, 50, 90, 99]).round(0))
print('buildings bbox', bc.min(0).round(0), bc.max(0).round(0))
