import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Clock, Loader2, LocateFixed, MapPin, Navigation, Phone, Route as RouteIcon } from 'lucide-react';
import type { Landmark, RouteResult } from '../../types/map';
import {
  facilityToLandmark,
  fetchNearbyMedicalFacilities,
  findNearestReachableFacility,
  type MedicalCategory,
  type ReachableFacilityResult,
} from '../../utils/medicalFacilities';

export const NEARBY_HOSPITAL_OPTION = '__nearby_hospital__';
export const NEARBY_CLINIC_OPTION = '__nearby_clinic__';

export interface PhoneStartPosition {
  latitude: number;
  longitude: number;
  accuracy: number;
}

interface CameraNavigationSetupProps {
  landmarks: Landmark[];
  initialDestinationId: string;
  onStart: (
    destination: Landmark,
    start: PhoneStartPosition,
    stream: MediaStream,
    precomputedRoute?: RouteResult,
  ) => void;
  onClose: () => void;
}

function formatDistance(meters: number): string {
  const m = Math.round(meters);
  return m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${m} m`;
}

export function CameraNavigationSetup({
  landmarks,
  initialDestinationId,
  onStart,
  onClose,
}: CameraNavigationSetupProps) {
  const routable = landmarks.filter((landmark) => !landmark.routing || landmark.routing === 'routable');
  const [destinationId, setDestinationId] = useState(
    initialDestinationId === NEARBY_HOSPITAL_OPTION ||
      initialDestinationId === NEARBY_CLINIC_OPTION ||
      routable.some((landmark) => landmark.id === initialDestinationId)
      ? initialDestinationId
      : '',
  );
  const [start, setStart] = useState<PhoneStartPosition | null>(null);
  const [loadingLocation, setLoadingLocation] = useState(false);
  const [startingNavigation, setStartingNavigation] = useState(false);
  const [searchingFacility, setSearchingFacility] = useState(false);
  const [facilityResult, setFacilityResult] = useState<ReachableFacilityResult | null>(null);
  const [facilityError, setFacilityError] = useState('');
  const [error, setError] = useState('');
  const mountedRef = useRef(true);

  const medicalCategory: MedicalCategory | null =
    destinationId === NEARBY_HOSPITAL_OPTION
      ? 'hospital'
      : destinationId === NEARBY_CLINIC_OPTION
        ? 'clinic'
        : null;

  const destination: Landmark | undefined = medicalCategory
    ? facilityResult
      ? facilityToLandmark(facilityResult.facility)
      : undefined
    : routable.find((landmark) => landmark.id === destinationId);

  useEffect(() => () => { mountedRef.current = false; }, []);

  useEffect(() => {
    if (!medicalCategory || !start) {
      setFacilityResult(null);
      setFacilityError('');
      setSearchingFacility(false);
      return;
    }

    const controller = new AbortController();
    setSearchingFacility(true);
    setFacilityResult(null);
    setFacilityError('');

    (async () => {
      try {
        const candidates = await fetchNearbyMedicalFacilities(
          start.latitude,
          start.longitude,
          medicalCategory,
          5000,
          controller.signal,
        );
        const nearest = await findNearestReachableFacility(
          { latitude: start.latitude, longitude: start.longitude },
          candidates,
          controller.signal,
        );
        if (!controller.signal.aborted && mountedRef.current) {
          setFacilityResult(nearest);
          setSearchingFacility(false);
        }
      } catch (err) {
        if (controller.signal.aborted || !mountedRef.current) return;
        setFacilityError(
          err instanceof Error
            ? err.message
            : `Could not find a reachable ${medicalCategory} nearby.`,
        );
        setSearchingFacility(false);
      }
    })();

    return () => controller.abort();
  }, [medicalCategory, start]);

  const locate = () => {
    setError('');
    if (!window.isSecureContext || !navigator.geolocation) {
      setError('Phone location requires HTTPS and location access. Use the normal route planner if it is unavailable.');
      return;
    }
    setLoadingLocation(true);
    navigator.geolocation.getCurrentPosition((position) => {
      if (position.coords.accuracy > 45) {
        setLoadingLocation(false);
        setError(`GPS accuracy is ±${Math.round(position.coords.accuracy)} m. Move outdoors and retry for a steadier start point.`);
        return;
      }
      setStart({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
      });
      setLoadingLocation(false);
      setError('');
    }, (geoError) => {
      setLoadingLocation(false);
      setError(geoError.code === geoError.PERMISSION_DENIED
        ? 'Location permission was denied. Allow it in your browser settings and try again.'
        : 'Could not get a location fix. Move outdoors and try again.');
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  };

  const startNavigation = async () => {
    if (!start || !destination || startingNavigation) return;
    setError('');
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError('Rear camera access requires HTTPS and a supported browser.');
      return;
    }
    setStartingNavigation(true);
    let stream: MediaStream | null = null;
    try {
      const deviceOrientation = DeviceOrientationEvent as typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> };
      const orientationPermission = deviceOrientation.requestPermission?.().catch(() => 'denied');
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      await orientationPermission;
      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      onStart(destination, start, stream, facilityResult?.route);
    } catch (cameraError) {
      stream?.getTracks().forEach((track) => track.stop());
      if (!mountedRef.current) return;
      setStartingNavigation(false);
      setError(cameraError instanceof Error && cameraError.name === 'NotAllowedError'
        ? 'Rear-camera permission was denied. Allow camera access in browser settings and try again.'
        : 'Could not start the rear camera. Check that another app is not using it, then retry.');
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/95 p-4 text-white" role="dialog" aria-modal="true" aria-label="Set up AR navigation">
      <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl border border-slate-700 bg-slate-900 p-5 shadow-2xl sm:p-7">
        <button onClick={onClose} className="mb-5 inline-flex items-center gap-2 rounded-lg px-2 py-1 text-sm text-slate-300 hover:bg-slate-800" aria-label="Back to the 3D map"><ArrowLeft className="h-4 w-4" /> Back to 3D map</button>
        <div className="mb-6 flex items-center gap-3"><div className="rounded-xl bg-indigo-500/20 p-3 text-indigo-300"><Navigation className="h-6 w-6" /></div><div><h1 className="text-xl font-bold">AR Navigation</h1><p className="text-sm text-slate-400">Choose your phone location and destination</p></div></div>

        <div className="space-y-5">
          <div className="space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400" htmlFor="ar-start">Start point</label>
            <div id="ar-start" className="flex items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-800 px-3 py-3">
              <div className="flex min-w-0 items-center gap-2"><LocateFixed className="h-4 w-4 shrink-0 text-sky-300" /><div className="min-w-0"><p className="text-sm font-medium">My current phone location</p><p className="truncate text-xs text-slate-400">{start ? `GPS ready · accuracy ±${Math.round(start.accuracy)} m` : 'Use GPS to set the start point'}</p></div></div>
              <button type="button" onClick={locate} disabled={loadingLocation} className="shrink-0 rounded-lg bg-sky-600 px-3 py-2 text-xs font-semibold disabled:opacity-60">{loadingLocation ? 'Locating…' : start ? 'Refresh' : 'Use GPS'}</button>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400" htmlFor="ar-destination">Destination / stop</label>
            <div className="relative"><MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sky-300" /><select id="ar-destination" value={destinationId} onChange={(event) => setDestinationId(event.target.value)} className="w-full appearance-none rounded-xl border border-slate-700 bg-slate-800 py-3 pl-10 pr-3 text-sm text-white focus:border-sky-500 focus:outline-none">
              <option value="">Choose a routable destination…</option>
              <optgroup label="Nearby Medical Facilities (GPS + Walking Route)">
                <option value={NEARBY_HOSPITAL_OPTION}>Nearby Hospital</option>
                <option value={NEARBY_CLINIC_OPTION}>Nearby Clinic</option>
              </optgroup>
              <optgroup label="Saifee Park &amp; Marol Landmarks">
                {routable.map((landmark) => <option key={landmark.id} value={landmark.id}>{landmark.name}</option>)}
              </optgroup>
            </select></div>
          </div>

          {medicalCategory && !start && (
            <p className="rounded-xl border border-sky-500/30 bg-sky-950/40 p-3 text-xs text-sky-100">
              Tap <strong>Use GPS</strong> above to find the nearest reachable {medicalCategory} from your current location.
            </p>
          )}

          {medicalCategory && start && searchingFacility && (
            <div className="flex items-center gap-2.5 rounded-xl border border-slate-700 bg-slate-800/80 p-3.5 text-xs text-slate-200" data-testid="facility-loading">
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-sky-400" />
              <span>Searching OpenStreetMap for nearby {medicalCategory}s and comparing walking routes…</span>
            </div>
          )}

          {medicalCategory && facilityError && (
            <p role="alert" className="rounded-xl border border-amber-400/30 bg-amber-950/40 p-3 text-xs text-amber-100" data-testid="facility-error">
              {facilityError}
            </p>
          )}

          {medicalCategory && facilityResult && (
            <div className="rounded-2xl border border-emerald-500/35 bg-slate-800/90 p-4 space-y-2.5" data-testid="facility-card">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="inline-block rounded-full bg-rose-500/20 border border-rose-500/40 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-rose-300">
                    {facilityResult.facility.category === 'hospital' ? 'Hospital' : 'Clinic'}
                  </span>
                  <h2 className="mt-1 text-base font-bold text-white leading-snug">{facilityResult.facility.name}</h2>
                  {facilityResult.facility.address && (
                    <p className="text-xs text-slate-400 mt-0.5">{facilityResult.facility.address}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs">
                <div className="flex items-center gap-2 rounded-lg bg-slate-900/80 px-2.5 py-2 text-slate-200">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                  <span className="truncate">{facilityResult.facility.contact}</span>
                </div>
                <div className="flex items-center gap-2 rounded-lg bg-slate-900/80 px-2.5 py-2 text-slate-200">
                  <RouteIcon className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span>{formatDistance(facilityResult.route.totalDistanceMeters)}</span>
                  <span className="text-slate-500">·</span>
                  <Clock className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span>~{facilityResult.estimatedMinutes} min walk</span>
                </div>
              </div>

              <p className="text-[10px] text-slate-400">
                Source: OpenStreetMap (community-maintained listing, not a verified emergency contact).
              </p>
            </div>
          )}

          {error && <p role="alert" className="rounded-xl border border-amber-400/30 bg-amber-950/40 p-3 text-sm text-amber-100">{error}</p>}
          <p className="text-xs leading-5 text-slate-400">After you start, the phone GPS tracks your position and the rear camera shows floating turn guidance. No virtual buildings are added.</p>
          <button type="button" disabled={!start || !destination || startingNavigation || searchingFacility} onClick={startNavigation} className="w-full rounded-xl bg-indigo-600 px-4 py-3 font-semibold text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50">{startingNavigation ? 'Opening camera…' : medicalCategory ? 'Start Navigation' : 'Start AR Navigation'}</button>
        </div>
      </div>
    </div>
  );
}
