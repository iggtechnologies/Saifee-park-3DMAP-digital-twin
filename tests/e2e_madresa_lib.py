"""Helpers for tests/e2e_madresa.py."""
import io
import subprocess
import sys
from collections import Counter

from PIL import Image
from selenium.webdriver.common.by import By

from e2e_lib import ROOT

GLB = "madresa_scan.glb"
STATIC_PORT = 4181
BACKGROUND_RGB = (30, 37, 48)  # InteriorScene background colour (#1e2530)


def glb_requests(drv):
    return drv.execute_script(f"return performance.getEntriesByType('resource').filter(e => e.name.includes('{GLB}')).length")


def pin_click(drv, title_part):
    """Clicks the minimap pin whose tooltip contains title_part (SVG <g> needs a dispatched event)."""
    for g in drv.find_elements(By.CSS_SELECTOR, "svg g.cursor-pointer"):
        t = g.find_elements(By.TAG_NAME, "title")
        if t and title_part in (t[0].get_attribute("textContent") or ""):
            drv.execute_script("arguments[0].dispatchEvent(new MouseEvent('click', {bubbles: true}))", g)
            return True
    return False


def canvas_colours(drv):
    """(distinct colour bins, share of pure background) of the interior canvas: a textured scan has many bins."""
    png = drv.find_element(By.CSS_SELECTOR, '[data-testid="interior-viewer"] canvas').screenshot_as_png
    im = Image.open(io.BytesIO(png)).convert("RGB").resize((160, 120))
    px = list(im.getdata())
    bins = Counter((r // 16, g // 16, b // 16) for r, g, b in px)
    bg = sum(1 for p in px if p == BACKGROUND_RGB) / len(px)
    return len(bins), bg


def start_static():
    """Plain static server on dist/ (like the Vercel deployment): there is NO interior API."""
    return subprocess.Popen([sys.executable, "-m", "http.server", str(STATIC_PORT), "--bind", "127.0.0.1", "--directory", str(ROOT / "dist")],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
