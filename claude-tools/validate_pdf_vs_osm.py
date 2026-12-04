"""Quantitatively compare ColonyMAP.pdf label positions with OSM named buildings.

PDF positions were read VISUALLY off references/rendered/colonymap_p1_216dpi.png (the PDF text layer only
holds a third of the labels), as page-normalised coordinates (x right = east, y down = south).
OSM positions are building centroids in the app's local metre frame (x east, z south, origin = Saifee Masjid).

A similarity transform (scale + rotation + translation) is fitted to the control pairs. Large residuals mean
the PDF is schematic/distorted, so it is used for names/adjacency only, never as coordinates.
"""
import math

import numpy as np

PAGE_W, PAGE_H = 792.0, 612.0  # PDF points

# name, PDF (nx, ny) read from the render, OSM (x east m, z south m), used_in_fit
PAIRS = [
    ("Saifee Masjid", (0.389, 0.660), (0.0, 0.0), True),
    ("Mubarak", (0.499, 0.673), (52.2, 15.6), True),
    ("Al Duvairat", (0.504, 0.723), (48.2, 67.4), True),
    ("Fakhri", (0.169, 0.740), (-94.9, 52.7), True),
    ("Shamik", (0.302, 0.547), (-49.5, -39.8), True),
    ("Zainee", (0.258, 0.600), (-62.0, -21.7), True),
    ("Al Burhan", (0.375, 0.509), (-11.5, -56.4), True),
    ("Old Jamali / Jamali CHS", (0.445, 0.469), (22.9, -75.6), True),
    # Pasted inset picture, not a plan position -> reported but excluded from the fit
    ("Al Jamea (inset image)", (0.430, 0.290), (25.0, -199.5), False),
]

fit = [p for p in PAIRS if p[3]]
src = np.array([[p[1][0] * PAGE_W, p[1][1] * PAGE_H] for p in fit])
dst = np.array([p[2] for p in fit])
n = len(src)
print(f"{n} control pairs used in fit\n")

mu_s, mu_d = src.mean(0), dst.mean(0)
S, D = src - mu_s, dst - mu_d
U, sig, Vt = np.linalg.svd(D.T @ S / n)
d = np.sign(np.linalg.det(U @ Vt))
Rm = U @ np.diag([1, d]) @ Vt
scale = (sig * np.array([1, d])).sum() / ((S ** 2).sum() / n)
rot = math.degrees(math.atan2(Rm[1, 0], Rm[0, 0]))


def tf(p):
    return scale * (Rm @ (np.array(p) - mu_s)) + mu_d


res = np.array([np.linalg.norm(tf(s) - t) for s, t in zip(src, dst)])
print(f"Similarity fit: {scale:.3f} m per PDF point, rotation {rot:.1f} deg, RMS residual {math.sqrt((res ** 2).mean()):.1f} m")
print(f"Reflection needed: {bool(d < 0)}\n")

print(f"{'label':26s} {'PDF xy (pt)':>14s} {'OSM xz (m)':>16s} {'PDF->m':>16s} {'resid m':>8s}")
for name, (nx, ny), osm, used in PAIRS:
    p = (nx * PAGE_W, ny * PAGE_H)
    q = tf(p)
    r = np.linalg.norm(q - np.array(osm))
    print(f"{name:26s} {str((round(p[0]), round(p[1]))):>14s} {str(osm):>16s} {str((round(q[0]), round(q[1]))):>16s} {r:8.1f}{'' if used else '  (excluded)'}")

print("\nOrdinal relationships asserted by the PDF vs OSM (x east, z south):")
idx = {p[0]: i for i, p in enumerate(PAIRS)}


def axis_ok(a, b, ax):
    pa, pb = PAIRS[idx[a]], PAIRS[idx[b]]
    return (pa[1][ax] > pb[1][ax]) == (pa[2][ax] > pb[2][ax])


for a, b, ax, text in [
    ("Mubarak", "Saifee Masjid", 0, "Mubarak is east of the Masjid"),
    ("Al Duvairat", "Saifee Masjid", 0, "Al Duvairat is east of the Masjid"),
    ("Al Duvairat", "Mubarak", 1, "Al Duvairat is south of Mubarak"),
    ("Zainee", "Saifee Masjid", 0, "Zainee is west of the Masjid"),
    ("Fakhri", "Saifee Masjid", 0, "Fakhri is west of the Masjid"),
    ("Fakhri", "Saifee Masjid", 1, "Fakhri is south of the Masjid"),
    ("Al Burhan", "Saifee Masjid", 1, "Al Burhan is north of the Masjid"),
    ("Shamik", "Saifee Masjid", 1, "Shamik is north of the Masjid"),
    ("Old Jamali / Jamali CHS", "Saifee Masjid", 1, "Jamali is north of the Masjid"),
    ("Al Jamea (inset image)", "Saifee Masjid", 1, "Al Jamea is north of the Masjid"),
]:
    print(f"  {'OK' if axis_ok(a, b, ax) else 'MISMATCH'}  {text}")
