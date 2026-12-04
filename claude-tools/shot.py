"""Headless-Chrome screenshot helper for the running Vite app (WebGL via SwiftShader).

usage: python claude-tools/shot.py <name> "<query>" [wait_seconds]
  e.g. python claude-tools/shot.py baseline "cam=35,115,135,0,0,0&sat=1" 30
Saves screenshots/<name>.png (1600x900). Also writes the browser console log to screenshots/<name>.log.
"""
import sys
import time
from pathlib import Path

from selenium import webdriver
from selenium.webdriver.chrome.options import Options

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "screenshots"
OUT.mkdir(exist_ok=True)

name = sys.argv[1]
query = sys.argv[2] if len(sys.argv) > 2 else ""
wait = float(sys.argv[3]) if len(sys.argv) > 3 else 30
port = sys.argv[4] if len(sys.argv) > 4 else "5173"

opts = Options()
opts.binary_location = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
for a in (
    "--headless=new",
    "--window-size=1600,900",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
    "--enable-webgl",
    "--hide-scrollbars",
    "--disable-dev-shm-usage",
):
    opts.add_argument(a)
opts.set_capability("goog:loggingPrefs", {"browser": "ALL"})

drv = webdriver.Chrome(options=opts)
try:
    drv.set_window_size(1600, 900)
    drv.get(f"http://localhost:{port}/?{query}")
    time.sleep(wait)
    drv.save_screenshot(str(OUT / f"{name}.png"))
    # Downscaled JPEG copy that is small enough to view in review tooling
    from PIL import Image

    im = Image.open(OUT / f"{name}.png").convert("RGB")
    im.thumbnail((1100, 620))
    im.save(OUT / f"{name}_small.jpg", quality=82)
    try:
        body = drv.execute_script("return document.body.innerText.slice(0, 600)")
        canv = drv.execute_script("return document.querySelectorAll('canvas').length")
        (OUT / f"{name}.dom.txt").write_text(f"canvases={canv}\n{body}", encoding="utf-8")
    except Exception as exc:  # noqa: BLE001
        (OUT / f"{name}.dom.txt").write_text(f"dom read failed: {exc}", encoding="utf-8")
    logs = drv.get_log("browser")
    (OUT / f"{name}.log").write_text("\n".join(f"{l['level']}: {l['message']}" for l in logs), encoding="utf-8")
    print("saved", OUT / f"{name}.png", "console entries:", len(logs))
finally:
    drv.quit()
