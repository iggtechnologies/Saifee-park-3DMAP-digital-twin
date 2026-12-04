import type { OsmWorldData } from './osmLoader';
import { makeCtx, nearestRoadDist } from './groundCtx';
import { classifyBuilding, estimateLevels, type Archetype } from './buildingArchetype';
import { addBuilding, hashId, newMeshes, resetBudgets, type BuildingMeshes } from './buildingBuilder';

export interface BuildingInfo {
  arch: Archetype;
  levels: number;
}

export interface BuildingPlan {
  info: Map<string, BuildingInfo>;
  meshes: BuildingMeshes;
}

let cached: { world: OsmWorldData; plan: BuildingPlan } | null = null;

/**
 * Archetype + storey estimate for every OSM building, and the merged geometry accumulators.
 * Mutates each building's levels/height to the conservative estimate so collision, camera focus and
 * the info card all agree with what is drawn. Cached per world object.
 */
export function planBuildings(world: OsmWorldData): BuildingPlan {
  if (cached && cached.world === world) return cached.plan;
  const ctx = makeCtx(world);
  const meshes = newMeshes();
  const info = new Map<string, BuildingInfo>();
  resetBudgets();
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
    addBuilding(meshes, ctx, { b, idx, arch, levels });
  });
  const plan = { info, meshes };
  cached = { world, plan };
  return plan;
}
