import {
  MADRESA_BOUNDS,
  MADRESA_RAISED,
  MADRESA_SOLID,
  MADRESA_SPOTS,
} from './madresaWalkData';

/** Human eye height in the scan's coordinate unit (feet): 5.45 ft ≈ 1.66 m. */
export const INTERIOR_EYE_HEIGHT_FT = 5.45;
/** Indoor walking speed in feet/sec: 5.2 ft/s ≈ 1.58 m/s. */
export const INTERIOR_WALK_SPEED_FT = 5.2;
/** Collision body radius in feet: 0.95 ft ≈ 0.29 m. */
const PLAYER_RADIUS_FT = 0.95;

/**
 * Returns the floor elevation (in feet) at (x, z), accounting for the slightly
 * raised Reception slab.
 */
export function getMadresaFloorY(x: number, z: number): number {
  if (
    MADRESA_RAISED &&
    x >= MADRESA_RAISED.x0 &&
    x <= MADRESA_RAISED.x1 &&
    z >= MADRESA_RAISED.z0 &&
    z <= MADRESA_RAISED.z1
  ) {
    return MADRESA_RAISED.y;
  }
  return 0;
}

/**
 * Resolves 2D circle-vs-segment collisions against all 237 verified wall segments
 * in MADRESA_SOLID and clamps to MADRESA_BOUNDS. Runs 2 passes for smooth corner sliding.
 */
export function resolveMadresaCollision(x: number, z: number): [number, number] {
  let px = Math.max(MADRESA_BOUNDS.minX + 1.5, Math.min(MADRESA_BOUNDS.maxX - 1.5, x));
  let pz = Math.max(MADRESA_BOUNDS.minZ + 1.5, Math.min(MADRESA_BOUNDS.maxZ - 1.5, z));

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < MADRESA_SOLID.length; i++) {
      const [x1, z1, x2, z2] = MADRESA_SOLID[i];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const lenSq = dx * dx + dz * dz;
      const t = lenSq > 0 ? Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / lenSq)) : 0;
      const cx = x1 + t * dx;
      const cz = z1 + t * dz;
      const ox = px - cx;
      const oz = pz - cz;
      const distSq = ox * ox + oz * oz;
      if (distSq < PLAYER_RADIUS_FT * PLAYER_RADIUS_FT) {
        const dist = Math.sqrt(distSq);
        if (dist > 1e-5) {
          const push = PLAYER_RADIUS_FT - dist;
          px += (ox / dist) * push;
          pz += (oz / dist) * push;
        } else {
          px += PLAYER_RADIUS_FT;
        }
      }
    }
  }

  return [px, pz];
}

/** Finds the nearest named spot in the Madresa scan for subtle orientation feedback. */
export function findNearestMadresaSpot(x: number, z: number): string {
  let best = MADRESA_SPOTS[1]?.name ?? 'Reception';
  let bestDistSq = Infinity;
  for (const spot of MADRESA_SPOTS) {
    const dSq = (spot.x - x) * (spot.x - x) + (spot.z - z) * (spot.z - z);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      best = spot.name;
    }
  }
  return best;
}
