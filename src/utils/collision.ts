import type { OsmBuilding } from './osmLoader';

export interface OBBCollider {
  id: string;
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  rotationY: number;
}

let activeColliders: OBBCollider[] = [
  {
    id: 'saifee-masjid',
    cx: 0,
    cz: 0,
    halfW: 17.5,
    halfD: 13.5,
    rotationY: 0.08,
  },
];

interface PolyCollider {
  id: string;
  pts: [number, number][];
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Real OSM footprints (the masjid keeps its hand-fitted OBB above). */
let polyColliders: PolyCollider[] = [];

let worldBounds = { minX: -700, maxX: 700, minZ: -700, maxZ: 700 };

export function setOsmColliders(
  buildings: OsmBuilding[],
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
): void {
  worldBounds = {
    minX: bounds.minX - 20,
    maxX: bounds.maxX + 20,
    minZ: bounds.minZ - 20,
    maxZ: bounds.maxZ + 20,
  };
  // The Masjid is intentionally traversable in the exterior scene. Its exact OSM
  // polygon controls the seamless entry transition instead.
  activeColliders = [];
  polyColliders = buildings
    .filter((b) => !b.isSaifeeMasjid && b.polygon.length >= 3)
    .map((b) => ({ id: b.id, pts: b.polygon, minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ }));
}

const PLAYER_RADIUS = 0.85;

/**
 * Resolves circle-vs-OBB collisions with smooth wall sliding.
 */
export function resolvePlayerCollision(x: number, z: number): [number, number] {
  let px = Math.max(worldBounds.minX, Math.min(worldBounds.maxX, x));
  let pz = Math.max(worldBounds.minZ, Math.min(worldBounds.maxZ, z));

  for (let pass = 0; pass < 2; pass++) {
    for (const box of activeColliders) {
      const dx = px - box.cx;
      const dz = pz - box.cz;
      const maxR = Math.hypot(box.halfW, box.halfD) + PLAYER_RADIUS;
      if (dx * dx + dz * dz > maxR * maxR) continue;

      const cos = Math.cos(box.rotationY);
      const sin = Math.sin(box.rotationY);

      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;

      const closestX = Math.max(-box.halfW, Math.min(box.halfW, lx));
      const closestZ = Math.max(-box.halfD, Math.min(box.halfD, lz));

      const distX = lx - closestX;
      const distZ = lz - closestZ;
      const distSq = distX * distX + distZ * distZ;

      if (distSq < PLAYER_RADIUS * PLAYER_RADIUS) {
        let pushLX = 0;
        let pushLZ = 0;

        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const overlap = PLAYER_RADIUS - dist;
          pushLX = (distX / dist) * overlap;
          pushLZ = (distZ / dist) * overlap;
        } else {
          const penX = box.halfW - Math.abs(lx);
          const penZ = box.halfD - Math.abs(lz);
          if (penX < penZ) {
            pushLX = (lx >= 0 ? 1 : -1) * (penX + PLAYER_RADIUS);
          } else {
            pushLZ = (lz >= 0 ? 1 : -1) * (penZ + PLAYER_RADIUS);
          }
        }

        px += pushLX * cos + pushLZ * sin;
        pz += -pushLX * sin + pushLZ * cos;
      }
    }
  }

  for (let pass = 0; pass < 3; pass++) {
    for (const c of polyColliders) {
      if (px < c.minX - PLAYER_RADIUS || px > c.maxX + PLAYER_RADIUS || pz < c.minZ - PLAYER_RADIUS || pz > c.maxZ + PLAYER_RADIUS) continue;
      const r = pushOutOfPolygon(px, pz, c.pts);
      if (r) {
        px = r[0];
        pz = r[1];
      }
    }
  }

  return [px, pz];
}

/** Push a circle (PLAYER_RADIUS) out of a polygon footprint along the nearest edge; null when clear. */
function pushOutOfPolygon(x: number, z: number, pts: [number, number][]): [number, number] | null {
  let inside = false;
  let bestD2 = Infinity;
  let bx = 0;
  let bz = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i];
    const [xj, zj] = pts[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    const ex = xi - xj;
    const ez = zi - zj;
    const l2 = ex * ex + ez * ez;
    const tt = l2 > 0 ? Math.max(0, Math.min(1, ((x - xj) * ex + (z - zj) * ez) / l2)) : 0;
    const cx = xj + ex * tt;
    const cz = zj + ez * tt;
    const d2 = (x - cx) * (x - cx) + (z - cz) * (z - cz);
    if (d2 < bestD2) {
      bestD2 = d2;
      bx = cx;
      bz = cz;
    }
  }
  const d = Math.sqrt(bestD2);
  if (!inside && d >= PLAYER_RADIUS) return null;
  if (d < 1e-6) return [x + PLAYER_RADIUS, z];
  // outside: move away from the closest edge point; inside: move toward it and beyond
  const dirX = inside ? (bx - x) / d : (x - bx) / d;
  const dirZ = inside ? (bz - z) / d : (z - bz) / d;
  const travel = inside ? d + PLAYER_RADIUS : PLAYER_RADIUS - d;
  return [x + dirX * travel, z + dirZ * travel];
}
