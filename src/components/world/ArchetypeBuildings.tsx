import { memo, useEffect, useMemo, useState } from 'react';
import { DomLabel } from './DomLabel';
import type { OsmBuilding, OsmWorldData } from '../../utils/osmLoader';
import type { MeshAcc } from '../../utils/groundGeom';
import type { Archetype } from '../../utils/buildingArchetype';
import {
  buildBuildingChunkMeshes,
  classifyWorldBuildings,
  type BuildingChunkSpec,
} from '../../utils/buildingPlan';
import { disposeBuildingMaterials, makeBuildingMaterials } from '../../utils/buildingMaterials';
import { Merged, Outline, type HitFn } from './BuildingParts';

interface Props {
  world: OsmWorldData;
  activeChunkKeys: string[];
  selectedId: string | null;
  showHover: boolean;
  onSelectPlace: (id: string) => void;
  onFocusPlace: (id: string) => void;
}

interface ChunkProps {
  world: OsmWorldData;
  chunk: BuildingChunkSpec;
  mats: ReturnType<typeof makeBuildingMaterials>;
  onHit: (acc: MeshAcc) => HitFn;
}

const BuildingChunk = memo(function BuildingChunk({ world, chunk, mats, onHit }: ChunkProps) {
  const m = useMemo(() => buildBuildingChunkMeshes(world, chunk), [world, chunk]);

  return (
    <group name={`building-chunk-${chunk.key}`}>
      {(Object.keys(m.walls) as Archetype[]).map((k) => (
        <Merged key={k} acc={m.walls[k]} material={mats.walls[k]} onHit={onHit(m.walls[k])} />
      ))}
      <Merged acc={m.shops} material={mats.shops} onHit={onHit(m.shops)} order={1} />
      <Merged acc={m.trim} material={mats.trim} onHit={onHit(m.trim)} />
      <Merged acc={m.roof} material={mats.roof} onHit={onHit(m.roof)} />
      <Merged acc={m.parts} material={mats.parts} onHit={onHit(m.parts)} />
    </group>
  );
});

/**
 * Progressively builds and renders only the OSM building chunks near the user's current view.
 * Far-away chunks unmount and dispose their BufferGeometries automatically.
 */
export function ArchetypeBuildings({
  world,
  activeChunkKeys,
  selectedId,
  showHover,
  onSelectPlace,
  onFocusPlace,
}: Props) {
  const classified = useMemo(() => classifyWorldBuildings(world), [world]);
  const [hovered, setHovered] = useState<OsmBuilding | null>(null);
  const byId = useMemo(() => new Map(world.buildings.map((b) => [b.id, b])), [world]);
  const mats = useMemo(() => makeBuildingMaterials(), []);
  useEffect(() => () => disposeBuildingMaterials(mats), [mats]);

  useEffect(() => {
    document.body.style.cursor = hovered ? 'pointer' : 'auto';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hovered]);

  const hit = useMemo(
    () => (acc: MeshAcc): HitFn => (face, kind) => {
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
    },
    [byId, onSelectPlace, onFocusPlace],
  );

  const sel = selectedId ? byId.get(selectedId) : undefined;

  return (
    <group name="archetype-buildings">
      {activeChunkKeys.map((key) => {
        const chunk = classified.chunks.get(key);
        if (!chunk) return null;
        return <BuildingChunk key={key} world={world} chunk={chunk} mats={mats} onHit={hit} />;
      })}

      {sel && !sel.isSaifeeMasjid && <Outline b={sel} color="#38bdf8" />}
      {showHover && hovered && hovered.id !== selectedId && (
        <>
          <Outline b={hovered} color="#e0f2fe" />
          <DomLabel
            position={[hovered.center[0], hovered.height + 6, hovered.center[1]]}
            text={hovered.name}
            sub={`(${hovered.levels}F${hovered.osmLevels ? '' : ' est.'}, ${classified.info.get(hovered.id)?.arch ?? ''})`}
            className="px-2.5 py-1 rounded-lg bg-slate-950/90 text-white border border-sky-400/50 text-xs font-semibold whitespace-nowrap shadow-xl"
            subClassName="text-[10px] text-sky-300 ml-1"
          />
        </>
      )}
    </group>
  );
}
