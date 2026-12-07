import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { OsmWorldData } from '../../utils/osmLoader';
import { makeCtx } from '../../utils/groundCtx';
import { buildRoads } from '../../utils/roadBuilder';
import { buildCompounds } from '../../utils/compoundBuilder';
import { scatterTrees } from '../../utils/treeScatter';
import { getGroundTextures } from '../../utils/groundTextures';
import type { MeshAcc } from '../../utils/groundGeom';
import { ProceduralTrees } from './ProceduralTrees';
import { StreetProps } from './StreetProps';
import { scatterStreetProps } from '../../utils/streetProps';

interface Props {
  world: OsmWorldData;
  showGround: boolean;
  showRoads: boolean;
  showTrees: boolean;
  showStreetFurniture: boolean;
  viewCenter: [number, number];
  viewRadius: number;
  propDensity?: number;
  baseOpacity?: number;
}

function Layer({ acc, material, shadow = false, order }: { acc: MeshAcc; material: THREE.Material; shadow?: boolean; order: number }) {
  const geom = useMemo(() => (acc.empty ? null : acc.build()), [acc]);
  useEffect(() => () => geom?.dispose(), [geom]);
  if (!geom) return null;
  return <mesh geometry={geom} material={material} receiveShadow={shadow} castShadow={shadow} renderOrder={order} />;
}

function keepProp(idx: number, propDensity: number): boolean {
  return propDensity >= 0.99 || ((idx * 2654435761) % 100) / 100 < propDensity;
}

export function UrbanGround({ world, showGround, showRoads, showTrees, showStreetFurniture, viewCenter, viewRadius, propDensity = 1, baseOpacity = 1 }: Props) {
  const geoms = useMemo(() => {
    const ctx = makeCtx(world);
    return { roads: buildRoads(ctx), comp: buildCompounds(ctx), trees: scatterTrees(ctx), props: scatterStreetProps(ctx) };
  }, [world]);

  const [vx, vz] = viewCenter;
  const maxDistSq = (viewRadius + 50) * (viewRadius + 50);

  const visibleTrees = useMemo(
    () => geoms.trees.filter((t, i) => keepProp(i, propDensity) && (t.x - vx) * (t.x - vx) + (t.z - vz) * (t.z - vz) <= maxDistSq),
    [geoms.trees, vx, vz, maxDistSq, propDensity],
  );
  const visibleLights = useMemo(
    () => geoms.props.lights.filter((l, i) => keepProp(i, propDensity) && (l.x - vx) * (l.x - vx) + (l.z - vz) * (l.z - vz) <= maxDistSq),
    [geoms.props.lights, vx, vz, maxDistSq, propDensity],
  );
  const visibleCars = useMemo(
    () => geoms.props.cars.filter((c, i) => keepProp(i, propDensity) && (c.x - vx) * (c.x - vx) + (c.z - vz) * (c.z - vz) <= maxDistSq),
    [geoms.props.cars, vx, vz, maxDistSq, propDensity],
  );

  const mats = useMemo(() => {
    const t = getGroundTextures();
    const std = (p: THREE.MeshStandardMaterialParameters, units: number) =>
      new THREE.MeshStandardMaterial({ ...p, polygonOffset: true, polygonOffsetFactor: -units, polygonOffsetUnits: -units });
    return {
      base: new THREE.MeshStandardMaterial({ map: t.soil, color: '#e6dcc8', roughness: 1, transparent: true }),
      soilMap: t.soil,
      residential: std({ map: t.soil, color: '#d2c7b0', roughness: 1 }, 1),
      grass: std({ map: t.grass, color: '#a9c27f', roughness: 1 }, 2),
      soil: std({ map: t.concrete, color: '#d9d1c2', roughness: 0.95 }, 3),
      asphalt: std({ map: t.asphalt, roughnessMap: t.asphaltRough, color: new THREE.Color(3.4, 3.4, 3.6), roughness: 0.92 }, 4),
      marking: std({ color: '#e8e3d0', roughness: 0.8 }, 5),
      walk: std({ map: t.concrete, color: '#e6e0d3', roughness: 0.92 }, 3),
      path: std({ map: t.concrete, color: '#c9c1b1', roughness: 0.95 }, 5),
      wall: new THREE.MeshStandardMaterial({ map: t.wall, color: '#efe7d8', roughness: 0.93 }),
      gate: new THREE.MeshStandardMaterial({ map: t.wall, color: '#e6dfd0', roughness: 0.85 }),
    };
  }, []);

  useEffect(() => () => {
    mats.base.dispose();
    mats.residential.dispose();
    mats.grass.dispose();
    mats.soil.dispose();
    mats.asphalt.dispose();
    mats.marking.dispose();
    mats.walk.dispose();
    mats.path.dispose();
    mats.wall.dispose();
    mats.gate.dispose();
  }, [mats]);

  return (
    <group name="urban-ground">
      {showGround && (
        <group name="ground-surfaces">
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, -0.08, 0]}
            receiveShadow
            renderOrder={-1}
            visible={baseOpacity > 0.02}
          >
            <planeGeometry args={[3600, 3600]} />
            <meshStandardMaterial
              map={mats.soilMap}
              color="#e6dcc8"
              roughness={1}
              transparent={baseOpacity < 0.99}
              opacity={baseOpacity}
              depthWrite={baseOpacity >= 0.99}
            />
          </mesh>
          <Layer acc={geoms.comp.residential} material={mats.residential} order={1} />
          <Layer acc={geoms.comp.grass} material={mats.grass} order={2} shadow />
          <Layer acc={geoms.comp.soil} material={mats.soil} order={3} shadow />
          <Layer acc={geoms.comp.entry} material={mats.path} order={5} shadow />
          <Layer acc={geoms.comp.wall} material={mats.wall} order={6} shadow />
          <Layer acc={geoms.comp.gate} material={mats.gate} order={6} shadow />
        </group>
      )}
      {showRoads && (
        <group name="road-surfaces">
          <Layer acc={geoms.roads.asphalt} material={mats.asphalt} order={4} shadow />
          <Layer acc={geoms.roads.marking} material={mats.marking} order={5} />
          <Layer acc={geoms.roads.walk} material={mats.walk} order={4} shadow />
          <Layer acc={geoms.roads.path} material={mats.path} order={5} shadow />
        </group>
      )}
      {showTrees && <ProceduralTrees trees={visibleTrees} />}
      <StreetProps lights={visibleLights} cars={visibleCars} showLights={showStreetFurniture} showCars={showStreetFurniture} />
    </group>
  );
}
