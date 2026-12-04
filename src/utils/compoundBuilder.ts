import { MeshAcc, offsetRing, resample, type P2 } from './groundGeom';
import { inBuilding, nearestRoadDist, onOtherRoad, Y, type GroundCtx } from './groundCtx';
import { fillPoly, prism, strip } from './groundShapes';

export interface CompoundGeoms {
  soil: MeshAcc; // paved / packed-earth apron around each building
  grass: MeshAcc; // parks, playgrounds, recreation grounds, forest
  residential: MeshAcc; // landuse=residential tint
  wall: MeshAcc; // boundary walls
  entry: MeshAcc; // entrance paths gate -> road
  gate: MeshAcc; // gate pillars
}

const GRASS_KINDS = new Set(['park', 'playground', 'recreation_ground', 'forest', 'garden', 'grass', 'wood', 'scrub', 'pitch']);

export function buildCompounds(ctx: GroundCtx): CompoundGeoms {
  const g: CompoundGeoms = {
    soil: new MeshAcc(), grass: new MeshAcc(), residential: new MeshAcc(),
    wall: new MeshAcc(), entry: new MeshAcc(), gate: new MeshAcc(),
  };

  for (const lu of ctx.world.landuse) {
    if (GRASS_KINDS.has(lu.kind)) fillPoly(g.grass, lu.ring, 0.012);
    else if (lu.kind === 'residential') fillPoly(g.residential, lu.ring, 0.006);
  }

  ctx.world.buildings.forEach((b, bi) => {
    if (b.isSaifeeMasjid) return;
    if ((b.maxX - b.minX) * (b.maxZ - b.minZ) < 60) return;

    fillPoly(g.soil, offsetRing(b.polygon, 3.2), Y.compound);

    // Nearest drivable-road point to the building centre
    let best: { d: number; px: number; pz: number; hw: number } | null = null;
    for (const s of ctx.wideIdx.near(b.center[0], b.center[1])) {
      const dx = s.bx - s.ax, dz = s.bz - s.az;
      const t = Math.max(0, Math.min(1, ((b.center[0] - s.ax) * dx + (b.center[1] - s.az) * dz) / (dx * dx + dz * dz || 1)));
      const px = s.ax + dx * t, pz = s.az + dz * t;
      const d = Math.hypot(b.center[0] - px, b.center[1] - pz);
      if (!best || d < best.d) best = { d, px, pz, hw: s.hw };
    }

    const ring = offsetRing(b.polygon, 4.4);
    const rs: P2[] = resample([...ring, ring[0]], 3);
    let gate = -1;
    if (best && best.d < 70) {
      let bd = Infinity;
      for (let i = 0; i < rs.length - 1; i++) {
        const d = Math.hypot((rs[i][0] + rs[i + 1][0]) / 2 - best.px, (rs[i][1] + rs[i + 1][1]) / 2 - best.pz);
        if (d < bd) { bd = d; gate = i; }
      }
    }

    for (let i = 0; i < rs.length - 1; i++) {
      const [ax, az] = rs[i], [bx, bz] = rs[i + 1];
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      if (gate >= 0 && Math.abs(i - gate) <= 1) continue; // entrance gap
      if (nearestRoadDist(ctx, mx, mz) < 3.2) continue; // never wall over carriageway / footpath
      if (inBuilding(ctx, mx, mz, bi) || onOtherRoad(ctx, mx, mz, -1, 3.2)) continue;
      prism(g.wall, ax, az, bx, bz, 1.5, 0.22);
    }

    if (best && gate >= 0) {
      const gx = (rs[gate][0] + rs[gate + 1][0]) / 2, gz = (rs[gate][1] + rs[gate + 1][1]) / 2;
      const vx = best.px - gx, vz = best.pz - gz, vl = Math.hypot(vx, vz);
      if (vl > 0.5) {
        const kx = best.px - (vx / vl) * (best.hw + 0.1), kz = best.pz - (vz / vl) * (best.hw + 0.1);
        strip(g.entry, gx, gz, kx, kz, 2.4, Y.path);
        const px = (-vz / vl) * 1.5, pz = (vx / vl) * 1.5;
        prism(g.gate, gx + px, gz + pz, gx + px, gz + pz + 0.02, 2.1, 0.5);
        prism(g.gate, gx - px, gz - pz, gx - px, gz - pz + 0.02, 2.1, 0.5);
      }
    }
  });
  return g;
}
