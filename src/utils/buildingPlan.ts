import type { OsmWorldData } from './osmLoader';
import { makeCtx, nearestRoadDist } from './groundCtx';
import { classifyBuilding, estimateLevels, type Archetype } from './buildingArchetype';
import {
  addBuilding,
  hashId,
  newMeshes,
  resetBudgets,
  type BuildingLod,
  type BuildingMeshes,
  type BuildSpec,
} from './buildingBuilder';

export interface BuildingInfo {
  arch: Archetype;
  levels: number;
}

export interface BuildingPlan {
  info: Map<string, BuildingInfo>;
  meshes: BuildingMeshes;
}

export interface BuildingCell {
  key: string;
  cx: number;
  cz: number;
  specs: BuildSpec[];
}

export interface BuildingCellIndex {
  info: Map<string, BuildingInfo>;
  cells: BuildingCell[];
}

let cachedMeta: { world: OsmWorldData; index: BuildingCellIndex } | null = null;
let cached: { world: OsmWorldData; plan: BuildingPlan } | null = null;

/**
 * Lightweight metadata + spatial cell index (default 110m x 110m cells).
 * Mutates each building's levels/height to the conservative estimate so collision, camera focus,
 * search, and the info card all agree without building any 3D geometry upfront.
 */
export function planBuildingCells(world: OsmWorldData, cellSize = 110): BuildingCellIndex {
  if (cachedMeta && cachedMeta.world === world) return cachedMeta.index;
  const ctx = makeCtx(world);
  const info = new Map<string, BuildingInfo>();
  const cellMap = new Map<string, BuildingCell>();

  world.buildings.forEach((b, idx) => {
    if (b.isSaifeeMasjid) return;
    const hash = hashId(b.id);
    const area = (b.maxX - b.minX) * (b.maxZ - b.minZ) * 0.8;
    const levels = b.osmLevels ? b.levels : estimateLevels(area, b.tag, b.name, hash);
    const onMainRoad = nearestRoadDist(ctx, b.center[0], b.center[1]) < 14;
    const arch = classifyBuilding({
      tag: b.tag, name: b.name, levels, osmLevels: b.osmLevels, pois: b.pois, area, onMainRoad, hash,
    });
    info.set(b.id, { arch, levels });
    b.levels = levels;
    b.height = levels * 3.2;

    const gx = Math.floor(b.center[0] / cellSize);
    const gz = Math.floor(b.center[1] / cellSize);
    const key = `${gx}:${gz}`;
    let cell = cellMap.get(key);
    if (!cell) {
      cell = { key, cx: (gx + 0.5) * cellSize, cz: (gz + 0.5) * cellSize, specs: [] };
      cellMap.set(key, cell);
    }
    cell.specs.push({ b, idx, arch, levels });
  });

  const index = { info, cells: Array.from(cellMap.values()) };
  cachedMeta = { world, index };
  return index;
}

/** Builds merged geometry accumulators for a single spatial cell at the requested LOD. */
export function buildCellMeshes(world: OsmWorldData, cell: BuildingCell, lod: BuildingLod): BuildingMeshes {
  const ctx = makeCtx(world);
  const meshes = newMeshes();
  for (const spec of cell.specs) {
    addBuilding(meshes, ctx, spec, lod);
  }
  return meshes;
}

/**
 * Legacy full-world builder (retained for compatibility if ever needed).
 */
export function planBuildings(world: OsmWorldData): BuildingPlan {
  if (cached && cached.world === world) return cached.plan;
  const { info, cells } = planBuildingCells(world);
  const ctx = makeCtx(world);
  const meshes = newMeshes();
  resetBudgets();
  for (const cell of cells) {
    for (const spec of cell.specs) {
      addBuilding(meshes, ctx, spec, 'high');
    }
  }
  const plan = { info, meshes };
  cached = { world, plan };
  return plan;
}
