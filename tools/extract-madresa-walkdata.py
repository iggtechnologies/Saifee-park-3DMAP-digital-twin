"""Dumps the walking data of the original Madresa planner page (masjid-converter/index.html, READ ONLY) as JSON.

The planner's walk mode is the only source that knows where the scan is walkable: start spots, solid wall
segments (SOL) and floor heights, all in the planner's own frame, which equals the GLB's world frame (feet).
usage: python tools/extract-madresa-walkdata.py > madresa_walkdata.json
"""
import json
import sys
import time
from pathlib import Path

from selenium import webdriver
from selenium.webdriver.chrome.options import Options

ROOT = Path(__file__).resolve().parent.parent
PAGE = (ROOT / "masjid-converter" / "index.html").as_uri()
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"

SCRIPT = """
const M = window.PLAN.MODEL;
const fy = M.floorY;
// find the raised-floor rectangle by sampling floorY on a 0.25 ft grid
let hi = null, ys = new Set();
const b = M.bounds;
for (let x = b.minX; x <= b.maxX; x += 0.25) for (let z = b.minZ; z <= b.maxZ; z += 0.25) {
  const y = fy(x, z); ys.add(y);
  if (y !== 0) { if (!hi) hi = {x0: x, x1: x, z0: z, z1: z, y}; hi.x0 = Math.min(hi.x0, x); hi.x1 = Math.max(hi.x1, x); hi.z0 = Math.min(hi.z0, z); hi.z1 = Math.max(hi.z1, z); }
}
return {
  bounds: M.bounds, centre: M.centre,
  spots: M.SPOTS.map(s => ({name: s[0], x: s[1], z: s[2], yaw: s[3]})),
  solid: M.SOL.map(s => s.slice(0, 4).map(v => Math.round(v * 1000) / 1000)),
  solidCount: M.SOL.length, solidSample: M.SOL.slice(0, 2),
  floorLevels: Array.from(ys), raised: hi,
  rooms: (M.RLIST || []).length,
};
"""

o = Options()
o.binary_location = CHROME
for a in ("--headless=new", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--allow-file-access-from-files", "--window-size=900,700"):
    o.add_argument(a)
d = webdriver.Chrome(options=o)
try:
    d.get(PAGE)
    for _ in range(120):
        if d.execute_script("return !!(window.PLAN && window.PLAN.MODEL)"):
            break
        time.sleep(0.5)
    json.dump(d.execute_script(SCRIPT), sys.stdout, indent=1)
finally:
    d.quit()
