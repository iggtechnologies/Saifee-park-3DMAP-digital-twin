import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { DomLabel } from './DomLabel';
import type { OsmBuilding, OsmWorldData } from '../../utils/osmLoader';
import type { MeshAcc } from '../../utils/groundGeom';
import type { Archetype } from '../../utils/buildingArchetype';
import type { BuildingLod, BuildingMeshes } from '../../utils/buildingBuilder';
import { buildCellMeshes, planBuildingCells, type BuildingCell } from '../../utils/buildingPlan';
import { disposeBuildingMaterials, makeBuildingMaterials } from '../../utils/buildingMaterials';
import { Merged, Outline, type HitFn } from './BuildingParts';

export interface LodRadii {
  high: number;
  medium: number;
  max: number;
}

const DEFAULT_RADII: LodRadii = { high: 170, medium: 310, max: 500 };
const HYSTERESIS_LOD = 15;
const HYSTERESIS_UNLOAD = 25;
const MAX_CACHE_ENTRIES = 42;
const CELLS_PER_FRAME = 2;

interface Props {
  world: OsmWorldData;
  selectedId: string | null;
  showHover: boolean;
  lodRadii?: LodRadii;
  onSelectPlace: (id: string) => void;
  onFocusPlace: (id: string) => void;
}

interface ActiveCell {
  cell: BuildingCell;
  lod: BuildingLod;
  meshes: BuildingMeshes;
}

function disposeMeshAccs(m: BuildingMeshes): void {
  // Geometries are owned & disposed by <Merged> when unmounted; nothing extra needed here
  void m;
}

const _camDir = new THREE.Vector3();
const _groundFocus = new THREE.Vector2();

function computeGroundFocus(camera: THREE.Camera): [number, number] {
  camera.getWorldDirection(_camDir);
  if (_camDir.y < -0.05) {
    const t = Math.min(450, Math.max(0, -camera.position.y / _camDir.y));
    return [camera.position.x + _camDir.x * t, camera.position.z + _camDir.z * t];
  }
  return [camera.position.x, camera.position.z];
}

function pickLod(dist: number, current: BuildingLod | undefined, radii: LodRadii): BuildingLod | null {
  if (current === undefined) {
    if (dist <= radii.high) return 'high';
    if (dist <= radii.medium) return 'medium';
    if (dist <= radii.max) return 'low';
    return null;
  }
  // Hysteresis prevents flickering/popping during small camera movements
  if (dist > radii.max + HYSTERESIS_UNLOAD) return null;
  if (current === 'high') {
    if (dist > radii.high + HYSTERESIS_LOD) return dist <= radii.medium ? 'medium' : 'low';
    return 'high';
  }
  if (current === 'medium') {
    if (dist <= radii.high - HYSTERESIS_LOD) return 'high';
    if (dist > radii.medium + HYSTERESIS_LOD) return 'low';
    return 'medium';
  }
  // current === 'low'
  if (dist <= radii.high - HYSTERESIS_LOD) return 'high';
  if (dist <= radii.medium - HYSTERESIS_LOD) return 'medium';
  return 'low';
}

function CellView({
  entry,
  mats,
  hit,
}: {
  entry: ActiveCell;
  mats: ReturnType<typeof makeBuildingMaterials>;
  hit: (acc: MeshAcc) => HitFn;
}) {
  const m = entry.meshes;
  return (
    <group name={`cell-${entry.cell.key}-${entry.lod}`}>
      {(Object.keys(m.walls) as Archetype[]).map((k) => (
        <Merged key={k} acc={m.walls[k]} material={mats.walls[k]} onHit={hit(m.walls[k])} />
      ))}
      <Merged acc={m.shops} material={mats.shops} onHit={hit(m.shops)} order={1} />
      <Merged acc={m.trim} material={mats.trim} onHit={hit(m.trim)} />
      <Merged acc={m.roof} material={mats.roof} onHit={hit(m.roof)} />
      <Merged acc={m.parts} material={mats.parts} onHit={hit(m.parts)} />
    </group>
  );
}

/**
 * Viewport-based progressive 3D building loader with 3-tier LOD (high / medium / low),
 * spatial cell chunking, LRU caching, hysteresis, and frame-budgeted construction.
 */
export function ArchetypeBuildings({
  world,
  selectedId,
  showHover,
  lodRadii = DEFAULT_RADII,
  onSelectPlace,
  onFocusPlace,
}: Props) {
  const { camera } = useThree();
  const cellIndex = useMemo(() => planBuildingCells(world, 110), [world]);
  const [hovered, setHovered] = useState<OsmBuilding | null>(null);
  const byId = useMemo(() => new Map(world.buildings.map((b) => [b.id, b])), [world]);
  const mats = useMemo(() => makeBuildingMaterials(), []);
  useEffect(() => () => disposeBuildingMaterials(mats), [mats]);

  // Active cells rendered right now: cellKey -> ActiveCell
  const [activeCells, setActiveCells] = useState<ActiveCell[]>(() => {
    // Synchronously seed immediate starting viewport cells so frame 1 has Saifee Park ready
    const initial: ActiveCell[] = [];
    for (const cell of cellIndex.cells) {
      const dist = Math.hypot(cell.cx, cell.cz);
      const lod = pickLod(dist, undefined, lodRadii);
      if (lod) {
        initial.push({ cell, lod, meshes: buildCellMeshes(world, cell, lod) });
      }
    }
    return initial;
  });

  // LRU cache of recently built (cellKey:lod) -> BuildingMeshes
  const cacheRef = useRef<Map<string, BuildingMeshes>>(new Map());
  const activeMapRef = useRef<Map<string, ActiveCell>>(new Map());
  const queueRef = useRef<{ cell: BuildingCell; lod: BuildingLod; dist: number }[]>([]);
  const lastFocusRef = useRef<[number, number]>([0, 0]);
  const lastRadiiRef = useRef<LodRadii>(lodRadii);

  // Sync initial seed into activeMapRef & cacheRef
  useEffect(() => {
    const map = new Map<string, ActiveCell>();
    const cache = new Map<string, BuildingMeshes>();
    for (const entry of activeCells) {
      map.set(entry.cell.key, entry);
      cache.set(`${entry.cell.key}:${entry.lod}`, entry.meshes);
    }
    activeMapRef.current = map;
    cacheRef.current = cache;
    return () => {
      cacheRef.current.forEach(disposeMeshAccs);
      cacheRef.current.clear();
    };
    // Only run on world mount/unmount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world]);

  useEffect(() => {
    document.body.style.cursor = hovered ? 'pointer' : 'auto';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hovered]);

  useFrame(() => {
    const [fx, fz] = computeGroundFocus(camera);
    _groundFocus.set(fx, fz);
    const moved = Math.hypot(fx - lastFocusRef.current[0], fz - lastFocusRef.current[1]);
    const radiiChanged =
      lastRadiiRef.current.high !== lodRadii.high ||
      lastRadiiRef.current.medium !== lodRadii.medium ||
      lastRadiiRef.current.max !== lodRadii.max;

    // Recompute desired cell LODs when camera focus moves >= 10m or quality profile changes
    if (moved >= 10 || radiiChanged) {
      lastFocusRef.current = [fx, fz];
      lastRadiiRef.current = lodRadii;

      const currentMap = activeMapRef.current;
      const nextQueue: { cell: BuildingCell; lod: BuildingLod; dist: number }[] = [];
      let unloadedAny = false;

      for (const cell of cellIndex.cells) {
        const dist = Math.hypot(cell.cx - fx, cell.cz - fz);
        const cur = currentMap.get(cell.key);
        const desired = pickLod(dist, cur?.lod, lodRadii);

        if (desired === null) {
          if (cur) {
            currentMap.delete(cell.key);
            unloadedAny = true;
          }
          continue;
        }
        if (!cur || cur.lod !== desired) {
          const cacheKey = `${cell.key}:${desired}`;
          const cached = cacheRef.current.get(cacheKey);
          if (cached) {
            // Refresh LRU order
            cacheRef.current.delete(cacheKey);
            cacheRef.current.set(cacheKey, cached);
            currentMap.set(cell.key, { cell, lod: desired, meshes: cached });
            unloadedAny = true;
          } else {
            nextQueue.push({ cell, lod: desired, dist });
          }
        }
      }

      nextQueue.sort((a, b) => a.dist - b.dist);
      queueRef.current = nextQueue;

      if (unloadedAny) {
        setActiveCells(Array.from(currentMap.values()));
      }
    }

    // Build up to CELLS_PER_FRAME queued cells progressively
    if (queueRef.current.length > 0) {
      const batch = queueRef.current.splice(0, CELLS_PER_FRAME);
      let builtAny = false;
      for (const item of batch) {
        // Cancel/skip obsolete request if camera moved far away before this frame
        const distNow = Math.hypot(item.cell.cx - fx, item.cell.cz - fz);
        if (distNow > lodRadii.max + HYSTERESIS_UNLOAD) continue;

        const cacheKey = `${item.cell.key}:${item.lod}`;
        let meshes = cacheRef.current.get(cacheKey);
        if (!meshes) {
          meshes = buildCellMeshes(world, item.cell, item.lod);
          cacheRef.current.set(cacheKey, meshes);
          if (cacheRef.current.size > MAX_CACHE_ENTRIES) {
            const oldestKey = cacheRef.current.keys().next().value;
            if (oldestKey) cacheRef.current.delete(oldestKey);
          }
        }
        activeMapRef.current.set(item.cell.key, { cell: item.cell, lod: item.lod, meshes });
        builtAny = true;
      }
      if (builtAny) {
        setActiveCells(Array.from(activeMapRef.current.values()));
      }
    }

    // Publish lightweight telemetry for performance verification
    const w = window as unknown as { __SAIFEE_PERF__?: Record<string, unknown> };
    if (!w.__SAIFEE_PERF__) w.__SAIFEE_PERF__ = {};
    let loadedBuildings = 0;
    const lodCounts = { high: 0, medium: 0, low: 0 };
    activeMapRef.current.forEach((c) => {
      loadedBuildings += c.cell.specs.length;
      lodCounts[c.lod] += c.cell.specs.length;
    });
    w.__SAIFEE_PERF__.buildings = {
      totalBuildings: world.buildings.length,
      loadedBuildings,
      activeCells: activeMapRef.current.size,
      totalCells: cellIndex.cells.length,
      queuedCells: queueRef.current.length,
      lodCounts,
    };
  });

  const hit = (acc: MeshAcc): HitFn => (face, kind) => {
    if (kind === 'out') {
      setHovered(null);
      return;
    }
    const id = acc.idAt(face);
    const b = id ? byId.get(id) : undefined;
    if (!b) return;
    if (kind === 'click') onSelectPlace(b.id);
    else if (kind === 'dbl') onFocusPlace(b.id);
    else setHovered(b);
  };

  const sel = selectedId ? byId.get(selectedId) : undefined;

  return (
    <group name="archetype-buildings">
      {activeCells.map((entry) => (
        <CellView key={`${entry.cell.key}-${entry.lod}`} entry={entry} mats={mats} hit={hit} />
      ))}

      {sel && !sel.isSaifeeMasjid && <Outline b={sel} color="#38bdf8" />}
      {showHover && hovered && hovered.id !== selectedId && (
        <>
          <Outline b={hovered} color="#e0f2fe" />
          <DomLabel
            position={[hovered.center[0], hovered.height + 6, hovered.center[1]]}
            text={hovered.name}
            sub={`(${hovered.levels}F${hovered.osmLevels ? '' : ' est.'}, ${cellIndex.info.get(hovered.id)?.arch ?? ''})`}
            className="px-2.5 py-1 rounded-lg bg-slate-950/90 text-white border border-sky-400/50 text-xs font-semibold whitespace-nowrap shadow-xl"
            subClassName="text-[10px] text-sky-300 ml-1"
          />
        </>
      )}
    </group>
  );
}
