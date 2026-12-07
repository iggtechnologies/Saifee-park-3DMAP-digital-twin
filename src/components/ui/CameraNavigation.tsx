import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUp, LocateFixed, X } from 'lucide-react';
import type { Landmark, RouteResult } from '../../types/map';
import { findNearestNodeId, findShortestRoute, getNodeById } from '../../utils/routing';
import { lonLatToXZ } from '../../utils/osmLoader';
import type { PhoneStartPosition } from './CameraNavigationSetup';

interface CameraNavigationProps {
  destination: Landmark;
  startPosition: PhoneStartPosition;
  initialStream: MediaStream;
  onClose: () => void;
}

interface Fix { x: number; z: number; accuracy: number; }

const distance = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function distanceToRoute(point: [number, number], route: [number, number][]): number {
  if (route.length === 1) return distance(point, route[0]);
  let nearest = Infinity;
  for (let i = 1; i < route.length; i++) {
    const start = route[i - 1]; const end = route[i];
    const dx = end[0] - start[0]; const dz = end[1] - start[1];
    const lengthSq = dx * dx + dz * dz;
    const t = lengthSq ? Math.max(0, Math.min(1, ((point[0] - start[0]) * dx + (point[1] - start[1]) * dz) / lengthSq)) : 0;
    nearest = Math.min(nearest, distance(point, [start[0] + t * dx, start[1] + t * dz]));
  }
  return nearest;
}

export function CameraNavigation({ destination, startPosition, initialStream, onClose }: CameraNavigationProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const watchRef = useRef<number | null>(null);
  const lastFixRef = useRef<{ fix: Fix; time: number } | null>(null);
  const deviationRef = useRef(0);
  const startingRef = useRef(false);
  const autoStartedRef = useRef(false);
  const mountedRef = useRef(true);
  const routeRef = useRef<RouteResult | null>(null);
  const initialDistanceRef = useRef<number | null>(null);
  const progressRef = useRef(0);
  const [fix, setFix] = useState<Fix | null>(null);
  const [route, setRoute] = useState<RouteResult | null>(null);
  const [heading, setHeading] = useState<number | null>(null);
  const [status, setStatus] = useState('Allow location and camera access to begin.');
  const [error, setError] = useState('');

  useEffect(() => {
    mountedRef.current = true;
    const stop = () => {
      if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
    const onOrientation = (event: DeviceOrientationEvent) => {
      const compass = (event as DeviceOrientationEvent & { webkitCompassHeading?: number }).webkitCompassHeading;
      if (typeof compass === 'number' && Number.isFinite(compass)) setHeading(compass);
      else if (event.absolute && event.alpha !== null) setHeading((360 - event.alpha + 360) % 360);
    };
    window.addEventListener('deviceorientation', onOrientation);
    return () => { mountedRef.current = false; stop(); window.removeEventListener('deviceorientation', onOrientation); };
  }, []);

  const start = async (providedStream: MediaStream) => {
    if (startingRef.current) return;
    startingRef.current = true;
    setError('');
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || !navigator.geolocation) {
      setError('Camera navigation needs HTTPS and a browser with camera and location support. Use normal directions instead.');
      startingRef.current = false;
      return;
    }
    try {
      setStatus('Waiting for a location fix…');
      streamRef.current = providedStream;
      const [startX, startZ] = lonLatToXZ(startPosition.longitude, startPosition.latitude);
      const firstFix = { x: startX, z: startZ, accuracy: startPosition.accuracy };
      const startNode = findNearestNodeId(firstFix.x, firstFix.z);
      const firstRoute = findShortestRoute(startNode, destination.nearestNodeId);
      if (!firstRoute) {
        providedStream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        startingRef.current = false;
        setError('No mapped walking route connects this phone location to that destination. Choose another destination or use the 3D map route planner.');
        return;
      }
      const stream = providedStream;
      if (!mountedRef.current) { stream.getTracks().forEach((track) => track.stop()); return; }
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play(); }
      lastFixRef.current = { fix: firstFix, time: Date.now() };
      routeRef.current = firstRoute;
      initialDistanceRef.current = firstRoute.totalDistanceMeters + (destination.roadDistance ?? 0);
      setRoute(firstRoute);
      setFix(firstFix);
      watchRef.current = navigator.geolocation.watchPosition((position) => {
        if (!mountedRef.current) return;
        const accuracy = position.coords.accuracy;
        if (!Number.isFinite(accuracy) || accuracy > 45) { setStatus(`GPS accuracy is ${Math.round(accuracy)} m. Waiting for a steadier fix…`); return; }
        const [x, z] = lonLatToXZ(position.coords.longitude, position.coords.latitude);
        const now = position.timestamp || Date.now();
        const previous = lastFixRef.current;
        const elapsed = previous ? Math.max(1, (now - previous.time) / 1000) : 0;
        const jump = previous ? distance([x, z], [previous.fix.x, previous.fix.z]) : 0;
        const plausible = previous && jump > Math.max(28, (position.coords.speed || 1.5) * elapsed * 3 + accuracy);
        if (plausible) { setStatus('Filtering an unstable GPS update…'); return; }
        const filtered = previous
          ? { x: previous.fix.x + (x - previous.fix.x) * 0.35, z: previous.fix.z + (z - previous.fix.z) * 0.35, accuracy }
          : { x, z, accuracy };
        lastFixRef.current = { fix: filtered, time: now };
        startingRef.current = false;
        setFix(filtered);
        const nearestId = findNearestNodeId(filtered.x, filtered.z);
        const nearest = getNodeById(nearestId);
        if (nearest) {
          const activeRoute = routeRef.current;
          const routeDistance = activeRoute?.points.length ? distanceToRoute([filtered.x, filtered.z], activeRoute.points) : Infinity;
          deviationRef.current = routeDistance > 30 ? deviationRef.current + 1 : 0;
          if (!activeRoute || deviationRef.current >= 2) {
            const nextRoute = findShortestRoute(nearestId, destination.nearestNodeId);
            if (nextRoute) {
              routeRef.current = nextRoute;
              if (initialDistanceRef.current === null) initialDistanceRef.current = nextRoute.totalDistanceMeters + (destination.roadDistance ?? 0);
              setRoute(nextRoute);
              deviationRef.current = 0;
            }
          }
        }
        setStatus('GPS navigation active');
        if (position.coords.heading !== null && position.coords.speed !== null && position.coords.speed > 1.2) setHeading(position.coords.heading);
      }, (geoError) => {
        startingRef.current = false;
        if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current);
        watchRef.current = null;
        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        if (mountedRef.current) setError(geoError.code === geoError.PERMISSION_DENIED ? 'Location access was denied. Allow location in browser settings, or use normal directions.' : 'Could not get a reliable location. Move outdoors and try again, or use normal directions.');
      }, { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
    } catch (cameraError) {
      startingRef.current = false;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setError(cameraError instanceof Error && cameraError.name === 'NotAllowedError' ? 'Camera access was denied. Allow camera access in browser settings, or use normal directions.' : 'Could not start camera navigation. Exit to the route planner and retry.');
    }
  };

  useEffect(() => {
    if (autoStartedRef.current) return;
    autoStartedRef.current = true;
    void start(initialStream);
  }, [initialStream]);

  const nearestIndex = fix && route?.points.length ? route.points.reduce((best, point, index) => distance(point, [fix.x, fix.z]) < distance(route.points[best], [fix.x, fix.z]) ? index : best, 0) : 0;
  const nextPoint = route?.points[Math.min(nearestIndex + 1, (route?.points.length ?? 1) - 1)];
  let turnIndex = route?.points.length ? route.points.length - 1 : 0;
  let turnInstruction = 'Continue straight';
  if (route) {
    for (let i = Math.max(1, nearestIndex + 1); i < route.points.length - 1; i++) {
      const before = route.points[i - 1];
      const at = route.points[i];
      const after = route.points[i + 1];
      const ax = at[0] - before[0]; const az = at[1] - before[1];
      const bx = after[0] - at[0]; const bz = after[1] - at[1];
      const denominator = Math.hypot(ax, az) * Math.hypot(bx, bz);
      if (!denominator) continue;
      const cross = (ax * bz - az * bx) / denominator;
      const dot = (ax * bx + az * bz) / denominator;
      if (dot < 0.82) {
        turnIndex = i;
        turnInstruction = cross > 0.25 ? 'Turn right' : cross < -0.25 ? 'Turn left' : 'Continue straight';
        break;
      }
    }
  }
  const nextDistance = fix && route ? route.points.slice(nearestIndex, turnIndex + 1).reduce((sum, point, i, points) => i ? sum + distance(points[i - 1], point) : sum, distance([fix.x, fix.z], route.points[nearestIndex])) + (turnIndex === route.points.length - 1 ? (destination.roadDistance ?? 0) : 0) : null;
  let arrowAngle = 0;
  if (fix && nextPoint && heading !== null) {
    const bearing = (Math.atan2(nextPoint[0] - fix.x, -(nextPoint[1] - fix.z)) * 180 / Math.PI + 360) % 360;
    arrowAngle = ((bearing - heading + 540) % 360) - 180;
  }
  const routeRemaining = fix && route ? Math.max(0, route.points.slice(nearestIndex).reduce((sum, point, i, points) => i ? sum + distance(points[i - 1], point) : distance([fix.x, fix.z], point), 0)) : route?.totalDistanceMeters;
  const remaining = routeRemaining === undefined ? undefined : routeRemaining + (destination.roadDistance ?? 0);
  const progress = initialDistanceRef.current && remaining !== undefined
    ? (progressRef.current = Math.max(progressRef.current, Math.min(100, Math.max(0, (1 - remaining / initialDistanceRef.current) * 100))))
    : 0;
  const Arrow = Math.abs(arrowAngle) < 28 ? ArrowUp : arrowAngle < 0 ? ArrowLeft : ArrowRight;

  return <div className="fixed inset-0 z-[100] bg-slate-950 text-white" role="dialog" aria-label="Camera navigation">
    <video ref={videoRef} className="absolute inset-0 h-full w-full object-cover" autoPlay muted playsInline />
    <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-transparent to-black/75" />
    <div className="relative flex h-full flex-col justify-between p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
      <header className="flex items-start justify-between gap-3"><div><p className="text-xs text-slate-300">CAMERA GUIDANCE · GPS</p><h1 className="text-lg font-bold">{destination.name}</h1></div><button onClick={onClose} className="rounded-full bg-black/60 p-3" aria-label="Exit camera navigation"><X /></button></header>
      <section className="mx-auto w-full max-w-sm text-center">
        {fix ? <><div className="mx-auto mb-4 grid h-32 w-32 place-items-center rounded-full border border-white/30 bg-slate-950/55 shadow-xl"><Arrow className="h-20 w-20 text-sky-300 drop-shadow-lg" style={{ transform: `rotate(${arrowAngle}deg)` }} /></div>
          <div className="rounded-2xl border border-white/15 bg-slate-950/75 p-4 backdrop-blur"><p className="text-2xl font-bold">{turnInstruction}</p><p className="mt-1 text-sm text-slate-200">{nextDistance === null ? 'Finding route…' : `${Math.round(nextDistance)} m to next turn`}</p></div></> : <div className="rounded-2xl bg-slate-950/80 p-5"><LocateFixed className="mx-auto mb-2 h-8 w-8 text-sky-300" /><p>{status}</p></div>}
      </section>
      <footer className="space-y-3"><div className="rounded-2xl bg-slate-950/80 p-4 backdrop-blur"><div className="flex justify-between gap-3 text-sm"><span>To {destination.name}</span><span>{remaining === undefined ? '—' : `${Math.round(remaining)} m left`}</span></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-sky-400 transition-all" style={{ width: `${progress}%` }} /></div><p className="mt-2 text-xs text-slate-300">{status}{fix ? ` · GPS ±${Math.round(fix.accuracy)} m` : ''}</p></div>
        {error && <div className="rounded-xl border border-amber-300/40 bg-slate-950/90 p-3 text-sm text-amber-100">{error}</div>}
        {!fix && !error && <div className="rounded-xl bg-sky-950/80 px-4 py-3 text-center text-sm text-sky-100">Starting camera and GPS navigation…</div>}
        <button onClick={onClose} className="w-full rounded-xl bg-slate-800/90 px-4 py-3 text-sm">Exit to normal navigation</button>
      </footer>
    </div>
  </div>;
}
