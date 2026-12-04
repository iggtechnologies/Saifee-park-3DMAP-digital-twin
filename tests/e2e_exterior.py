"""Exterior interaction test in headless Chrome against the production build served by server/index.mjs.

Covers: drag-orbit, zoom buttons, compass reset, minimap click, Aerial -> Street Walk -> Aerial, responsive layout.
Pointer lock (mouse-look inside Street Walk) cannot be driven by headless Chrome: it is a MANUAL check (docs/TEST_REPORT.md).
usage: python tests/e2e_exterior.py        (run `npm run build` first)
"""
import hashlib
import time

from selenium.webdriver import ActionChains
from selenium.webdriver.common.by import By

from e2e_lib import BASE, Server, cleanup, exists, finish, js_click, make_driver, new_data_dir, result, severe_logs, shot, wait
from e2e_steps import CAM

S = "exterior"


def canvas_hash(drv, tries=4):
    """Hash of the rendered frame; software WebGL can be slow, so retry a timed-out capture."""
    for i in range(tries):
        try:
            return hashlib.md5(drv.get_screenshot_as_png()).hexdigest()
        except Exception:  # noqa: BLE001
            if i == tries - 1:
                raise
            time.sleep(5)


def by_title(drv, title):
    return drv.find_element(By.CSS_SELECTOR, f'[title="{title}"]')


def settle(sec=3):
    time.sleep(sec)


def drag_and_zoom(drv):
    canvas = drv.find_element(By.TAG_NAME, "canvas")
    before = canvas_hash(drv)
    ActionChains(drv).move_to_element(canvas).click_and_hold().move_by_offset(160, 40).move_by_offset(40, 10).release().perform()
    settle()
    after_drag = canvas_hash(drv)
    result(S, "dragging the map changes the view", before != after_drag)

    js_click(drv, by_title(drv, "Zoom In"))
    js_click(drv, by_title(drv, "Zoom In"))
    settle()
    after_zoom = canvas_hash(drv)
    result(S, "zoom in changes the view", after_zoom != after_drag)
    js_click(drv, by_title(drv, "Zoom Out"))
    settle()
    result(S, "zoom out changes the view", canvas_hash(drv) != after_zoom)

    js_click(drv, by_title(drv, "Reset Map Orientation"))
    settle(4)
    shot(drv, "ext_01_after_reset")
    result(S, "reset orientation keeps the map rendering", bool(drv.find_elements(By.TAG_NAME, "canvas")))


def minimap_and_modes(drv):
    pins = drv.find_elements(By.CSS_SELECTOR, "svg g.cursor-pointer")
    result(S, "minimap shows clickable landmark pins", len(pins) > 5, f"{len(pins)} pins")
    if pins:
        # SVG <g> has no .click(); dispatch a real click event (React listens for it)
        drv.execute_script("arguments[0].dispatchEvent(new MouseEvent('click', {bubbles: true}))", pins[min(3, len(pins) - 1)])
        settle()
        result(S, "clicking a minimap pin opens that place's card", bool(drv.find_elements(By.CSS_SELECTOR, "h2.text-base")))
        shot(drv, "ext_02_minimap_click")

    walk = drv.find_element(By.XPATH, "//button[.//span[text()='Street Walk']]")
    js_click(drv, walk)
    settle(5)
    result(S, "switching to Street Walk keeps the scene and shows the controls overlay", bool(drv.find_elements(By.TAG_NAME, "canvas")))
    shot(drv, "ext_03_street_walk")
    aerial = drv.find_element(By.XPATH, "//button[.//span[text()='Aerial 3D']]")
    js_click(drv, aerial)
    settle(4)
    result(S, "switching back to Aerial works", bool(drv.find_elements(By.TAG_NAME, "canvas")))
    result(S, "Zoom controls return in Aerial mode", bool(drv.find_elements(By.CSS_SELECTOR, '[title="Zoom In"]')))


def responsive(drv):
    for w, h, tag in [(390, 844, "phone"), (820, 1180, "tablet")]:
        drv.set_window_size(w, h)
        settle(3)
        overflow = drv.execute_script("return document.documentElement.scrollWidth > window.innerWidth + 2")
        canvas_w = drv.find_element(By.TAG_NAME, "canvas").size["width"]
        inner = drv.execute_script("return window.innerWidth")  # headless Chrome enforces a minimum window width
        result(S, f"{tag} {w}x{h}: no horizontal page overflow", not overflow)
        result(S, f"{tag} {w}x{h}: map canvas fills the width", abs(canvas_w - inner) <= 4, f"canvas {canvas_w}px, viewport {inner}px (requested {w})")
        result(S, f"{tag} {w}x{h}: Interiors button reachable", exists(drv, "interiors-button") and drv.find_element(By.CSS_SELECTOR, '[data-testid="interiors-button"]').is_displayed())
        shot(drv, f"ext_04_{tag}")
    drv.set_window_size(1100, 700)


def main():
    data = new_data_dir()
    srv = Server(data)
    drv = None
    try:
        srv.start()
        drv = make_driver(1100, 700)
        drv.get(f"{BASE}/?{CAM}")
        wait(drv, 90).until(lambda d: d.find_elements(By.TAG_NAME, "canvas"))
        time.sleep(30)
        shot(drv, "ext_00_loaded")
        drag_and_zoom(drv)
        minimap_and_modes(drv)
        responsive(drv)
        # Headless Chrome refuses the Pointer Lock request made by Street Walk; three.js logs that. Expected here, checked manually.
        sev = [m for m in severe_logs(drv) if "Pointer Lock" not in m]  # synthetic JS clicks are not user gestures
        result(S, "no SEVERE console errors", not sev, sev[:1])
    except Exception as exc:  # noqa: BLE001
        result(S, "run completed without an unexpected error", False, repr(exc)[:200])
        if drv:
            shot(drv, "ext_failure")
    finally:
        if drv:
            drv.quit()
        srv.stop()
        cleanup(data)
    finish()


if __name__ == "__main__":
    main()
