import type { OsmBuilding, OsmWorldData } from './osmLoader';
import { makeCtx, nearestRoadDist } from './groundCtx';
import { classifyBuilding, estimateLevels, type Archetype } from './buildingArchetype';
import { addBuilding, hashId, newMeshes, resetBudgets, type BuildingMeshes } from './buildingBuilder';

export const BUILDING_CHUNK_SIZE = 140;

export interface BuildingInfo {
  arch: Archetype;
  levels: number;
}

export interface BuildingChunkItem {
  b: OsmBuilding;
  idx: number;
  arch: Archetype;
  levels: number;
}

export interface BuildingChunkSpec {
  key: string;
  cx: number;
  cz: number;
  centerX: number;
  centerZ: number;
  items: BuildingChunkItem[];
}

export interface ClassifiedWorldBuildings {
  info: Map<string, BuildingInfo>;
  chunks: Map<string, BuildingChunkSpec>;
}

export interface BuildingPlan {
  info: Map<string, BuildingInfo>;
  meshes: BuildingMeshes;
}

let cachedClassified: { world: OsmWorldData; data: ClassifiedWorldBuildings } | null = null;
let cached: { world: OsmWorldData; plan: BuildingPlan } | null = null;

/**
 * Classifies all OSM buildings and partitions them into 140m × 140m spatial chunks
 * without generating any 3D geometry. Mutates building levels/height so collision,
 * camera focus, and info cards stay consistent. Cached per world object.
 */
export function classifyWorldBuildings(world: OsmWorldData): ClassifiedWorldBuildings {
  if (cachedClassified && cachedClassified.world === world) return cachedClassified.data;
  const ctx = makeCtx(world);
  const info = new Map<string, BuildingInfo>();
  const chunks = new Map<string, BuildingChunkSpec>();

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

    const cx = Math.floor(b.center[0] / BUILDING_CHUNK_SIZE);
    const cz = Math.floor(b.center[1] / BUILDING_CHUNK_SIZE);
    const key = `${cx},${cz}`;
    let chunk = chunks.get(key);
    if (!chunk) {
      chunk = {
        key,
        cx,
        cz,
        centerX: (cx + 0.5) * BUILDING_CHUNK_SIZE,
        centerZ: (cz + 0.5) * BUILDING_CHUNK_SIZE,
        items: [],
      };
      chunks.set(key, chunk);
    }
    chunk.items.push({ b, idx, arch, levels });
  });

  const data = { info, chunks };
  cachedClassified = { world, data };
  return data;
}

/**
 * Builds merged 3D meshes for a single spatial chunk of buildings.
 */
export function buildBuildingChunkMeshes(world: OsmWorldData, chunk: BuildingChunkSpec): BuildingMeshes {
  const ctx = makeCtx(world);
  const meshes = newMeshes();
  for (const item of chunk.items) {
    addBuilding(meshes, ctx, item);
  }
  return meshes;
}

/**
 * Full-world plan (kept for compatibility; runtime uses chunked building via classifyWorldBuildings).
 */
export function planBuildings(world: OsmWorldData): BuildingPlan {
  if (cached && cached.world === world) return cached.plan;
  const { info, chunks } = classifyWorldBuildings(world);
  const ctx = makeCtx(world);
  const meshes = newMeshes();
  resetBudgets();
  for (const chunk of chunks.values()) {
    for (const item of chunk.items) {
      addBuilding(meshes, ctx, item);
    }
  }
  const plan = { info, meshes };
  cached = { world, plan };
  return plan;
}
