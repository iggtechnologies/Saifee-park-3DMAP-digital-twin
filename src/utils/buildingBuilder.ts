import { MeshAcc, offsetRing, pointInPoly, signedArea, distToSeg, seededRand, type P2 } from './groundGeom';
import { cylinder, fillPoly, prism, wallQuad } from './groundShapes';
import { inBuilding, type GroundCtx } from './groundCtx';
import type { Archetype } from './buildingArchetype';
import type { OsmBuilding } from './osmLoader';

export const STOREY = 3.2;
export const TILE_W = 6.4;
export const HAS_BALCONY: Record<Archetype, boolean> = {
  apartmentA: true, apartmentB: false, mixedUse: true, commercial: false, institutional: false, lowrise: false,
};
const SHOP_TYPES = new Set<Archetype>(['mixedUse', 'commercial']);

const ARCHS: Archetype[] = ['apartmentA', 'apartmentB', 'mixedUse', 'commercial', 'institutional', 'lowrise'];

export interface BuildingMeshes {
  walls: Record<Archetype, MeshAcc>;
  shops: MeshAcc;
  trim: MeshAcc;
  roof: MeshAcc;
  parts: MeshAcc;
  stats: { buildings: number; balconies: number; tanks: number };
}

/** Linear-ish multiplicative tints over the cream facade texture; neutrals repeated so they dominate. */
const TINTS: [number, number, number][] = [
  [1, 1, 1], [0.97, 0.95, 0.9], [1, 0.96, 0.86], [0.93, 0.93, 0.93], [0.98, 0.9, 0.8],
  [0.95, 0.78, 0.62], [0.8, 0.9, 0.74], [0.74, 0.84, 0.93], [1, 0.9, 0.55], [0.96, 0.82, 0.8],
  [0.9, 0.86, 0.78], [1, 0.98, 0.95],
];
const SIGNS: [number, number, number][] = [
  [0.75, 0.12, 0.12], [0.1, 0.35, 0.65], [0.95, 0.75, 0.1], [0.12, 0.5, 0.3], [0.9, 0.9, 0.88], [0.2, 0.2, 0.22],
];
const ROOFS: [number, number, number][] = [
  [0.45, 0.45, 0.44], [0.55, 0.53, 0.5], [0.5, 0.3, 0.24], [0.38, 0.4, 0.42], [0.6, 0.58, 0.55],
];

export function hashId(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}

export function newMeshes(): BuildingMeshes {
  const walls = {} as Record<Archetype, MeshAcc>;
  for (const a of ARCHS) walls[a] = new MeshAcc();
  return { walls, shops: new MeshAcc(), trim: new MeshAcc(), roof: new MeshAcc(), parts: new MeshAcc(), stats: { buildings: 0, balconies: 0, tanks: 0 } };
}

/** Prism along a->c, moved `shift` m outward (negative = inward) and lengthened by `ext` at both ends. */
function edgePrism(acc: MeshAcc, a: P2, c: P2, shift: number, ext: number, h: number, t: number, y0: number): void {
  const dx = c[0] - a[0], dz = c[1] - a[1];
  const L = Math.hypot(dx, dz) || 1;
  const ux = dx / L, uz = dz / L, nx = uz, nz = -ux;
  prism(acc, a[0] + nx * shift - ux * ext, a[1] + nz * shift - uz * ext, c[0] + nx * shift + ux * ext, c[1] + nz * shift + uz * ext, h, t, y0);
}

function nearestRoad(ctx: GroundCtx, x: number, z: number): number {
  let best = Infinity;
  for (const s of ctx.wideIdx.near(x, z)) best = Math.min(best, distToSeg(x, z, s) - s.hw);
  return best;
}

function roofSpots(b: OsmBuilding, rand: () => number, count: number): P2[] {
  const inner = offsetRing(b.polygon, -2.3);
  const out: P2[] = [];
  for (let k = 0; k < 60 && out.length < count; k++) {
    const x = b.minX + rand() * (b.maxX - b.minX), z = b.minZ + rand() * (b.maxZ - b.minZ);
    if (!pointInPoly(x, z, b.polygon) || !pointInPoly(x, z, inner)) continue;
    if (out.some((p) => Math.hypot(p[0] - x, p[1] - z) < 3.6)) continue;
    out.push([x, z]);
  }
  return out;
}

let globalBalconies = 0;
const BALCONY_BUDGET = 6500;

export function resetBudgets(): void {
  globalBalconies = 0;
}

export type BuildingLod = 'high' | 'medium' | 'low';

export interface BuildSpec {
  b: OsmBuilding;
  idx: number;
  arch: Archetype;
  levels: number;
}

/** Adds one building at the requested LOD ('high' = full detail, 'medium' = walls+roof, 'low' = massing). */
export function addBuilding(m: BuildingMeshes, ctx: GroundCtx, s: BuildSpec, lod: BuildingLod = 'high'): void {
  const { b, arch, levels } = s;
  const h = levels * STOREY;
  const hash = hashId(b.id);
  const rand = seededRand(hash);
  const ring0 = b.polygon.slice();
  const f = ring0[0], l = ring0[ring0.length - 1];
  if (ring0.length > 1 && f[0] === l[0] && f[1] === l[1]) ring0.pop();
  if (ring0.length < 3) return;
  if (signedArea(ring0) < 0) ring0.reverse();
  const n = ring0.length;

  const tint = TINTS[hash % TINTS.length];
  const wall = lod === 'low' ? m.trim : m.walls[arch];
  const shop = lod === 'high' && SHOP_TYPES.has(arch);
  const wallBase = shop ? STOREY * 1.25 : 0;
  wall.mark(b.id);
  if (lod === 'high') {
    m.shops.mark(b.id);
    m.trim.mark(b.id);
    m.parts.mark(b.id);
  }
  m.roof.mark(b.id);
  m.stats.buildings++;

  let u = 0;
  let bestEdge = -1, bestRoad = Infinity, bestLen = 0;
  for (let i = 0; i < n; i++) {
    const a = ring0[i], c = ring0[(i + 1) % n];
    const dx = c[0] - a[0], dz = c[1] - a[1];
    const L = Math.hypot(dx, dz);
    if (L < 0.05) continue;
    // signedArea>0: outward normal of an edge is (dz,-dx)/L
    const nx = dz / L, nz = -dx / L;
    wall.setColor(tint[0], tint[1], tint[2]);
    const v1 = (h - wallBase) / STOREY;
    wallQuad(wall, a[0], a[1], c[0], c[1], wallBase, h, u / TILE_W, (u + L) / TILE_W, wallBase / STOREY, wallBase / STOREY + v1, nx, nz);
    u += L;
    if (lod === 'high') {
      const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
      const rd = nearestRoad(ctx, mx + nx * 3, mz + nz * 3);
      if (L > 3 && rd < bestRoad - (L > bestLen ? 0 : 0.5)) { bestRoad = rd; bestEdge = i; bestLen = L; }
    }
  }

  if (lod !== 'high') {
    const rc = ROOFS[hash % ROOFS.length];
    m.roof.setColor(rc[0], rc[1], rc[2]);
    fillPoly(m.roof, ring0, h + 0.04);
    return;
  }

  // Ground floor of shop buildings: dark glazed shopfront with a coloured fascia sign
  if (shop && bestEdge >= 0) {
    const sg = SIGNS[hash % SIGNS.length];
    for (let i = 0; i < n; i++) {
      const a = ring0[i], c = ring0[(i + 1) % n];
      const L = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (L < 0.05) continue;
      const nx = (c[1] - a[1]) / L, nz = -(c[0] - a[0]) / L;
      const onRoad = i === bestEdge || nearestRoad(ctx, (a[0] + c[0]) / 2 + nx * 3, (a[1] + c[1]) / 2 + nz * 3) < 6;
      m.shops.setColor(onRoad ? 1 : 0.8, onRoad ? 1 : 0.8, onRoad ? 1 : 0.8);
      wallQuad(m.shops, a[0], a[1], c[0], c[1], 0, wallBase - 0.9, 0, L / TILE_W, 0, 1, nx, nz);
      if (onRoad) {
        m.trim.setColor(sg[0], sg[1], sg[2]);
        edgePrism(m.trim, a, c, 0.18, -0.2, 0.85, 0.12, wallBase - 0.88);
      }
    }
  }
  addDetails(m, ctx, s, ring0, bestEdge, h, hash, rand);
}

const DARK: [number, number, number] = [0.08, 0.08, 0.09];
const BLUE: [number, number, number] = [0.1, 0.2, 0.33];
const CREAM: [number, number, number] = [0.86, 0.83, 0.77];
const GREYC: [number, number, number] = [0.55, 0.55, 0.54];

function addDetails(
  m: BuildingMeshes, ctx: GroundCtx, s: BuildSpec, ring: P2[], entryEdge: number, h: number, hash: number, rand: () => number,
): void {
  const { b, arch, levels } = s;
  const n = ring.length;
  const parapetH = arch === 'institutional' ? 1.5 : 1.0;

  // Parapet wall around the roof edge
  m.trim.setColor(CREAM[0], CREAM[1], CREAM[2]);
  for (let i = 0; i < n; i++) edgePrism(m.trim, ring[i], ring[(i + 1) % n], -0.14, 0.14, parapetH, 0.26, h);

  // Roof slab (slightly inset so the parapet sits on top)
  const rc = ROOFS[hash % ROOFS.length];
  m.roof.setColor(rc[0], rc[1], rc[2]);
  fillPoly(m.roof, offsetRing(ring, -0.28), h + 0.04);

  // Rooftop installations: water tanks, stair head-room (mumty), AC / utility boxes
  const spots = roofSpots(b, rand, arch === 'lowrise' ? 1 : 2 + (hash % 3));
  spots.forEach(([x, z], k) => {
    if (k === 0 && arch !== 'lowrise') {
      m.parts.setColor(CREAM[0], CREAM[1], CREAM[2]);
      prism(m.parts, x - 1.5, z, x + 1.5, z, 2.5, 2.7, h);
      m.parts.setColor(DARK[0], DARK[1], DARK[2]);
      prism(m.parts, x - 0.4, z + 1.36, x + 0.4, z + 1.36, 2.0, 0.08, h);
    } else if (k % 2 === 1 || arch === 'lowrise') {
      const c = hash % 2 ? DARK : BLUE;
      m.parts.setColor(GREYC[0], GREYC[1], GREYC[2]);
      prism(m.parts, x - 0.9, z - 0.9, x + 0.9, z - 0.9, 0.45, 0.14, h);
      prism(m.parts, x + 0.9, z - 0.9, x + 0.9, z + 0.9, 0.45, 0.14, h);
      m.parts.setColor(c[0], c[1], c[2]);
      cylinder(m.parts, x, z, 0.95, h + 0.45, 1.5, 10);
      m.stats.tanks++;
    } else {
      m.parts.setColor(0.7, 0.72, 0.73);
      prism(m.parts, x - 0.6, z, x + 0.6, z, 0.9, 0.8, h);
    }
  });

  // Entrance: canopy, step and door on the edge nearest a road
  if (entryEdge >= 0) {
    const a = ring[entryEdge], c = ring[(entryEdge + 1) % n];
    const L = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L, nx = uz, nz = -ux;
    const mx = (a[0] + c[0]) / 2 + ux * (L > 8 ? L * 0.18 : 0), mz = (a[1] + c[1]) / 2 + uz * (L > 8 ? L * 0.18 : 0);
    m.trim.setColor(CREAM[0], CREAM[1], CREAM[2]);
    prism(m.trim, mx - ux * 1.5 + nx * 0.7, mz - uz * 1.5 + nz * 0.7, mx + ux * 1.5 + nx * 0.7, mz + uz * 1.5 + nz * 0.7, 0.14, 1.4, 2.55);
    prism(m.trim, mx - ux * 1.2 + nx * 0.35, mz - uz * 1.2 + nz * 0.35, mx + ux * 1.2 + nx * 0.35, mz + uz * 1.2 + nz * 0.35, 0.18, 0.7, 0);
    if (!SHOP_TYPES.has(arch)) {
      m.parts.setColor(0.2, 0.13, 0.08);
      prism(m.parts, mx - ux * 0.75 + nx * 0.06, mz - uz * 0.75 + nz * 0.06, mx + ux * 0.75 + nx * 0.06, mz + uz * 0.75 + nz * 0.06, 2.15, 0.12, 0.1);
    }
  }

  // Balconies on road-facing edges: projecting slab + railing at each balcony bay of each upper storey
  if (HAS_BALCONY[arch] && levels >= 3) {
    let u = 0;
    for (let i = 0; i < n; i++) {
      const a = ring[i], c = ring[(i + 1) % n];
      const L = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (L < 0.05) continue;
      const u0 = u;
      u += L;
      if (L < 6.4) continue;
      const ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L, nx = uz, nz = -ux;
      if (nearestRoad(ctx, (a[0] + c[0]) / 2 + nx * 4, (a[1] + c[1]) / 2 + nz * 4) > 26) continue;
      for (let d = (((4.8 - u0) % TILE_W) + TILE_W) % TILE_W; d < L - 1.2; d += TILE_W) {
        if (d < 1.2) continue;
        const px = a[0] + ux * d, pz = a[1] + uz * d;
        if (inBuilding(ctx, px + nx * 3, pz + nz * 3, s.idx)) continue;
        for (let k = 1; k < levels; k++) {
          if (globalBalconies >= BALCONY_BUDGET) return;
          globalBalconies++;
          m.stats.balconies++;
          const y = k * STOREY - 0.04;
          m.trim.setColor(CREAM[0], CREAM[1], CREAM[2]);
          prism(m.trim, px - ux * 1.35 + nx * 0.62, pz - uz * 1.35 + nz * 0.62, px + ux * 1.35 + nx * 0.62, pz + uz * 1.35 + nz * 0.62, 0.17, 1.24, y);
          m.parts.setColor(0.32, 0.34, 0.36);
          prism(m.parts, px - ux * 1.32 + nx * 1.2, pz - uz * 1.32 + nz * 1.2, px + ux * 1.32 + nx * 1.2, pz + uz * 1.32 + nz * 1.2, 0.95, 0.05, y + 0.17);
        }
      }
    }
  }
}
