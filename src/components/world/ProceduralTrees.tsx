import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { TreeInst } from '../../utils/treeScatter';

const LOBES: [number, number, number, number][] = [
  [0, 5.6, 0, 2.5], [1.5, 4.9, 0.9, 1.9], [-1.4, 5.0, 0.8, 1.9], [0.5, 4.8, -1.5, 1.8], [0.1, 6.6, 0.2, 1.6],
];

/** Two instanced meshes (trunks, crowns) for all scattered trees: 2 draw calls total. */
export function ProceduralTrees({ trees }: { trees: TreeInst[] }) {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const crownRef = useRef<THREE.InstancedMesh>(null);

  const res = useMemo(() => {
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.3, 4.2, 6);
    trunkGeo.translate(0, 2.1, 0);
    const lobes = LOBES.map(([x, y, z, r]) => {
      const g = new THREE.IcosahedronGeometry(r, 1);
      g.scale(1.15, 0.78, 1.1);
      g.translate(x, y, z);
      return g;
    });
    return {
      trunkGeo,
      crownGeo: mergeGeometries(lobes)!,
      trunkMat: new THREE.MeshStandardMaterial({ color: '#4a3a2c', roughness: 0.95 }),
      crownMat: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, flatShading: true }),
    };
  }, []);

  useLayoutEffect(() => {
    const t = trunkRef.current, c = crownRef.current;
    if (!t || !c) return;
    const m = new THREE.Object3D();
    const col = new THREE.Color();
    trees.forEach((tr, i) => {
      m.position.set(tr.x, 0.1, tr.z);
      m.rotation.set(0, tr.rot, 0);
      m.scale.setScalar(tr.s);
      m.updateMatrix();
      t.setMatrixAt(i, m.matrix);
      c.setMatrixAt(i, m.matrix);
      col.setHSL(0.26 + tr.tone * 0.06, 0.34 + tr.tone * 0.12, 0.11 + tr.tone * 0.08);
      c.setColorAt(i, col);
    });
    t.instanceMatrix.needsUpdate = true;
    c.instanceMatrix.needsUpdate = true;
    if (c.instanceColor) c.instanceColor.needsUpdate = true;
  }, [trees]);

  useEffect(
    () => () => {
      res.trunkGeo.dispose();
      res.crownGeo.dispose();
      res.trunkMat.dispose();
      res.crownMat.dispose();
    },
    [res],
  );

  if (trees.length === 0) return null;
  return (
    <group name="procedural-trees">
      <instancedMesh ref={trunkRef} args={[res.trunkGeo, res.trunkMat, trees.length]} castShadow frustumCulled={false} />
      <instancedMesh ref={crownRef} args={[res.crownGeo, res.crownMat, trees.length]} castShadow receiveShadow frustumCulled={false} />
    </group>
  );
}
