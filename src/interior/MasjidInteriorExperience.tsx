import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, DoorOpen, ExternalLink, LocateFixed } from 'lucide-react';

interface Props {
  onExit: () => void;
}

type GpsStatus = 'searching' | 'active' | 'off' | 'unavailable';

type PlannerWin = Window & {
  eval: (code: string) => unknown;
  __spawnEntranceVisitor?: () => void;
  __moveVisitor?: (forward: number, right: number, dt: number) => void;
  __moveVisitorToOffset?: (dxFt: number, dzFt: number) => void;
  __getVisitorPos?: () => [number, number] | null;
};

const METERS_TO_FEET = 3.28084;

export function MasjidInteriorExperience({ onExit }: Props) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const autoStartedRef = useRef(false);
  const heldDirsRef = useRef({ forward: false, backward: false, left: false, right: false });
  const rafRef = useRef<number | null>(null);

  const [gpsEnabled, setGpsEnabled] = useState(true);
  const [gpsStatus, setGpsStatus] = useState<GpsStatus>(() =>
    typeof navigator !== 'undefined' && 'geolocation' in navigator ? 'searching' : 'unavailable',
  );
  const gpsAnchorRef = useRef<{ lat: number; lon: number; modelX: number; modelZ: number } | null>(null);

  const installPlannerBridge = useCallback((win: PlannerWin) => {
    try {
      win.eval(`
        if (!window.__styleVisitor) {
          window.__styleVisitor = function(p) {
            if (!p || !p.g) return;
            if (p.g.userData && p.g.userData.fig) p.g.userData.fig.scale.setScalar(1.75);
            if (p.g.userData && p.g.userData.disc) p.g.userData.disc.scale.setScalar(1.55);
            if (p.g.userData && p.g.userData.ring) p.g.userData.ring.scale.setScalar(1.55);
            if (p.label) {
              p.label.scale.set(6.2, 1.4, 1);
              p.label.position.y = p.g.position.y + 8.6;
            }
          };
        }
        if (!window.__spawnEntranceVisitor) {
          window.__spawnEntranceVisitor = function() {
            if (typeof PP === 'undefined') return;
            if (PP.length === 0) {
              var addBtn = document.getElementById('addP');
              if (addBtn) addBtn.click();
            }
            var p = PP[0];
            if (!p) return;
            var startX = 40.3, startZ = -3.4;
            if (typeof MODEL !== 'undefined' && Array.isArray(MODEL.SPOTS) && MODEL.SPOTS[0]) {
              startX = MODEL.SPOTS[0][1];
              startZ = MODEL.SPOTS[0][2];
            }
            if (typeof place === 'function') {
              place(p, startX, startZ);
              p.g.rotation.y = 0; // face South from Entrance Lobby into Reception
            }
            window.__styleVisitor(p);
            if (typeof select === 'function') select(p);
          };
        }
        if (!window.__getVisitorPos) {
          window.__getVisitorPos = function() {
            if (typeof PP === 'undefined' || PP.length === 0) return null;
            var p = (typeof selected !== 'undefined' && selected) ? selected : PP[0];
            if (!p || !p.g) return null;
            return [p.g.position.x, p.g.position.z];
          };
        }
        if (!window.__moveVisitor) {
          window.__moveVisitor = function(fwd, right, dt) {
            if (typeof PP === 'undefined' || PP.length === 0) return;
            var p = (typeof selected !== 'undefined' && selected) ? selected : PP[0];
            if (!p || typeof sph === 'undefined' || typeof place !== 'function') return;
            var fx = -Math.sin(sph.th), fz = -Math.cos(sph.th);
            var rx = Math.cos(sph.th), rz = -Math.sin(sph.th);
            var vx = fx * fwd + rx * right;
            var vz = fz * fwd + rz * right;
            var len = Math.hypot(vx, vz);
            if (len < 1e-5) return;
            vx /= len; vz /= len;
            var speed = 13;
            var dist = speed * Math.min(dt, 0.05);
            place(p, p.g.position.x + vx * dist, p.g.position.z + vz * dist);
            p.g.rotation.y = Math.atan2(vx, vz);
            window.__styleVisitor(p);
          };
        }
        if (!window.__moveVisitorToOffset) {
          window.__moveVisitorToOffset = function(targetX, targetZ) {
            if (typeof PP === 'undefined' || PP.length === 0) return;
            var p = (typeof selected !== 'undefined' && selected) ? selected : PP[0];
            if (!p || typeof place !== 'function') return;
            var dx = targetX - p.g.position.x;
            var dz = targetZ - p.g.position.z;
            if (Math.hypot(dx, dz) < 0.15) return;
            place(p, targetX, targetZ);
            p.g.rotation.y = Math.atan2(dx, dz);
            window.__styleVisitor(p);
          };
        }
      `);
    } catch {
      // Ignore if iframe is not same-origin or still initializing.
    }
  }, []);

  const handleIframeLoad = useCallback(() => {
    if (autoStartedRef.current) return;
    autoStartedRef.current = true;
    const win = iframeRef.current?.contentWindow as PlannerWin | null;
    if (!win) return;

    const mapKey = (key: string): 'forward' | 'backward' | 'left' | 'right' | null => {
      const k = key.toLowerCase();
      if (k === 'w' || k === 'arrowup') return 'forward';
      if (k === 's' || k === 'arrowdown') return 'backward';
      if (k === 'a' || k === 'arrowleft') return 'left';
      if (k === 'd' || k === 'arrowright') return 'right';
      return null;
    };
    win.addEventListener('keydown', (event: KeyboardEvent) => {
      if (event.code === 'Escape') {
        onExit();
        return;
      }
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      const dir = mapKey(event.key);
      if (dir) {
        event.preventDefault();
        heldDirsRef.current[dir] = true;
      }
    });
    win.addEventListener('keyup', (event: KeyboardEvent) => {
      const dir = mapKey(event.key);
      if (dir) heldDirsRef.current[dir] = false;
    });

    window.setTimeout(() => {
      installPlannerBridge(win);
      try {
        win.__spawnEntranceVisitor?.();
        win.focus();
      } catch {
        // Ignore if planner is not ready.
      }
    }, 650);
  }, [installPlannerBridge, onExit]);

  // Manual D-pad / keyboard walk loop (keeps GPS anchor synced to manual moves)
  useEffect(() => {
    let lastTime = performance.now();
    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      const h = heldDirsRef.current;
      const fwd = (h.forward ? 1 : 0) - (h.backward ? 1 : 0);
      const right = (h.right ? 1 : 0) - (h.left ? 1 : 0);
      if (fwd !== 0 || right !== 0) {
        const win = iframeRef.current?.contentWindow as PlannerWin | null;
        if (win) {
          if (!win.__moveVisitor) installPlannerBridge(win);
          win.__moveVisitor?.(fwd, right, dt);
          if (gpsAnchorRef.current && win.__getVisitorPos) {
            const pos = win.__getVisitorPos();
            if (pos) {
              gpsAnchorRef.current.modelX = pos[0];
              gpsAnchorRef.current.modelZ = pos[1];
            }
          }
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [installPlannerBridge]);

  // Live GPS tracking: translates real-world movement relative to first GPS fix into feet inside the aerial plan
  useEffect(() => {
    if (!gpsEnabled) {
      setGpsStatus('off');
      return;
    }
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setGpsStatus('unavailable');
      return;
    }
    setGpsStatus('searching');

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const win = iframeRef.current?.contentWindow as PlannerWin | null;
        if (!win) return;
        if (!win.__moveVisitorToOffset) installPlannerBridge(win);

        if (!gpsAnchorRef.current) {
          const cur = win.__getVisitorPos?.() ?? [40.3, -3.4];
          gpsAnchorRef.current = {
            lat: latitude,
            lon: longitude,
            modelX: cur[0],
            modelZ: cur[1],
          };
          setGpsStatus('active');
          return;
        }

        const anchor = gpsAnchorRef.current;
        const dNorthM = (latitude - anchor.lat) * 111320;
        const dEastM = (longitude - anchor.lon) * 111320 * Math.cos((anchor.lat * Math.PI) / 180);
        const stepDistM = Math.hypot(dNorthM, dEastM);
        setGpsStatus('active');

        // Ignore sub-meter GPS jitter and extreme multi-kilometer jumps
        if (stepDistM < 0.7 || stepDistM > 50) return;

        const targetX = anchor.modelX + dEastM * METERS_TO_FEET;
        const targetZ = anchor.modelZ - dNorthM * METERS_TO_FEET;
        win.__moveVisitorToOffset?.(targetX, targetZ);

        // Advance anchor so manual D-pad steps stay consistent with GPS
        anchor.lat = latitude;
        anchor.lon = longitude;
        const updated = win.__getVisitorPos?.();
        if (updated) {
          anchor.modelX = updated[0];
          anchor.modelZ = updated[1];
        }
      },
      () => {
        setGpsStatus('unavailable');
      },
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 10000 },
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [gpsEnabled, installPlannerBridge]);

  const setDir = useCallback((dir: 'forward' | 'backward' | 'left' | 'right', active: boolean) => {
    heldDirsRef.current[dir] = active;
  }, []);

  const stopAllDirs = useCallback(() => {
    heldDirsRef.current.forward = false;
    heldDirsRef.current.backward = false;
    heldDirsRef.current.left = false;
    heldDirsRef.current.right = false;
  }, []);

  useEffect(() => {
    const mapKey = (key: string): 'forward' | 'backward' | 'left' | 'right' | null => {
      const k = key.toLowerCase();
      if (k === 'w' || k === 'arrowup') return 'forward';
      if (k === 's' || k === 'arrowdown') return 'backward';
      if (k === 'a' || k === 'arrowleft') return 'left';
      if (k === 'd' || k === 'arrowright') return 'right';
      return null;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === 'Escape') {
        onExit();
        return;
      }
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      const dir = mapKey(event.key);
      if (dir) {
        event.preventDefault();
        setDir(dir, true);
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const dir = mapKey(event.key);
      if (dir) setDir(dir, false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', stopAllDirs);
    return () => {
      stopAllDirs();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', stopAllDirs);
    };
  }, [onExit, setDir, stopAllDirs]);

  return (
    <div
      className="fixed inset-0 z-40 bg-[#181b20]"
      data-testid="masjid-interior"
      role="dialog"
      aria-label="Madresa Hamidiya — 3D floor and sharaf planner"
    >
      <iframe
        ref={iframeRef}
        src="/planner/index.html"
        title="Madresa Hamidiya — 3D floor and sharaf planner"
        className="h-full w-full border-0"
        allowFullScreen
        onLoad={handleIframeLoad}
        data-testid="planner-iframe"
      />

      <div className="fixed right-3 top-3 z-[60] flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            gpsAnchorRef.current = null;
            setGpsEnabled((prev) => !prev);
          }}
          className={`flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold shadow-md backdrop-blur-md transition-colors ${
            gpsStatus === 'active'
              ? 'border-emerald-400/50 bg-emerald-950/90 text-emerald-100'
              : 'border-[#c5a467]/40 bg-[#163329]/90 text-[#faf6ee] hover:bg-[#1d4235]'
          }`}
          data-testid="interior-gps-toggle"
          title="Toggle live GPS character movement"
        >
          <LocateFixed className="h-3.5 w-3.5 text-[#c5a467]" />
          {gpsStatus === 'active'
            ? 'GPS Live'
            : gpsStatus === 'searching'
              ? 'GPS...'
              : gpsStatus === 'off'
                ? 'GPS Off'
                : 'GPS N/A'}
        </button>
        <a
          href="/planner/index.html"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 rounded-full border border-[#c5a467]/40 bg-[#163329]/90 px-3.5 py-2 text-xs font-semibold text-[#faf6ee] shadow-md backdrop-blur-md transition-colors hover:bg-[#1d4235]"
          data-testid="open-planner-link"
        >
          <ExternalLink className="h-3.5 w-3.5 text-[#c5a467]" />
          Open Planner
        </a>
        <button
          type="button"
          onClick={onExit}
          className="flex items-center gap-2 rounded-full border border-[#c5a467]/40 bg-[#163329]/90 px-4 py-2 text-xs font-semibold text-[#faf6ee] shadow-md backdrop-blur-md transition-colors hover:bg-[#1d4235]"
          data-testid="exit-masjid"
        >
          <DoorOpen className="h-4 w-4 text-[#c5a467]" />
          Exit Masjid
        </button>
      </div>

      {/* Directional walk controls moving the spawned person from the aerial dollhouse POV */}
      <div
        className="pointer-events-auto fixed bottom-16 left-6 z-[60] flex flex-col items-center gap-1.5 select-none"
        data-testid="interior-walk-controls"
      >
        <button
          type="button"
          aria-label="Walk forward"
          onPointerDown={(e) => {
            e.preventDefault();
            setDir('forward', true);
          }}
          onPointerUp={() => setDir('forward', false)}
          onPointerCancel={() => setDir('forward', false)}
          onPointerLeave={() => setDir('forward', false)}
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-slate-900/75 text-white shadow-lg backdrop-blur-md active:scale-95 active:bg-emerald-600/80"
        >
          <ChevronUp className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Walk left"
            onPointerDown={(e) => {
              e.preventDefault();
              setDir('left', true);
            }}
            onPointerUp={() => setDir('left', false)}
            onPointerCancel={() => setDir('left', false)}
            onPointerLeave={() => setDir('left', false)}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-slate-900/75 text-white shadow-lg backdrop-blur-md active:scale-95 active:bg-emerald-600/80"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Walk backward"
            onPointerDown={(e) => {
              e.preventDefault();
              setDir('backward', true);
            }}
            onPointerUp={() => setDir('backward', false)}
            onPointerCancel={() => setDir('backward', false)}
            onPointerLeave={() => setDir('backward', false)}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-slate-900/75 text-white shadow-lg backdrop-blur-md active:scale-95 active:bg-emerald-600/80"
          >
            <ChevronDown className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Walk right"
            onPointerDown={(e) => {
              e.preventDefault();
              setDir('right', true);
            }}
            onPointerUp={() => setDir('right', false)}
            onPointerCancel={() => setDir('right', false)}
            onPointerLeave={() => setDir('right', false)}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-slate-900/75 text-white shadow-lg backdrop-blur-md active:scale-95 active:bg-emerald-600/80"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
        <span className="text-[10px] font-medium text-white/75 drop-shadow">Hold arrows to walk</span>
      </div>
    </div>
  );
}
