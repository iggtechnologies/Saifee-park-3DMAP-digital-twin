import json, math
ORIGIN_LAT, ORIGIN_LON = 19.11413, 72.875916
M_LAT = 110690.0
M_LON = 111320.0 * math.cos(math.radians(ORIGIN_LAT))
def xz(lon, lat): return ((lon - ORIGIN_LON) * M_LON, -(lat - ORIGIN_LAT) * M_LAT)
g = json.load(open('public/data/saifee_park_osm.geojson', encoding='utf8'))
def pip(x, z, poly):
    ins = False; j = len(poly) - 1
    for i in range(len(poly)):
        xi, zi = poly[i]; xj, zj = poly[j]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi) + xi: ins = not ins
        j = i
    return ins
B = []
for f in g['features']:
    if f['properties'].get('building') and f['geometry']['type'] == 'Polygon':
        B.append((f['properties'].get('name', ''), [xz(*c) for c in f['geometry']['coordinates'][0]]))
# gate position replicated from osmLoader.findGatePosition (Mubarak / Al Duvairat)
for label, (x, z) in {'default spawn': (5, 53), 'gate walk (approx 50,52)': (50, 52)}.items():
    hit = [n for n, p in B if pip(x, z, p)]
    print(label, (x, z), 'inside footprints:', hit)
print('mubarak/duvairat:')
for n, p in B:
    if n in ('Mubarak manzil', 'Al Duvairat'):
        xs = [q[0] for q in p]; zs = [q[1] for q in p]
        print(' ', n, 'x', round(min(xs)), round(max(xs)), 'z', round(min(zs)), round(max(zs)))
