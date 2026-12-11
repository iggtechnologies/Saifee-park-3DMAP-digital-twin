"""Madresa scan interior on the Saifee Masjid: production build, headless Chrome (software WebGL).

usage: python tests/e2e_madresa.py [--static]      (run `npm run build` first)
  default  : served by server/index.mjs
  --static : served by a plain static file server on dist/ (like Vercel: NO interior API at all)
"""
import sys
import time

from selenium.webdriver import ActionChains
from selenium.webdriver.common.by import By

from e2e_lib import Server, cleanup, clickable, exists, finish, js_click, make_driver, new_data_dir, result, severe_logs, shot, tid, wait
from e2e_madresa_lib import STATIC_PORT, canvas_colours, glb_requests, pin_click, start_static
from e2e_steps import CAM

STATIC = "--static" in sys.argv
S = "madresa-static" if STATIC else "madresa"


def open_masjid_card(drv):
    result(S, "GLB is NOT downloaded while the map loads (lazy)", glb_requests(drv) == 0)
    other = pin_click(drv, "Mubarak")
    time.sleep(2)
    result(S, "another building (Mubarak Manzil) has no Interior View", other and not exists(drv, "open-interior"))
    found = pin_click(drv, "Saifee Masjid")
    time.sleep(3)
    result(S, "Saifee Masjid card opens", found and "Saifee Masjid" in drv.find_element(By.CSS_SELECTOR, "h2.text-base").text)
    has_btn = exists(drv, "open-interior")
    result(S, "Saifee Masjid card shows the Interior View button", has_btn, drv.find_element(By.CSS_SELECTOR, '[data-testid="open-interior"]').text if has_btn else "")
    result(S, "still no GLB request before pressing Interior View", glb_requests(drv) == 0)
    shot(drv, f"{S}_01_card")


def check_viewer(drv):
    js_click(drv, clickable(drv, "open-interior"))
    tid(drv, "interior-viewer", 30)
    title = tid(drv, "interior-title").text
    result(S, "viewer opens titled Saifee Masjid", "Saifee Masjid" in title, title)
    wait(drv, 150).until(lambda d: not exists(d, "interior-loading") or exists(d, "interior-error"))
    result(S, "GLB loaded without an error message", not exists(drv, "interior-error"))
    result(S, "GLB requested exactly once, only after opening", glb_requests(drv) == 1, glb_requests(drv))
    time.sleep(4)
    bins, bg = canvas_colours(drv)
    result(S, "scan renders with texture colours", bins > 40 and bg < 0.9, f"{bins} colour bins, background share {bg:.2f}")
    result(S, "not tagged SAMPLE (real scan)", not exists(drv, "sample-badge"))
    shot(drv, f"{S}_02_interior")
    side = drv.find_element(By.CSS_SELECTOR, '[data-testid="interior-viewer"] aside').text
    result(S, "sidebar reports 303,859 triangles", "303,859" in side, side.replace("\n", " | ")[:120])
    canvas = drv.find_element(By.CSS_SELECTOR, '[data-testid="interior-viewer"] canvas')
    ActionChains(drv).move_to_element(canvas).click_and_hold().move_by_offset(120, 20).release().perform()
    time.sleep(3)
    result(S, "orbit drag keeps the scan visible", canvas_colours(drv)[0] > 40)
    shot(drv, f"{S}_03_orbited")


def check_return(drv):
    js_click(drv, clickable(drv, "exit-interior"))
    time.sleep(2)
    result(S, "Exterior button closes the viewer", not exists(drv, "interior-viewer"))
    result(S, "exterior map canvas is still present", bool(drv.find_elements(By.TAG_NAME, "canvas")))
    result(S, "Saifee Masjid card still open after returning", exists(drv, "open-interior"))
    shot(drv, f"{S}_04_back")
    js_click(drv, clickable(drv, "open-interior"))
    tid(drv, "interior-viewer", 30)
    wait(drv, 90).until(lambda d: not exists(d, "interior-loading"))
    drv.execute_script("window.dispatchEvent(new KeyboardEvent('keydown', {code: 'Escape'}))")
    time.sleep(1.5)
    result(S, "reopen works and Esc also returns to the exterior", not exists(drv, "interior-viewer"))
    js_click(drv, clickable(drv, "interiors-button"))
    time.sleep(1)
    rows = drv.find_elements(By.CSS_SELECTOR, '[data-testid="library-row"]')
    result(S, "built-in scan is not listed as a deletable upload", len(rows) == 0, f"{len(rows)} rows")
    sev = [m for m in severe_logs(drv) if "Pointer Lock" not in m and "favicon" not in m]
    if STATIC:  # a static host has no /api: those failed probes are expected and handled
        sev = [m for m in sev if "/api/" not in m]
    result(S, "no SEVERE console errors", not sev, sev[:2])


def main():
    data = new_data_dir()
    srv = static = drv = None
    try:
        if STATIC:
            static = start_static()
            base = f"http://127.0.0.1:{STATIC_PORT}"
            time.sleep(2)
        else:
            srv = Server(data)
            srv.start()
            base = f"http://127.0.0.1:{srv.port}"
        drv = make_driver(1280, 800)
        drv.get(f"{base}/?{CAM}")
        wait(drv, 90).until(lambda d: d.find_elements(By.TAG_NAME, "canvas"))
        time.sleep(30)
        open_masjid_card(drv)
        check_viewer(drv)
        check_return(drv)
    except Exception as exc:  # noqa: BLE001
        result(S, "run completed without an unexpected error", False, repr(exc)[:240])
        if drv:
            shot(drv, f"{S}_failure")
    finally:
        if drv:
            drv.quit()
        if srv:
            srv.stop()
        if static:
            static.terminate()
        cleanup(data)
    finish()


if __name__ == "__main__":
    main()
