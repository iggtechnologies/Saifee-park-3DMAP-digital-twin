"""End-to-end: upload -> import -> interior viewer -> rooms -> video -> restart -> persistence.

Runs against the PRODUCTION build served by server/index.mjs (what `npm start` runs) in headless Chrome.
usage: python tests/e2e.py        (run `npm run build` first)
All uploaded content is SYNTHETIC sample content (public/samples, tests/fixtures).
"""
import time

from selenium.webdriver.common.by import By

from e2e_lib import (BASE, Server, cleanup, clickable, exists, finish, js_click, make_driver, new_data_dir, result, severe_logs, shot, tid, wait)
from e2e_steps import (CAM, FIX, SAMPLES, add_room, import_enabled, open_upload_dialog, pick_building, send_file, video_ready, wait_model_loaded)

S = "e2e"


def upload_flow(drv):
    name = pick_building(drv)
    result(S, "exterior: clicking a building opens its card", name is not None, name)
    result(S, "card says no interior uploaded yet", exists(drv, "no-interior") and not exists(drv, "open-interior"))
    shot(drv, "e2e_01_card_no_interior")

    open_upload_dialog(drv)
    picked = tid(drv, "picked-building").text
    result(S, "upload dialog preselects the selected building", bool(name) and name in picked, picked)
    result(S, "Import disabled until a file passes validation", not import_enabled(drv))

    drv.find_element(By.CSS_SELECTOR, '[data-testid="file-model"]').send_keys(str(FIX / "fake.glb"))
    wait(drv, 20).until(lambda d: "rejected" in d.find_element(By.CSS_SELECTOR, '[data-testid="result-model"]').text)
    result(S, "invalid model shows a clear rejection", True)
    result(S, "Import stays disabled after a rejected file", not import_enabled(drv))

    send_file(drv, "model", SAMPLES / "sample-ground.glb", "passed validation")
    st = drv.find_element(By.CSS_SELECTOR, '[data-testid="stats-model"]').text
    result(S, "valid GLB passes validation, triangle count shown", "triangles" in st, st)
    send_file(drv, "video", SAMPLES / "sample-walkthrough.mp4", "passed validation")
    vs = drv.find_element(By.CSS_SELECTOR, '[data-testid="stats-video"]').text
    result(S, "video validated: codec, duration and size read", "avc1" in vs and "6.0 s" in vs, vs)

    add_room(drv, 0, "Living room (sample)", "0:00")
    add_room(drv, 1, "Kitchen (sample)", "0:03")
    drv.find_element(By.CSS_SELECTOR, '[data-testid="floor-label-input"]').send_keys("Ground floor (sample)")
    shot(drv, "e2e_02_upload_dialog")
    result(S, "Import enabled once a valid file is uploaded", import_enabled(drv))

    js_click(drv, clickable(drv, "import-button"))
    tid(drv, "interior-viewer", 40)
    result(S, "import opens the interior viewer", True)
    result(S, "viewer shows the building name", name in tid(drv, "interior-title").text)
    wait_model_loaded(drv)
    result(S, "3D model loaded in the viewer", not exists(drv, "interior-error"))
    shot(drv, "e2e_03_interior_viewer")
    rooms = [e.text for e in drv.find_elements(By.CSS_SELECTOR, '[data-testid="room-button"]')]
    result(S, "room list shows both rooms with timestamps", len(rooms) == 2 and "0:03" in rooms[1], rooms)

    vid = video_ready(drv)
    dur = drv.execute_script("return arguments[0].duration", vid)
    result(S, "walkthrough video decodes in the browser", 5.5 < dur < 6.5, f"{dur:.1f}s")
    js_click(drv, drv.find_elements(By.CSS_SELECTOR, '[data-testid="room-button"]')[1])
    time.sleep(2)
    t = drv.execute_script("return arguments[0].currentTime", vid)
    result(S, "clicking a room seeks the video to its timestamp", t >= 2.5, f"currentTime {t:.1f}s")
    result(S, "'Viewing' indicator follows the room", "Kitchen" in tid(drv, "current-room").text)
    result(S, "user-uploaded interior is not auto-badged SAMPLE", not exists(drv, "sample-badge"))
    js_click(drv, tid(drv, "toggle-labels"))
    js_click(drv, tid(drv, "toggle-labels"))
    result(S, "label toggle works", not exists(drv, "interior-error"))

    js_click(drv, clickable(drv, "exit-interior"))
    time.sleep(1.5)
    result(S, "exit returns to the exterior map", not exists(drv, "interior-viewer") and bool(drv.find_elements(By.TAG_NAME, "canvas")))
    again = pick_building(drv)
    result(S, "the building card now offers Interior View", exists(drv, "open-interior"), again)
    shot(drv, "e2e_04_back_to_exterior")
    sev = severe_logs(drv)
    result(S, "no SEVERE console errors during upload flow", not sev, sev[:1])


def restart_flow(srv):
    srv.stop()
    srv.start()
    drv = make_driver()
    try:
        drv.get(f"http://127.0.0.1:{srv.port}/?{CAM}")
        time.sleep(35)
        js_click(drv, clickable(drv, "interiors-button"))
        time.sleep(2)
        rows = [r.text for r in drv.find_elements(By.CSS_SELECTOR, '[data-testid="library-row"]')]
        result(S, "after server restart + reload the interior is still listed", len(rows) == 1 and "Ground floor" in rows[0], rows)
        js_click(drv, drv.find_element(By.CSS_SELECTOR, '[data-testid="library-row"] button'))
        tid(drv, "interior-viewer", 30)
        wait_model_loaded(drv)
        video_ready(drv)
        result(S, "model and video still load after restart", not exists(drv, "interior-error"))
        shot(drv, "e2e_05_after_restart")
    finally:
        drv.quit()


def main():
    data = new_data_dir()
    srv = Server(data)
    drv = None
    try:
        srv.start()
        drv = make_driver()
        drv.get(f"{BASE}/?{CAM}")
        time.sleep(35)
        upload_flow(drv)
        drv.quit()
        drv = None
        restart_flow(srv)
    except Exception as exc:  # noqa: BLE001
        result(S, "run completed without an unexpected error", False, repr(exc)[:200])
        if drv:
            shot(drv, "e2e_failure")
    finally:
        if drv:
            drv.quit()
        srv.stop()
        cleanup(data)
    finish()


if __name__ == "__main__":
    main()
