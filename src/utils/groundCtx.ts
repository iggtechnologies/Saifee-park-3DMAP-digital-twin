import type { OsmWorldData } from './osmLoader';
import { offsetRing, pointInPoly, SegIndex, distToSeg, type P2 } from './groundGeom';

export interface GRoad {
  idx: number;
  id: string;
  highway: string;
  hw: number;
  pts: P2[];
}

export const Y = {
  landuse: 0.0,
  compound: 0.03,
  asphalt: 0.06,
  marking: 0.075,
  lane: 0.09,
  path: 0.1,
  walk: 0.18,
} as const;

export const isFootway = (h: string) => h === 'footway' || h === 'path' || h === 'pedestrian' || h === 'steps';
export const isDrivable = (h: string) => !isFootway(h);
export const sidewalkWidth = (h: string, hw: number): number =>
  isFootway(h) || h === 'service' ? 0 : hw >= 4.2 ? 2.0 : 1.4;

export interface BClear {
  idx: number;
  id: string;
  ring: P2[]; // footprint offset outward ~2.5 m
  minX: number; maxX: number; minZ: number; maxZ: number;
}

export interface GroundCtx {
  world: OsmWorldData;
  roads: GRoad[];
  segIdx: SegIndex; // reach hw+4: near-road tests
  wideIdx: SegIndex; // reach 50: nearest-road lookups
  clear: BClear[];
  bGrid: Map<string, BClear[]>;
}

const BCELL = 40;

export function makeCtx(world: OsmWorldData): GroundCtx {
  const roads: GRoad[] = [];
  world.roads.forEach((r) => {
    if (r.highway === 'steps' || r.points.length < 2) return;
    roads.push({ idx: roads.length, id: r.id, highway: r.highway, hw: r.width / 2, pts: r.points });
  });
  const segIdx = new SegIndex(24);
  const wideIdx = new SegIndex(48);
  for (const r of roads) {
    for (let i = 0; i < r.pts.length - 1; i++) {
      const s = { ax: r.pts[i][0], az: r.pts[i][1], bx: r.pts[i + 1][0], bz: r.pts[i + 1][1], hw: r.hw, road: r.idx };
      segIdx.add(s, r.hw + 4);
      if (isDrivable(r.highway)) wideIdx.add(s, 50);
    }
  }
  const clear: BClear[] = [];
  const bGrid = new Map<string, BClear[]>();
  world.buildings.forEach((b, idx) => {
    const ring = offsetRing(b.polygon, 2.5);
    const c: BClear = { idx, id: b.id, ring, minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
    for (const [x, z] of ring) {
      c.minX = Math.min(c.minX, x); c.maxX = Math.max(c.maxX, x);
      c.minZ = Math.min(c.minZ, z); c.maxZ = Math.max(c.maxZ, z);
    }
    clear.push(c);
    for (let i = Math.floor(c.minX / BCELL); i <= Math.floor(c.maxX / BCELL); i++)
      for (let j = Math.floor(c.minZ / BCELL); j <= Math.floor(c.maxZ / BCELL); j++) {
        const k = `${i},${j}`;
        const a = bGrid.get(k);
        if (a) a.push(c); else bGrid.set(k, [c]);
      }
  });
  return { world, roads, segIdx, wideIdx, clear, bGrid };
}

/** True when (x,z) is inside any building's 2.5 m-padded footprint (optionally ignoring one building). */
export function inBuilding(ctx: GroundCtx, x: number, z: number, skipIdx = -1): boolean {
  const cell = ctx.bGrid.get(`${Math.floor(x / BCELL)},${Math.floor(z / BCELL)}`);
  if (!cell) return false;
  for (const c of cell) {
    if (c.idx === skipIdx) continue;
    if (x < c.minX || x > c.maxX || z < c.minZ || z > c.maxZ) continue;
    if (pointInPoly(x, z, c.ring)) return true;
  }
  return false;
}

/** True when (x,z) lies within another road's carriageway (+extra), ignoring road `skipRoad`. */
export function onOtherRoad(ctx: GroundCtx, x: number, z: number, skipRoad: number, extra = 0): boolean {
  for (const s of ctx.segIdx.near(x, z)) {
    if (s.road === skipRoad) continue;
    if (distToSeg(x, z, s) < s.hw + extra) return true;
  }
  return false;
}

export function nearestRoadDist(ctx: GroundCtx, x: number, z: number): number {
  let best = Infinity;
  for (const s of ctx.segIdx.near(x, z)) best = Math.min(best, distToSeg(x, z, s) - s.hw);
  return best;
}
