import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  Camera,
  Compass,
  MapPin,
  Navigation,
  X,
} from 'lucide-react';
import type { Landmark, RouteResult } from '../../types/map';
import { lonLatToXZ } from '../../utils/osmLoader';

interface ArNavigationViewProps {
  landmarks: Landmark[];
  activeRoute: RouteResult | null;
  playerPos: [number, number];
  onSelectPlace: (id: string) => void;
  onExit: () => void;
}

function normalizeDeg(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function signedAngleDiff(targetDeg: number, currentDeg: number): number {
  return ((targetDeg - currentDeg + 540) % 360) - 180;
}

function bearingDeg(fromX: number, fromZ: number, toX: number, toZ: number): number {
  return normalizeDeg((Math.atan2(toX - fromX, -(toZ - fromZ)) * 180) / Math.PI);
}

/**
 * Lightweight Camera + GPS + Compass AR Navigation overlay.
 * Reuses existing A* route waypoints and nearby (< 180 m) landmarks without loading 3D meshes.
 */
export default function ArNavigationView({
  landmarks,
  activeRoute,
  playerPos,
  onSelectPlace,
  onExit,
}: ArNavigationViewProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraState, setCameraState] = useState<'requesting' | 'active' | 'denied'>(() =>
    typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function'
      ? 'requesting'
      : 'denied',
  );
  const [cameraError, setCameraError] = useState<string | null>(() =>
    typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function'
      ? null
      : 'Camera API is unavailable in this browser (HTTPS required).',
  );

  const [gpsPos, setGpsPos] = useState<[number, number] | null>(null);
  const [gpsAccuracyM, setGpsAccuracyM] = useState<number | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(() =>
    typeof navigator !== 'undefined' && navigator.geolocation
      ? null
      : 'Geolocation unavailable; using map anchor.',
  );
  const [anchorId, setAnchorId] = useState<string>('auto');

  const [headingDeg, setHeadingDeg] = useState<number>(0);
  const [compassAvailable, setCompassAvailable] = useState<boolean>(false);
  const [needsIosPermission, setNeedsIosPermission] = useState<boolean>(() => {
    const dev = typeof DeviceOrientationEvent !== 'undefined'
      ? (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> })
      : null;
    return Boolean(dev && typeof dev.requestPermission === 'function');
  });

  // 1. Start rear camera stream and stop all tracks immediately on exit
  useEffect(() => {
    let active = true;
    let stream: MediaStream | null = null;

    if (typeof navigator.mediaDevices?.getUserMedia !== 'function') return;

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      .then((s) => {
        if (!active) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        if (videoRef.current) {
          videoRef.current.srcObject = s;
        }
        setCameraState('active');
      })
      .catch(() => {
        if (!active) return;
        setCameraState('denied');
        setCameraError('Camera permission denied or no camera found. Showing compass HUD fallback.');
      });

    return () => {
      active = false;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // 2. Watch GPS position (mapped to Saifee Park local XZ metres)
  useEffect(() => {
    if (!navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const [x, z] = lonLatToXZ(pos.coords.longitude, pos.coords.latitude);
        // Only use GPS directly if within 2 km of Saifee Park; otherwise keep map/anchor fallback.
        if (Math.hypot(x, z) <= 2000) {
          setGpsPos([x, z]);
          setGpsAccuracyM(Math.round(pos.coords.accuracy));
          setGpsError(null);
        } else {
          setGpsError('Outside Marol/Saifee Park GPS range; using map anchor.');
        }
      },
      () => {
        setGpsError('Location permission denied; using map anchor.');
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 10000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  // 3. Listen to device compass orientation
  useEffect(() => {
    const onOrient = (e: DeviceOrientationEvent) => {
      const ev = e as DeviceOrientationEvent & { webkitCompassHeading?: number };
      if (typeof ev.webkitCompassHeading === 'number' && Number.isFinite(ev.webkitCompassHeading)) {
        setHeadingDeg(normalizeDeg(ev.webkitCompassHeading));
        setCompassAvailable(true);
      } else if (typeof e.alpha === 'number' && Number.isFinite(e.alpha)) {
        setHeadingDeg(normalizeDeg(360 - e.alpha));
        setCompassAvailable(true);
      }
    };
    window.addEventListener('deviceorientationabsolute', onOrient as EventListener, true);
    window.addEventListener('deviceorientation', onOrient, true);
    return () => {
      window.removeEventListener('deviceorientationabsolute', onOrient as EventListener, true);
      window.removeEventListener('deviceorientation', onOrient, true);
    };
  }, []);

  const requestIosCompass = async () => {
    const dev = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
    if (typeof dev?.requestPermission === 'function') {
      try {
        const res = await dev.requestPermission();
        if (res === 'granted') setNeedsIosPermission(false);
      } catch {
        setNeedsIosPermission(false);
      }
    }
  };

  // Resolve active user [x, z] from manual anchor, GPS, or current map position
  const userPos = useMemo<[number, number]>(() => {
    if (anchorId !== 'auto') {
      const lm = landmarks.find((l) => l.id === anchorId);
      if (lm) return [lm.position[0], lm.position[2]];
    }
    return gpsPos ?? playerPos;
  }, [anchorId, landmarks, gpsPos, playerPos]);

  // Nearby landmarks (< 180 m) projected into horizontal AR FOV (-48°..+48°)
  const visibleLabels = useMemo(() => {
    return landmarks
      .filter((lm) => lm.category !== 'area')
      .map((lm) => {
        const dist = Math.hypot(lm.position[0] - userPos[0], lm.position[2] - userPos[1]);
        const bear = bearingDeg(userPos[0], userPos[1], lm.position[0], lm.position[2]);
        const rel = signedAngleDiff(bear, headingDeg);
        return { lm, dist, rel };
      })
      .filter((item) => item.dist <= 180 && Math.abs(item.rel) <= 48)
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 8);
  }, [landmarks, userPos, headingDeg]);

  // Next A* route waypoint & bearing
  const routeGuidance = useMemo(() => {
    if (!activeRoute || activeRoute.points.length === 0) return null;
    // Pick the first waypoint at least 6 m ahead (or final point)
    let targetPt = activeRoute.points[activeRoute.points.length - 1];
    for (const pt of activeRoute.points) {
      if (Math.hypot(pt[0] - userPos[0], pt[1] - userPos[1]) >= 6) {
        targetPt = pt;
        break;
      }
    }
    const distToNext = Math.round(Math.hypot(targetPt[0] - userPos[0], targetPt[1] - userPos[1]));
    const bear = bearingDeg(userPos[0], userPos[1], targetPt[0], targetPt[1]);
    const rel = signedAngleDiff(bear, headingDeg);
    return {
      rel,
      distToNext,
      totalDist: activeRoute.totalDistanceMeters,
      instruction: activeRoute.steps[0]?.instruction ?? 'Follow highlighted route',
    };
  }, [activeRoute, userPos, headingDeg]);

  return (
    <div className="fixed inset-0 z-40 bg-slate-950 flex flex-col overflow-hidden" data-testid="ar-view">
      {/* Live Camera Feed (local only; never recorded or uploaded) */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className={`absolute inset-0 w-full h-full object-cover ${cameraState === 'active' ? 'opacity-100' : 'opacity-0'}`}
      />

      {/* Fallback gradient backdrop when camera is denied/unavailable */}
      {cameraState !== 'active' && (
        <div className="absolute inset-0 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900" />
      )}

      {/* Top AR Status & Exit Bar */}
      <div className="relative z-10 p-3 flex items-center justify-between gap-2 bg-gradient-to-b from-slate-950/85 to-transparent">
        <div className="flex items-center gap-2 min-w-0">
          <div className="px-2.5 py-1 rounded-full bg-violet-600/90 text-white text-[11px] font-bold flex items-center gap-1.5 shrink-0">
            <Camera className="w-3.5 h-3.5" />
            <span>AR Nav</span>
          </div>
          <span className="text-[11px] text-slate-200 truncate">
            {anchorId !== 'auto'
              ? 'Anchored'
              : gpsPos
                ? `Approx. GPS (±${gpsAccuracyM ?? '?'} m)`
                : 'Map Position'}
          </span>
        </div>

        <button
          type="button"
          onClick={onExit}
          data-testid="ar-exit-btn"
          className="px-3 py-1.5 rounded-xl bg-slate-900/90 border border-slate-700 text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-800 shrink-0"
        >
          <X className="w-3.5 h-3.5" />
          <span>Exit AR</span>
        </button>
      </div>

      {/* Accuracy / Permission Notice & Calibration */}
      <div className="relative z-10 px-3 flex flex-wrap items-center gap-2">
        <select
          value={anchorId}
          onChange={(e) => setAnchorId(e.target.value)}
          aria-label="Calibrate AR starting anchor"
          className="bg-slate-900/85 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-slate-200 max-w-[200px]"
        >
          <option value="auto">Auto (GPS / Map)</option>
          {landmarks
            .filter((l) => !l.routing || l.routing === 'routable')
            .slice(0, 30)
            .map((lm) => (
              <option key={lm.id} value={lm.id}>
                Anchor: {lm.name}
              </option>
            ))}
        </select>

        {needsIosPermission && (
          <button
            type="button"
            onClick={() => void requestIosCompass()}
            className="px-2.5 py-1 rounded-lg bg-sky-600 text-white text-[11px] font-semibold flex items-center gap-1"
          >
            <Compass className="w-3 h-3" /> Enable Compass
          </button>
        )}

        {(cameraError || gpsError) && (
          <div className="px-2.5 py-1 rounded-lg bg-amber-950/80 border border-amber-600/50 text-amber-200 text-[10px] flex items-center gap-1">
            <AlertTriangle className="w-3 h-3 shrink-0" />
            <span>{cameraError ?? gpsError}</span>
          </div>
        )}
      </div>

      {/* Floating Nearby AR Landmark Pins */}
      <div className="relative flex-1 pointer-events-none">
        {visibleLabels.map(({ lm, dist, rel }, i) => {
          const leftPct = 50 + (rel / 48) * 42;
          const topPct = 28 + (i % 3) * 12;
          return (
            <button
              key={lm.id}
              type="button"
              onClick={() => onSelectPlace(lm.id)}
              style={{ left: `${leftPct}%`, top: `${topPct}%` }}
              className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-xl bg-slate-900/85 backdrop-blur-md border border-sky-400/60 text-white shadow-xl flex items-center gap-1.5 hover:bg-sky-900/90 transition-transform active:scale-95"
            >
              <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <div className="text-left">
                <div className="text-[11px] font-bold leading-tight whitespace-nowrap max-w-[140px] truncate">
                  {lm.name}
                </div>
                <div className="text-[9px] text-sky-300">{Math.round(dist)} m</div>
              </div>
            </button>
          );
        })}

        {visibleLabels.length === 0 && (
          <div className="absolute inset-x-0 top-1/3 text-center px-6">
            <p className="inline-block px-3 py-1.5 rounded-full bg-slate-900/80 text-xs text-slate-300">
              Turn slowly to scan nearby landmarks within 180 m
            </p>
          </div>
        )}
      </div>

      {/* Bottom Directional Guidance & Compass Strip */}
      <div className="relative z-10 p-3 pb-5 bg-gradient-to-t from-slate-950/95 via-slate-950/80 to-transparent space-y-2.5">
        {routeGuidance ? (
          <div className="max-w-md mx-auto bg-slate-900/90 border border-sky-500/50 rounded-2xl p-3 flex items-center gap-3 shadow-2xl">
            <div className="w-12 h-12 rounded-xl bg-sky-600/20 border border-sky-400/50 flex items-center justify-center shrink-0">
              <ArrowUp
                className="w-7 h-7 text-sky-400 transition-transform duration-150"
                style={{ transform: `rotate(${routeGuidance.rel}deg)` }}
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-white truncate">
                {routeGuidance.instruction}
              </div>
              <div className="text-[11px] text-sky-300 mt-0.5">
                Next waypoint: {routeGuidance.distToNext} m · Total ~{routeGuidance.totalDist} m
              </div>
            </div>
          </div>
        ) : (
          <div className="max-w-md mx-auto bg-slate-900/85 border border-slate-700/70 rounded-2xl p-3 flex items-center justify-between gap-2 text-xs text-slate-300">
            <span className="flex items-center gap-1.5">
              <Navigation className="w-4 h-4 text-sky-400 shrink-0" />
              Select a destination on the map or tap a pin for turn-by-turn AR guidance.
            </span>
          </div>
        )}

        {/* Compass heading bar + desktop/fallback manual heading slider */}
        <div className="max-w-md mx-auto flex items-center gap-3 text-[11px] text-slate-300">
          <span className="font-mono font-bold text-white shrink-0">
            {Math.round(headingDeg)}°
          </span>
          {!compassAvailable && (
            <input
              type="range"
              min={0}
              max={359}
              value={Math.round(headingDeg)}
              onChange={(e) => setHeadingDeg(Number(e.target.value))}
              aria-label="Simulated compass heading"
              className="flex-1 accent-sky-500"
            />
          )}
          <span className="text-[10px] text-slate-400 ml-auto">
            Approx. GPS/compass overlay · video stays on device
          </span>
        </div>
      </div>
    </div>
  );
}
