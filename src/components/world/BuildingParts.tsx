import { useEffect, useMemo } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { MeshAcc } from '../../utils/groundGeom';
import type { OsmBuilding } from '../../utils/osmLoader';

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
