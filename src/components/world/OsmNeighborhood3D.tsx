import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { DomLabel } from './DomLabel';
import type { CameraMode, Landmark, LayerVisibility, RouteResult } from '../../types/map';
import type { OsmWorldData } from '../../utils/osmLoader';
import { UrbanGround } from './UrbanGround';
import { ArchetypeBuildings, type LodRadii } from './ArchetypeBuildings';

interface OsmNeighborhood3DProps {
  world: OsmWorldData;
  layers: LayerVisibility;
  selectedId: string | null;
  cameraMode: CameraMode;
  activeRoute: RouteResult | null;
  lodRadii?: LodRadii;
  treeDensity?: number;
  furnitureDensity?: number;
  onSelectPlace: (id: string) => void;
  onFocusPlace: (id: string) => void;
}

export function OsmNeighborhood3D({
  world,
  layers,
  selectedId,
  cameraMode,
  activeRoute,
  lodRadii,
  treeDensity = 1,
  furnitureDensity = 1,
  onSelectPlace,
  onFocusPlace,
}: OsmNeighborhood3DProps) {
  const routeSegments = useMemo(() => {
    if (!activeRoute || activeRoute.points.length < 2) return [];
    const segs: { midX: number; midZ: number; length: number; angle: number; key: string }[] = [];
    for (let i = 0; i < activeRoute.points.length - 1; i++) {
      const a = activeRoute.points[i];
      const b = activeRoute.points[i + 1];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      segs.push({
        key: `route-seg-${i}`,
        midX: (a[0] + b[0]) / 2,
        midZ: (a[1] + b[1]) / 2,
        length: Math.hypot(dx, dz),
        angle: Math.atan2(dx, dz),
      });
    }
    return segs;
  }, [activeRoute]);

  const routeRes = useMemo(
    () => ({
      geom: new THREE.BoxGeometry(1.8, 0.08, 1),
      mat: new THREE.MeshStandardMaterial({
        color: '#0ea5e9',
        emissive: '#0284c7',
        emissiveIntensity: 0.6,
        roughness: 0.35,
      }),
    }),
    [],
  );

  useEffect(
    () => () => {
      routeRes.geom.dispose();
      routeRes.mat.dispose();
    },
    [routeRes],
  );

  const namedLandmarks: Landmark[] = useMemo(
    () =>
      world.landmarks.filter(
        (lm) =>
          !/saifee masjid/i.test(lm.name) &&
          (['mohalla', 'gate', 'medical', 'education', 'commercial', 'area'].includes(lm.category) ||
            /mubarak manzil|al duvairat/i.test(lm.name)),
      ),
    [world.landmarks],
  );

  return (
    <group name="osm-real-world">
      {/* Procedural urban ground: terrain, asphalt, kerbs, footpaths, compounds, walls, trees (from OSM) */}
      <UrbanGround
        world={world}
        showGround={layers.ground}
        showRoads={layers.roads}
        showTrees={layers.trees}
        showStreetFurniture={layers.streetFurniture}
        treeDensity={treeDensity}
        furnitureDensity={furnitureDensity}
      />

      {/* OSM footprints rebuilt as archetype buildings (progressive LOD) */}
      {layers.buildings && (
        <ArchetypeBuildings
          world={world}
          selectedId={selectedId}
          showHover={cameraMode === 'aerial'}
          lodRadii={lodRadii}
          onSelectPlace={onSelectPlace}
          onFocusPlace={onFocusPlace}
        />
      )}

      {/* Named OSM Landmarks Labels in Aerial Mode */}
      {cameraMode === 'aerial' &&
        namedLandmarks
          .filter((lm) => (lm.category === 'mohalla' ? layers.areaLabels : layers.landmarks))
          .map((lm) => (
          <DomLabel
            key={`lbl-${lm.id}`}
            position={[lm.position[0], (lm.focusTarget[1] || 8) + 10, lm.position[2]]}
            distanceFactor={160}
            text={lm.name}
            className={`px-2 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap shadow ${
              selectedId === lm.id
                ? 'bg-sky-600 text-white ring-2 ring-white'
                : 'bg-slate-900/80 text-slate-100 border border-slate-700/70'
            }`}
          />
        ))}

      {/* Active Navigation Route Ribbon */}
      {layers.routes && activeRoute && (
        <group name="active-route-ribbon">
          {routeSegments.map((seg) => (
            <mesh
              key={seg.key}
              position={[seg.midX, 0.15, seg.midZ]}
              rotation={[0, seg.angle, 0]}
              scale={[1, 1, seg.length + 0.6]}
              geometry={routeRes.geom}
              material={routeRes.mat}
            />
          ))}
        </group>
      )}

    </group>
  );
}
