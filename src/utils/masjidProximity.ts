import type { OsmBuilding } from './osmLoader';
import { pointInPoly } from './groundGeom';

/**
 * Default proximity radius (metres) around the Saifee Masjid footprint/location
 * at which the "Your Journey, Step by Step" experience automatically appears.
 */
export const DEFAULT_MASJID_PROXIMITY_RADIUS_M = 15;

/**
 * Extra hysteresis buffer (metres) beyond the trigger radius before resetting
 * the proximity trigger so jitter near the boundary does not re-trigger rapidly.
 */
export const MASJID_PROXIMITY_EXIT_BUFFER_M = 4;

/**
 * Fallback centre for Saifee Masjid in local scene metres when OSM buildings
 * have not loaded yet (Saifee Masjid origin in `src/data/landmarks.ts`).
 */
export const SAIFEE_MASJID_FALLBACK_CENTER: readonly [number, number] = [0, 0];

/** Minimum squared-distance from point (px, pz) to segment (ax, az)-(bx, bz). */
function distanceToSegmentSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq === 0) return (px - ax) * (px - ax) + (pz - az) * (pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  const cx = ax + t * dx;
  const cz = az + t * dz;
  return (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
}

/**
 * Computes the shortest horizontal distance in metres from `(x, z)` to the
 * Saifee Masjid building footprint polygon (0 when inside the polygon).
 * Falls back to distance from `fallbackCenter` if OSM building geometry is unavailable.
 */
export function distanceToMasjidMeters(
  x: number,
  z: number,
  building: OsmBuilding | undefined,
  fallbackCenter: readonly [number, number] = SAIFEE_MASJID_FALLBACK_CENTER,
): number {
  if (!building || building.polygon.length < 3) {
    return Math.hypot(x - fallbackCenter[0], z - fallbackCenter[1]);
  }
  const poly = building.polygon;
  if (pointInPoly(x, z, poly)) return 0;

  let minSq = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[j];
    const [bx, bz] = poly[i];
    const dSq = distanceToSegmentSq(x, z, ax, az, bx, bz);
    if (dSq < minSq) minSq = dSq;
  }
  return Math.sqrt(minSq);
}

export interface ProximityTrackerState {
  isNearby: boolean;
  hasTriggeredForVisit: boolean;
  dismissedForVisit: boolean;
}

export const INITIAL_PROXIMITY_STATE: ProximityTrackerState = {
  isNearby: false,
  hasTriggeredForVisit: false,
  dismissedForVisit: false,
};

export interface ProximityEvaluation {
  state: ProximityTrackerState;
  shouldAutoOpen: boolean;
  distanceMeters: number;
}

/**
 * Pure state-transition helper for Masjid proximity detection.
 * - Triggers once when entering `radiusMeters`.
 * - Does not re-trigger after dismissal while remaining nearby.
 * - Resets only after leaving `radiusMeters + exitBufferMeters`.
 */
export function evaluateMasjidProximity(
  prev: ProximityTrackerState,
  x: number,
  z: number,
  building: OsmBuilding | undefined,
  radiusMeters = DEFAULT_MASJID_PROXIMITY_RADIUS_M,
  exitBufferMeters = MASJID_PROXIMITY_EXIT_BUFFER_M,
  fallbackCenter: readonly [number, number] = SAIFEE_MASJID_FALLBACK_CENTER,
): ProximityEvaluation {
  const distanceMeters = distanceToMasjidMeters(x, z, building, fallbackCenter);
  const insideTrigger = distanceMeters <= radiusMeters;
  const outsideReset = distanceMeters > radiusMeters + exitBufferMeters;

  if (outsideReset) {
    return {
      state: {
        isNearby: false,
        hasTriggeredForVisit: false,
        dismissedForVisit: false,
      },
      shouldAutoOpen: false,
      distanceMeters,
    };
  }

  if (insideTrigger) {
    const shouldAutoOpen = !prev.hasTriggeredForVisit && !prev.dismissedForVisit;
    return {
      state: {
        isNearby: true,
        hasTriggeredForVisit: true,
        dismissedForVisit: prev.dismissedForVisit,
      },
      shouldAutoOpen,
      distanceMeters,
    };
  }

  // Inside hysteresis band (radius < d <= radius + buffer): keep current state unchanged
  return {
    state: prev,
    shouldAutoOpen: false,
    distanceMeters,
  };
}
