"""Reusable browser steps for the end-to-end tests. All uploaded content is SYNTHETIC sample content."""
import time

from selenium.webdriver import ActionChains
from selenium.webdriver.common.by import By

from e2e_lib import ROOT, clickable, exists, js_click, tid, wait

SAMPLES = ROOT / "public" / "samples"
FIX = ROOT / "tests" / "fixtures"
CAM = "cam=40,60,70,20,0,10"
CLICK_SPOTS = [(0.62, 0.62), (0.55, 0.7), (0.7, 0.55), (0.4, 0.75), (0.8, 0.7), (0.3, 0.6), (0.5, 0.45)]


def pick_building(drv):
    """Clicks the map until a building card with the interior section opens; returns the building name."""
    canvas = drv.find_element(By.TAG_NAME, "canvas")
    w, h = canvas.size["width"], canvas.size["height"]
    for fx, fy in CLICK_SPOTS:
        ActionChains(drv).move_to_element_with_offset(canvas, int(fx * w - w / 2), int(fy * h - h / 2)).click().perform()
        time.sleep(2.5)
        if exists(drv, "interior-section"):
            return drv.find_element(By.CSS_SELECTOR, "h2.text-base").text
    return None


def open_upload_dialog(drv):
    js_click(drv, clickable(drv, "interiors-button"))
    js_click(drv, clickable(drv, "add-interior"))
    tid(drv, "upload-dialog")


def import_enabled(drv):
    return drv.find_element(By.CSS_SELECTOR, '[data-testid="import-button"]').is_enabled()


def send_file(drv, kind, path, expect):
    drv.find_element(By.CSS_SELECTOR, f'[data-testid="file-{kind}"]').send_keys(str(path))
    wait(drv, 40).until(lambda d: expect in d.find_element(By.CSS_SELECTOR, f'[data-testid="result-{kind}"]').text)
    return drv.find_element(By.CSS_SELECTOR, f'[data-testid="result-{kind}"]').text


def add_room(drv, index, name, start):
    js_click(drv, clickable(drv, "add-room"))
    drv.find_elements(By.CSS_SELECTOR, '[data-testid="room-name-input"]')[index].send_keys(name)
    drv.find_elements(By.CSS_SELECTOR, '[data-testid="room-start-input"]')[index].send_keys(start)


def wait_model_loaded(drv, timeout=60):
    wait(drv, timeout).until(lambda d: exists(d, "interior-viewer") and not exists(d, "interior-loading"))
    time.sleep(2)


def video_ready(drv):
    v = tid(drv, "walkthrough-video")
    wait(drv, 30).until(lambda d: d.execute_script("return arguments[0].readyState >= 2", v))
    return v
