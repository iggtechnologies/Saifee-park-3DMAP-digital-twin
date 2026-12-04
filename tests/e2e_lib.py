"""Helpers for the browser end-to-end tests: managed production server + headless Chrome (software WebGL)."""
import os
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait

ROOT = Path(__file__).resolve().parent.parent
SHOTS = ROOT / "screenshots"
SHOTS.mkdir(exist_ok=True)
CHROME = os.environ.get("CHROME_PATH", r"C:\Program Files\Google\Chrome\Application\chrome.exe")
PORT = int(os.environ.get("E2E_PORT", "4180"))
BASE = f"http://127.0.0.1:{PORT}"

for _s in (sys.stdout, sys.stderr):
    _s.reconfigure(encoding='utf-8', errors='replace')  # Windows consoles default to cp1252

_results = []


def result(suite, name, ok, detail=""):
    _results.append(ok)
    print(f"{'PASS' if ok else 'FAIL'}  [{suite}] {name}{('  - ' + str(detail)) if detail else ''}", flush=True)


class Server:
    """Runs `node server/index.mjs` on a private data folder, like `npm start` does."""

    def __init__(self, data_dir):
        self.data_dir = data_dir
        self.port = PORT
        self.proc = None

    def start(self):
        env = dict(os.environ, PORT=str(PORT), DATA_DIR=str(self.data_dir), HOST="127.0.0.1")
        self.proc = subprocess.Popen(["node", "server/index.mjs"], cwd=ROOT, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(60):
            try:
                urllib.request.urlopen(f"{BASE}/api/health", timeout=1)
                return
            except Exception:  # noqa: BLE001
                time.sleep(0.25)
        raise RuntimeError("server did not start")

    def stop(self):
        if self.proc:
            self.proc.terminate()
            try:
                self.proc.wait(10)
            except subprocess.TimeoutExpired:
                self.proc.kill()
            self.proc = None


def new_data_dir():
    return Path(tempfile.mkdtemp(prefix="saifee-e2e-"))


def cleanup(path):
    shutil.rmtree(path, ignore_errors=True)


def make_driver(width=1600, height=900):
    o = Options()
    o.binary_location = CHROME
    for a in ("--headless=new", f"--window-size={width},{height}", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
              "--ignore-gpu-blocklist", "--enable-webgl", "--hide-scrollbars", "--disable-dev-shm-usage", "--autoplay-policy=no-user-gesture-required"):
        o.add_argument(a)
    o.set_capability("goog:loggingPrefs", {"browser": "ALL"})
    d = webdriver.Chrome(options=o)
    d.set_page_load_timeout(180)
    d.set_script_timeout(60)
    d.set_window_size(width, height)
    return d


def wait(drv, timeout=60):
    return WebDriverWait(drv, timeout, poll_frequency=0.5)


def tid(drv, name, timeout=30):
    return wait(drv, timeout).until(EC.presence_of_element_located((By.CSS_SELECTOR, f'[data-testid="{name}"]')))


def clickable(drv, name, timeout=30):
    return wait(drv, timeout).until(EC.element_to_be_clickable((By.CSS_SELECTOR, f'[data-testid="{name}"]')))


def js_click(drv, el):
    drv.execute_script("arguments[0].click()", el)


def exists(drv, name):
    return bool(drv.find_elements(By.CSS_SELECTOR, f'[data-testid="{name}"]'))


def shot(drv, name):
    try:
        drv.save_screenshot(str(SHOTS / f"{name}.png"))
        return True
    except Exception as exc:  # noqa: BLE001 - software GL sometimes times out; never abort the test run
        print(f"  (screenshot {name} skipped: {str(exc)[:50]!r})", flush=True)
        return False


def severe_logs(drv):
    try:
        return [l["message"][:220] for l in drv.get_log("browser") if l["level"] == "SEVERE"]
    except Exception:  # noqa: BLE001
        return []


def finish():
    failed = _results.count(False)
    print(f"\n{_results.count(True)} passed, {failed} failed", flush=True)
    sys.exit(1 if failed else 0)
