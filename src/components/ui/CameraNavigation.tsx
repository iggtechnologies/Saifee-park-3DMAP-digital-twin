import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUp, LocateFixed, X } from 'lucide-react';
import type { Landmark, RouteResult } from '../../types/map';
import { lonLatToXZ, xzToLonLat } from '../../utils/osmLoader';
import { hasArrived, matchRouteProgress, getNextRouteTurn, type RouteMatch } from '../../utils/navigation';
import { requestWalkingRoute } from '../../utils/routeProvider';
import type { PhoneStartPosition } from './CameraNavigationSetup';

interface CameraNavigationProps {
  destination: Landmark;
  startPosition: PhoneStartPosition;
  initialStream: MediaStream;
  initialRoute?: RouteResult | null;
  onPositionChange?: (x: number, z: number) => void;
  onClose: () => void;
}

interface Fix { x: number; z: number; accuracy: number; }

const distance = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function CameraNavigation({ destination, startPosition, initialStream, initialRoute, onPositionChange, onClose }: CameraNavigationProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const watchRef = useRef<number | null>(null);
  const lastFixRef = useRef<{ fix: Fix; time: number } | null>(null);
  const deviationRef = useRef(0);
  const reroutingRef = useRef(false);
  const matchRef = useRef<RouteMatch | null>(null);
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
      const [destinationLongitude, destinationLatitude] = xzToLonLat(destination.position[0], destination.position[2]);
      let firstRoute: RouteResult;
      try {
        firstRoute = initialRoute ?? await requestWalkingRoute({ latitude: startPosition.latitude, longitude: startPosition.longitude }, { latitude: destinationLatitude, longitude: destinationLongitude });
      } catch (routeError) {
        providedStream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        startingRef.current = false;
        setError(routeError instanceof Error ? routeError.message : 'Walking route is unavailable.');
        return;
      }
      const stream = providedStream;
      if (!mountedRef.current) { stream.getTracks().forEach((track) => track.stop()); return; }
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play(); }
      lastFixRef.current = { fix: firstFix, time: Date.now() };
      routeRef.current = firstRoute;
      initialDistanceRef.current = firstRoute.totalDistanceMeters;
      matchRef.current = null;
      setRoute(firstRoute);
      setFix(firstFix);
      onPositionChange?.(firstFix.x, firstFix.z);
      watchRef.current = navigator.geolocation.watchPosition((position) => {
        if (!mountedRef.current) return;
        const accuracy = position.coords.accuracy;
        if (!Number.isFinite(accuracy) || accuracy < 0) { setStatus('GPS accuracy is unavailable. Waiting for a valid location fix…'); return; }
        if (accuracy > 45) { setStatus(`GPS accuracy is ±${Math.round(accuracy)} m. Waiting for a steadier fix…`); return; }
        if (!Number.isFinite(position.coords.latitude) || !Number.isFinite(position.coords.longitude)) { setStatus('GPS coordinates are unavailable. Waiting for a valid location fix…'); return; }
        const [x, z] = lonLatToXZ(position.coords.longitude, position.coords.latitude);
        onPositionChange?.(x, z);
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
        const activeRoute = routeRef.current;
        const match = activeRoute ? matchRouteProgress([filtered.x, filtered.z], activeRoute, matchRef.current ?? undefined) : null;
        if (match) matchRef.current = match;
        deviationRef.current = match && match.distanceFromRoute > Math.max(25, accuracy * 1.5) ? deviationRef.current + 1 : 0;
        if (!activeRoute || (deviationRef.current >= 3 && !reroutingRef.current)) {
          reroutingRef.current = true;
          setStatus('Rerouting…');
          const [longitude, latitude] = xzToLonLat(filtered.x, filtered.z);
          void requestWalkingRoute({ latitude, longitude }, { latitude: destinationLatitude, longitude: destinationLongitude }).then((nextRoute) => {
            if (!mountedRef.current) return;
            routeRef.current = nextRoute;
            matchRef.current = null;
            setRoute(nextRoute);
            deviationRef.current = 0;
            setStatus('GPS navigation active');
          }).catch(() => {
            if (mountedRef.current) setStatus('Off route. Rerouting is unavailable right now.');
          }).finally(() => { reroutingRef.current = false; });
        }
        setStatus('GPS navigation active');
        if (position.coords.heading !== null && position.coords.speed !== null && position.coords.speed > 1.2) setHeading(position.coords.heading);
      }, (geoError) => {
        startingRef.current = false;
        if (geoError.code === geoError.PERMISSION_DENIED) {
          if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current);
          watchRef.current = null;
          streamRef.current?.getTracks().forEach((track) => track.stop());
          streamRef.current = null;
          if (mountedRef.current) setError('Location access was denied. Allow location in browser settings, or use normal directions.');
        } else if (mountedRef.current) {
          setFix(null);
          setStatus('GPS signal temporarily unavailable. Waiting for another location update…');
        }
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

  const match = fix && route ? matchRouteProgress([fix.x, fix.z], route, matchRef.current ?? undefined) : null;
  if (match) matchRef.current = match;
  const nextTurn = route && match ? getNextRouteTurn(route, match) : null;
  const turnInstruction = nextTurn?.instruction ?? 'Finding route…';
  const nextDistance = nextTurn?.distanceMeters ?? null;
  const nextPoint = route && match ? route.points[Math.min(match.segmentIndex + 1, route.points.length - 1)] : undefined;
  let arrowAngle = 0;
  if (fix && nextPoint && heading !== null) {
    const bearing = (Math.atan2(nextPoint[0] - fix.x, -(nextPoint[1] - fix.z)) * 180 / Math.PI + 360) % 360;
    arrowAngle = ((bearing - heading + 540) % 360) - 180;
  }
  const arrived = Boolean(match && fix && hasArrived(match, fix.accuracy));
  const remaining = arrived ? 0 : match?.remainingMeters;
  const progress = initialDistanceRef.current && match && match.totalMeters > 0
    ? (progressRef.current = Math.max(progressRef.current, Math.min(100, Math.max(0, match.completedMeters / match.totalMeters * 100))))
    : progressRef.current;
  const Arrow = Math.abs(arrowAngle) < 28 ? ArrowUp : arrowAngle < 0 ? ArrowLeft : ArrowRight;

  return <div className="fixed inset-0 z-[100] bg-slate-950 text-white" role="dialog" aria-label="Camera navigation">
    <video ref={videoRef} className="absolute inset-0 h-full w-full object-cover" autoPlay muted playsInline />
    <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-transparent to-black/75" />
    <div className="relative flex h-full flex-col justify-between p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
      <header className="flex items-start justify-between gap-3"><div><p className="text-xs text-slate-300">CAMERA GUIDANCE · GPS</p><h1 className="text-lg font-bold">{destination.name}</h1></div><button onClick={onClose} className="rounded-full bg-black/60 p-3" aria-label="Exit camera navigation"><X /></button></header>
      <section className="mx-auto w-full max-w-sm text-center">
        {fix ? <><div className="mx-auto mb-4 grid h-32 w-32 place-items-center rounded-full border border-white/30 bg-slate-950/55 shadow-xl"><Arrow className="h-20 w-20 text-sky-300 drop-shadow-lg" style={{ transform: `rotate(${arrowAngle}deg)` }} /></div>
          <div className="rounded-2xl border border-white/15 bg-slate-950/75 p-4 backdrop-blur"><p className="text-2xl font-bold">{arrived ? 'You have arrived' : turnInstruction}</p><p className="mt-1 text-sm text-slate-200">{arrived ? destination.name : nextDistance === null ? 'Finding route…' : `${Math.round(nextDistance)} m to next turn`}</p></div></> : <div className="rounded-2xl bg-slate-950/80 p-5"><LocateFixed className="mx-auto mb-2 h-8 w-8 text-sky-300" /><p>{status}</p></div>}
      </section>
      <footer className="space-y-3"><div className="rounded-2xl bg-slate-950/80 p-4 backdrop-blur"><div className="flex justify-between gap-3 text-sm"><span>To {destination.name}</span><span>{remaining === undefined ? '—' : arrived ? 'Arrived' : `${Math.round(remaining)} m left`}</span></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-sky-400 transition-all" style={{ width: `${arrived ? 100 : progress}%` }} /></div><p className="mt-2 text-xs text-slate-300">{match ? `${Math.round(match.completedMeters)} m covered · ` : ''}{status}{fix ? ` · GPS ±${Math.round(fix.accuracy)} m` : ''}</p></div>
        {error && <div className="rounded-xl border border-amber-300/40 bg-slate-950/90 p-3 text-sm text-amber-100">{error}</div>}
        {!fix && !error && <div className="rounded-xl bg-sky-950/80 px-4 py-3 text-center text-sm text-sky-100">Starting camera and GPS navigation…</div>}
        <button onClick={onClose} className="w-full rounded-xl bg-slate-800/90 px-4 py-3 text-sm">Exit to normal navigation</button>
      </footer>
    </div>
  </div>;
}
