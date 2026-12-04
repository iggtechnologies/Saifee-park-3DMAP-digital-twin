import { seededRand, type P2 } from './groundGeom';
import { inBuilding, isDrivable, onOtherRoad, sidewalkWidth, type GroundCtx } from './groundCtx';

export interface TreeInst {
  x: number;
  z: number;
  s: number; // overall scale
  rot: number;
  tone: number; // 0..1 colour variation
}

/**
 * Procedural, evidence-free vegetation scatter: trees along kerbs on larger roads and a few inside
 * compounds. Positions are plausible, NOT surveyed individual trees.
 */
export function scatterTrees(ctx: GroundCtx, max = 900): TreeInst[] {
  const rand = seededRand(20260312);
  const out: TreeInst[] = [];
  const push = (x: number, z: number, big = false) => {
    if (out.length >= max) return;
    out.push({ x, z, s: (big ? 1.15 : 0.85) + rand() * 0.55, rot: rand() * Math.PI * 2, tone: rand() });
  };

  for (const r of ctx.roads) {
    if (!isDrivable(r.highway) || r.highway === 'service') continue;
    const sw = sidewalkWidth(r.highway, r.hw);
    let acc = rand() * 10;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 1) continue;
      const ux = (bx - ax) / len, uz = (bz - az) / len;
      for (let d = acc; d < len; d += 13 + rand() * 9) {
        const side = rand() < 0.5 ? 1 : -1;
        if (rand() < 0.38) continue;
        const off = r.hw + sw + 0.9 + rand() * 0.8;
        const x = ax + ux * d + -uz * side * off;
        const z = az + uz * d + ux * side * off;
        if (inBuilding(ctx, x, z) || onOtherRoad(ctx, x, z, r.idx, 1.5)) continue;
        push(x, z, r.hw >= 4.2);
      }
      acc = 0;
    }
  }

  ctx.world.buildings.forEach((b, bi) => {
    if (b.isSaifeeMasjid || (b.maxX - b.minX) * (b.maxZ - b.minZ) < 250) return;
    for (let k = 0; k < 2; k++) {
      const x = b.minX - 2 + rand() * (b.maxX - b.minX + 4);
      const z = rand() < 0.5 ? b.minZ - 2.6 - rand() * 2 : b.maxZ + 2.6 + rand() * 2;
      if (inBuilding(ctx, x, z, -1) || onOtherRoad(ctx, x, z, -1, 2.2)) continue;
      if (rand() < 0.55) push(x, z);
    }
    void bi;
  });
  return out;
}

export type { P2 };
