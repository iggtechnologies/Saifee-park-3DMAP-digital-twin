import { seededRand } from './groundGeom';
import { inBuilding, isDrivable, onOtherRoad, sidewalkWidth, type GroundCtx } from './groundCtx';

export interface LightInst {
  x: number;
  z: number;
  /** Y rotation so the lamp arm points toward the carriageway. */
  rot: number;
}

export interface CarInst {
  x: number;
  z: number;
  rot: number;
  tone: number; // 0..1 palette index
}

/**
 * Street lights and parked cars placed along the real OSM road centrelines.
 * Positions are plausible, NOT surveyed: OSM here has no street-light or parking-bay data.
 */
export function scatterStreetProps(ctx: GroundCtx, maxLights = 320, maxCars = 260): { lights: LightInst[]; cars: CarInst[] } {
  const rand = seededRand(777001);
  const lights: LightInst[] = [];
  const cars: CarInst[] = [];

  for (const r of ctx.roads) {
    if (!isDrivable(r.highway)) continue;
    const sw = sidewalkWidth(r.highway, r.hw);
    const wide = r.hw >= 4.2;
    let sideFlip = rand() < 0.5 ? 1 : -1;
    let carry = rand() * 20;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 1) continue;
      const ux = (bx - ax) / len, uz = (bz - az) / len;
      const nx = -uz, nz = ux;

      // Street lights on larger roads, alternating sides, ~40 m spacing
      if (wide && sw > 0) {
        for (let d = carry; d < len; d += 38 + rand() * 6) {
          sideFlip = -sideFlip;
          const off = r.hw + sw * 0.55;
          const x = ax + ux * d + nx * sideFlip * off;
          const z = az + uz * d + nz * sideFlip * off;
          if (lights.length >= maxLights || inBuilding(ctx, x, z) || onOtherRoad(ctx, x, z, r.idx, 1.2)) continue;
          lights.push({ x, z, rot: Math.atan2(-nx * sideFlip, -nz * sideFlip) });
        }
      }

      // Parked cars hugging the kerb on residential / tertiary / secondary roads
      if (r.hw >= 3.0 && r.highway !== 'service') {
        for (let d = 6 + rand() * 12; d < len - 4; d += 16 + rand() * 20) {
          if (rand() < 0.55 || cars.length >= maxCars) continue;
          const side = rand() < 0.5 ? 1 : -1;
          const off = r.hw - 1.15;
          const x = ax + ux * d + nx * side * off;
          const z = az + uz * d + nz * side * off;
          if (inBuilding(ctx, x, z) || onOtherRoad(ctx, x, z, r.idx, 1.5)) continue;
          cars.push({ x, z, rot: Math.atan2(ux, uz) + (rand() < 0.5 ? 0 : Math.PI), tone: rand() });
        }
      }
      carry = Math.max(0, carry - len);
    }
  }
  return { lights, cars };
}
