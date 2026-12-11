"""End-to-end seamless Masjid entry against the static production build."""
import io
import time
from collections import Counter

from PIL import Image
from selenium.webdriver.common.by import By

from e2e_lib import exists, finish, js_click, make_driver, result, severe_logs, shot, tid, wait
from e2e_madresa_lib import STATIC_PORT, glb_requests, start_static
from e2e_steps import CAM

S = "masjid-transition"


def canvas_colours(drv):
    png = drv.find_element(By.CSS_SELECTOR, '[data-testid="masjid-interior"] canvas').screenshot_as_png
    image = Image.open(io.BytesIO(png)).convert("RGB").resize((160, 120))
    pixels = list(image.getdata())
    bins = Counter((r // 16, g // 16, b // 16) for r, g, b in pixels)
    background = sum(1 for pixel in pixels if pixel == (30, 37, 48)) / len(pixels)
    return len(bins), background


def enable_touch(drv):
    drv.execute_cdp_cmd("Emulation.setTouchEmulationEnabled", {"enabled": True, "maxTouchPoints": 5})
    drv.refresh()


def enter_masjid(drv):
    wait(drv, 90).until(lambda d: d.find_elements(By.TAG_NAME, "canvas"))
    time.sleep(20)
    result(S, "scan is lazy until physical entry", glb_requests(drv) == 0)
    result(S, "no manual Interior View control is present", not exists(drv, "open-interior"))
    drv.execute_script("window.dispatchEvent(new Event('saifee:test-enter-masjid'))")
    tid(drv, "masjid-interior", 45)


def check_interior(drv):
    wait(drv, 90).until(lambda d: not exists(d, "masjid-interior-loading") or exists(d, "masjid-interior-error"))
    result(S, "interior loads without an error", not exists(drv, "masjid-interior-error"))
    result(S, "actual scan GLB is requested once", glb_requests(drv) == 1, glb_requests(drv))
    tid(drv, "visitor-journey", 20)
    stage_buttons = drv.find_elements(By.CSS_SELECTOR, '[data-testid="visitor-journey"] ol > li > button')
    result(S, "all 10 visitor journey stages appear", len(stage_buttons) == 10, len(stage_buttons))
    text = drv.find_element(By.CSS_SELECTOR, '[data-testid="visitor-journey"]').text
    for phrase in ("Breakfast & Coffee", "Freshen Up", "ITS Scan & Stickers", "Enter the Sehen",
                   "Araz Your DD & Cheque", "Hawaij", "Vajebaat Araz", "Takhmeen for 1449 H",
                   "Namaaz & Niyaaz", "Proceed to Your Destination"):
        result(S, f"journey includes {phrase}", phrase in text)
    stage_buttons[-1].click()
    result(S, "journey stage navigation does not mark completion", "aria-current" in stage_buttons[-1].get_attribute("outerHTML"))
    next_button = drv.find_element(By.CSS_SELECTOR, '[aria-label="Next journey stage"]')
    result(S, "next journey control is disabled at the final stage", not next_button.is_enabled())
    js_click(drv, drv.find_element(By.CSS_SELECTOR, '[aria-label="Previous journey stage"]'))
    wait(drv, 5).until(lambda d: "STEP 09 OF 10" in d.find_element(By.CSS_SELECTOR, '[data-testid="visitor-journey"]').text)
    result(S, "previous journey control selects the prior stage", True)
    labels = drv.find_elements(By.CSS_SELECTOR, '[data-testid="masjid-interior"] div[class*="uppercase"][class*="tracking"]')
    result(S, "interior labels are rendered", len(labels) >= 18, len(labels))
    bins, bg = canvas_colours(drv)
    result(S, "scan renders textured geometry", bins > 40 and bg < 0.9, f"{bins} colour bins, background share {bg:.2f}")
    shot(drv, "masjid_transition_01_interior")

    journey = tid(drv, "visitor-journey")
    header = journey.find_element(By.TAG_NAME, "button")
    js_click(drv, header)
    wait(drv, 5).until(lambda d: d.find_element(By.CSS_SELECTOR, '[data-testid="visitor-journey"] button').get_attribute("aria-expanded") == "false")
    result(S, "timeline collapses", not exists(drv, "visitor-journey") or len(drv.find_elements(By.CSS_SELECTOR, '[data-testid="visitor-journey"] ol')) == 0)
    js_click(drv, tid(drv, "visitor-journey").find_element(By.TAG_NAME, "button"))
    wait(drv, 5).until(lambda d: d.find_element(By.CSS_SELECTOR, '[data-testid="visitor-journey"] button').get_attribute("aria-expanded") == "true")
    result(S, "timeline reopens", len(drv.find_elements(By.CSS_SELECTOR, '[data-testid="visitor-journey"] ol')) == 1)


def check_exit_and_reentry(drv):
    js_click(drv, tid(drv, "exit-masjid"))
    wait(drv, 10).until(lambda d: not exists(d, "masjid-interior"))
    result(S, "exit returns to the exterior scene", bool(drv.find_elements(By.TAG_NAME, "canvas")))
    result(S, "AR Nav remains available", bool(drv.find_elements(By.CSS_SELECTOR, '[aria-label="AR Navigation"]')))
    drv.execute_script("window.dispatchEvent(new Event('saifee:test-enter-masjid'))")
    time.sleep(0.5)
    if not exists(drv, "masjid-interior"):
        drv.execute_script("window.dispatchEvent(new Event('saifee:test-enter-masjid'))")
    tid(drv, "masjid-interior", 45)
    result(S, "Masjid can be entered again", exists(drv, "masjid-interior"))
    shot(drv, "masjid_transition_02_reentry")


def main():
    static = None
    drv = None
    try:
        static = start_static()
        drv = make_driver(1280, 800)
        drv.get(f"http://127.0.0.1:{STATIC_PORT}/?{CAM}&testMasjidEntry=1")
        enable_touch(drv)
        drv.get(f"http://127.0.0.1:{STATIC_PORT}/?{CAM}&testMasjidEntry=1")
        enter_masjid(drv)
        check_interior(drv)
        check_exit_and_reentry(drv)
        sev = [m for m in severe_logs(drv) if "Pointer Lock" not in m and "favicon" not in m and "/api/" not in m]
        result(S, "no SEVERE browser errors", not sev, sev[:2])
    except Exception as exc:
        result(S, "run completed without an unexpected error", False, repr(exc)[:240])
        if drv:
            shot(drv, "masjid_transition_failure")
    finally:
        if drv:
            drv.quit()
        if static:
            static.terminate()
    finish()


if __name__ == "__main__":
    main()
