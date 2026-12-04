"""Drive the running app in headless Chrome and report what actually happens.

usage: python claude-tools/interact.py [port]
Tests: building hover tooltip, click -> info card, search -> select, Street Walk mode, console errors.
Writes screenshots/interact_*.png and prints PASS/FAIL lines (flushed, so partial runs still report).
"""
import sys
import time
from pathlib import Path

from selenium import webdriver
from selenium.webdriver import ActionChains
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "screenshots"
port = sys.argv[1] if len(sys.argv) > 1 else "5173"

opts = Options()
opts.binary_location = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
for a in ("--headless=new", "--window-size=1600,900", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
          "--ignore-gpu-blocklist", "--enable-webgl", "--hide-scrollbars", "--disable-dev-shm-usage"):
    opts.add_argument(a)
opts.set_capability("goog:loggingPrefs", {"browser": "ALL"})
drv = webdriver.Chrome(options=opts)
drv.set_page_load_timeout(180)
drv.set_script_timeout(60)

POINTS = [(0.62, 0.62), (0.55, 0.7), (0.7, 0.55), (0.4, 0.75), (0.8, 0.7), (0.3, 0.6), (0.5, 0.45)]


def text():
    return drv.execute_script("return document.body.innerText")


def shot(name):
    # Software-GL headless Chrome sometimes times out while the camera is flying; never let that abort the tests.
    try:
        drv.save_screenshot(str(OUT / f"interact_{name}.png"))
    except Exception as exc:  # noqa: BLE001
        print(f"  (screenshot {name} skipped: {str(exc)[:50]!r})", flush=True)


def result(name, ok, detail=""):
    print(f"{'PASS' if ok else 'FAIL'}  {name}  {detail}", flush=True)


def move(canvas, fx, fy, click=False):
    w, h = canvas.size["width"], canvas.size["height"]
    ac = ActionChains(drv).move_to_element_with_offset(canvas, int(fx * w - w / 2), int(fy * h - h / 2))
    if click:
        ac = ac.click()
    ac.perform()


try:
    drv.set_window_size(1600, 900)
    drv.get(f"http://localhost:{port}/?cam=40,60,70,20,0,10")
    time.sleep(40)
    canvas = drv.find_element(By.TAG_NAME, "canvas")

    hovered = ""
    for fx, fy in POINTS:
        move(canvas, fx, fy)
        time.sleep(2.5)
        hovered = drv.execute_script(
            "const e=[...document.querySelectorAll('span')].find(s=>/\\(\\d+F/.test(s.innerText)); return e? e.parentElement.innerText : ''")
        if hovered:
            shot("hover")
            break
    result("hover tooltip on merged building meshes", bool(hovered), repr(hovered))

    clicked = False
    for fx, fy in POINTS:
        move(canvas, fx, fy, click=True)
        time.sleep(2.5)
        if "APPROXIMATION" in text():
            clicked = True
            shot("click_card")
            break
    result("click -> info card says APPROXIMATION", clicked)

    box = drv.find_element(By.CSS_SELECTOR, "input")
    box.click()
    box.send_keys("Kohinoor")
    time.sleep(2)
    result("search lists Kohinoor Bakery", "Kohinoor Bakery" in text())
    btns = drv.find_elements(By.XPATH, "//button[contains(.,'Kohinoor Bakery')]")
    if btns:
        drv.execute_script("arguments[0].click()", btns[0])
    time.sleep(8)
    t = text()
    result("selecting it shows the APPROXIMATE badge", "Approximate" in t or "approximate" in t)
    shot("search")

    btn = drv.find_element(By.XPATH, "//button[contains(.,'Street Walk')]")
    drv.execute_script("arguments[0].click()", btn)
    time.sleep(10)
    t = text()
    result("Street Walk overlay appears", "Click to Start Walking" in t)

    logs = drv.get_log("browser")
    bad = [l for l in logs if l["level"] == "SEVERE"]
    result("no SEVERE console errors", not bad, f"{len(bad)} severe")
    for l in bad[:5]:
        print("   ", l["message"][:200], flush=True)
    try:
        shot("walk")
    except Exception as exc:  # headless software GL often times out capturing the walk view
        print("  (walk screenshot skipped:", str(exc)[:60].replace(chr(10), " "), ")", flush=True)
finally:
    drv.quit()
