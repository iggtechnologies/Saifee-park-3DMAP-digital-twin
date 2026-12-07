import { useEffect, useRef, useState } from 'react';
import { lonLatToXZ } from './osmLoader';

export type GpsWalkStatus =
  | 'off'
  | 'searching'
  | 'tracking'
  | 'outside'
  | 'denied'
  | 'unavailable';

export interface GpsWalkState {
  status: GpsWalkStatus;
  accuracyM: number | null;
  targetPosRef: React.MutableRefObject<[number, number] | null>;
  compassHeadingRef: React.MutableRefObject<number | null>;
  needsIosCompassPermission: boolean;
  requestIosCompass: () => Promise<void>;
}

const MAX_AREA_RADIUS_M = 1500;
const JITTER_DEADZONE_M = 2.0;

function normalizeDeg(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/**
 * Tracks real-world GPS (navigator.geolocation.watchPosition) and device compass
 * (DeviceOrientationEvent), converting coordinates to Saifee Park local XZ metres.
 * Updates refs directly so FirstPersonController animates smoothly without React re-renders.
 */
export function useGpsWalk(enabled: boolean): GpsWalkState {
  const [status, setStatus] = useState<GpsWalkStatus>(() => (enabled ? 'searching' : 'off'));
  const [accuracyM, setAccuracyM] = useState<number | null>(null);
  const [needsIosCompassPermission, setNeedsIosCompassPermission] = useState<boolean>(() => {
    const dev =
      typeof DeviceOrientationEvent !== 'undefined'
        ? (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> })
        : null;
    return Boolean(dev && typeof dev.requestPermission === 'function');
  });

  const targetPosRef = useRef<[number, number] | null>(null);
  const compassHeadingRef = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) {
      targetPosRef.current = null;
      compassHeadingRef.current = null;
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const [x, z] = lonLatToXZ(pos.coords.longitude, pos.coords.latitude);
        const acc = Math.round(pos.coords.accuracy);
        setAccuracyM(acc);

        if (Math.hypot(x, z) > MAX_AREA_RADIUS_M) {
          targetPosRef.current = null;
          setStatus('outside');
          return;
        }

        // Ignore high-jitter fixes (> 35m) once we already have a lock
        if (acc > 35 && targetPosRef.current) return;

        const prev = targetPosRef.current;
        if (!prev || Math.hypot(x - prev[0], z - prev[1]) >= JITTER_DEADZONE_M) {
          targetPosRef.current = [x, z];
        }
        setStatus('tracking');
      },
      (err) => {
        targetPosRef.current = null;
        setStatus(err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable');
      },
      { enableHighAccuracy: true, maximumAge: 1500, timeout: 10000 },
    );

    const onOrient = (e: DeviceOrientationEvent) => {
      const ev = e as DeviceOrientationEvent & { webkitCompassHeading?: number };
      if (typeof ev.webkitCompassHeading === 'number' && Number.isFinite(ev.webkitCompassHeading)) {
        compassHeadingRef.current = normalizeDeg(ev.webkitCompassHeading);
      } else if (typeof e.alpha === 'number' && Number.isFinite(e.alpha)) {
        compassHeadingRef.current = normalizeDeg(360 - e.alpha);
      }
    };

    window.addEventListener('deviceorientationabsolute', onOrient as EventListener, true);
    window.addEventListener('deviceorientation', onOrient, true);

    return () => {
      navigator.geolocation.clearWatch(watchId);
      window.removeEventListener('deviceorientationabsolute', onOrient as EventListener, true);
      window.removeEventListener('deviceorientation', onOrient, true);
      targetPosRef.current = null;
      compassHeadingRef.current = null;
    };
  }, [enabled]);

  const requestIosCompass = async () => {
    const dev = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
    if (typeof dev?.requestPermission === 'function') {
      try {
        const res = await dev.requestPermission();
        if (res === 'granted') setNeedsIosCompassPermission(false);
      } catch {
        setNeedsIosCompassPermission(false);
      }
    }
  };

  const resolvedStatus: GpsWalkStatus = !enabled
    ? 'off'
    : typeof navigator === 'undefined' || !navigator.geolocation
      ? 'unavailable'
      : status === 'off'
        ? 'searching'
        : status;

  return {
    status: resolvedStatus,
    accuracyM: enabled ? accuracyM : null,
    targetPosRef,
    compassHeadingRef,
    needsIosCompassPermission,
    requestIosCompass,
  };
}
