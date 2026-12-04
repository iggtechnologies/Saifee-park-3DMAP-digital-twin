import { useEffect, useMemo } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { MeshAcc } from '../../utils/groundGeom';
import type { OsmBuilding } from '../../utils/osmLoader';
import type { Archetype } from '../../utils/buildingArchetype';
import {
  paintApartment, paintCommercial, paintInstitutional, paintLowrise, paintShopfront,
} from '../../utils/facadePainters';
import type { FacadeTex } from '../../utils/facadeDraw';
import { getGroundTextures } from '../../utils/groundTextures';

export type HitKind = 'over' | 'out' | 'click' | 'dbl';
export type HitFn = (face: number, kind: HitKind) => void;

export function Merged({ acc, material, onHit, order = 0 }: {
  acc: MeshAcc;
  material: THREE.Material;
  onHit?: HitFn;
  order?: number;
}) {
  const geom = useMemo(() => (acc.empty ? null : acc.build()), [acc]);
  useEffect(() => () => geom?.dispose(), [geom]);
  if (!geom) return null;
  const fire = (kind: HitKind) => (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    e.stopPropagation();
    onHit?.(e.faceIndex ?? 0, kind);
  };
  return (
    <mesh
      geometry={geom}
      material={material}
      castShadow
      receiveShadow
      renderOrder={order}
      onClick={onHit ? fire('click') : undefined}
      onDoubleClick={onHit ? fire('dbl') : undefined}
      onPointerOver={onHit ? fire('over') : undefined}
      onPointerOut={onHit ? () => onHit(0, 'out') : undefined}
    />
  );
}

const ARCH_TEX: Record<Archetype, () => FacadeTex> = {
  apartmentA: () => paintApartment('A', true),
  apartmentB: () => paintApartment('B', false),
  mixedUse: () => paintApartment('A', true),
  commercial: paintCommercial,
  institutional: paintInstitutional,
  lowrise: paintLowrise,
};

export function makeBuildingMaterials() {
  const walls = {} as Record<Archetype, THREE.MeshStandardMaterial>;
  (Object.keys(ARCH_TEX) as Archetype[]).forEach((k) => {
    const t = ARCH_TEX[k]();
    walls[k] = new THREE.MeshStandardMaterial({
      map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, vertexColors: true,
      roughness: 1, metalness: 0.04, normalScale: new THREE.Vector2(0.9, 0.9),
    });
  });
  const sf = paintShopfront();
  const shops = new THREE.MeshStandardMaterial({
    map: sf.map, normalMap: sf.normalMap, roughnessMap: sf.roughnessMap, vertexColors: true, roughness: 1, metalness: 0.02,
  });
  const plain = (rough: number) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0.05 });
  // Roofs: weathered concrete (world-metre UVs from the roof mesh), tinted per building by vertex colour
  const roof = new THREE.MeshStandardMaterial({ vertexColors: true, map: getGroundTextures().concrete, roughness: 0.96, metalness: 0.02 });
  return { walls, shops, trim: plain(0.88), roof, parts: plain(0.7) };
}

export function disposeBuildingMaterials(m: ReturnType<typeof makeBuildingMaterials>): void {
  Object.values(m.walls).forEach((w) => { w.map?.dispose(); w.normalMap?.dispose(); w.roughnessMap?.dispose(); w.dispose(); });
  m.shops.map?.dispose(); m.shops.normalMap?.dispose(); m.shops.roughnessMap?.dispose(); m.shops.dispose(); m.trim.dispose(); m.roof.dispose(); m.parts.dispose();
}

export function Outline({ b, color }: { b: OsmBuilding; color: string }) {
  const geom = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const y = b.height + 1.2;
    for (let i = 0; i < b.polygon.length - 1; i++) {
      pts.push(new THREE.Vector3(b.polygon[i][0], y, b.polygon[i][1]), new THREE.Vector3(b.polygon[i + 1][0], y, b.polygon[i + 1][1]));
    }
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, [b]);
  useEffect(() => () => geom.dispose(), [geom]);
  return (
    <lineSegments geometry={geom} renderOrder={10}>
      <lineBasicMaterial color={color} depthTest={false} />
    </lineSegments>
  );
}
