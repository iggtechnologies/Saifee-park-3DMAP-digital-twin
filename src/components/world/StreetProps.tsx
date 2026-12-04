import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CarInst, LightInst } from '../../utils/streetProps';

function tinted(g: THREE.BufferGeometry, r: number, gr: number, b: number): THREE.BufferGeometry {
  const n = g.getAttribute('position').count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = r; c[i * 3 + 1] = gr; c[i * 3 + 2] = b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

function carGeometry(): THREE.BufferGeometry {
  const body = new THREE.BoxGeometry(1.72, 0.62, 3.9); body.translate(0, 0.62, 0);
  const cabin = new THREE.BoxGeometry(1.5, 0.55, 2.0); cabin.translate(0, 1.2, -0.2);
  const parts = [tinted(body, 1, 1, 1), tinted(cabin, 0.12, 0.14, 0.17)];
  for (const [x, z] of [[-0.86, 1.2], [0.86, 1.2], [-0.86, -1.2], [0.86, -1.2]]) {
    const w = new THREE.CylinderGeometry(0.31, 0.31, 0.22, 10); w.rotateZ(Math.PI / 2); w.translate(x, 0.31, z);
    parts.push(tinted(w, 0.05, 0.05, 0.05));
  }
  return mergeGeometries(parts)!;
}

function lightGeometry(): THREE.BufferGeometry {
  const pole = new THREE.CylinderGeometry(0.07, 0.12, 7.4, 8); pole.translate(0, 3.7, 0);
  const arm = new THREE.BoxGeometry(0.1, 0.1, 1.9); arm.translate(0, 7.35, 0.9);
  const lamp = new THREE.BoxGeometry(0.4, 0.1, 0.8); lamp.translate(0, 7.28, 1.7);
  return mergeGeometries([tinted(pole, 0.32, 0.33, 0.35), tinted(arm, 0.32, 0.33, 0.35), tinted(lamp, 1, 0.94, 0.75)])!;
}

const CAR_PALETTE = ['#f2f2f0', '#c9ccd0', '#2a2e35', '#8a1f1f', '#2f4f7a', '#d8d3c4', '#5b6168', '#e9e6df'];

export function StreetProps({ lights, cars, showCars, showLights }: {
  lights: LightInst[]; cars: CarInst[]; showCars: boolean; showLights: boolean;
}) {
  const lRef = useRef<THREE.InstancedMesh>(null);
  const cRef = useRef<THREE.InstancedMesh>(null);
  const res = useMemo(() => ({
    lg: lightGeometry(), cg: carGeometry(),
    lm: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.45 }),
    cm: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.35 }),
  }), []);

  useLayoutEffect(() => {
    const m = new THREE.Object3D();
    const col = new THREE.Color();
    if (lRef.current) {
      lights.forEach((l, i) => { m.position.set(l.x, 0.18, l.z); m.rotation.set(0, l.rot, 0); m.scale.setScalar(1); m.updateMatrix(); lRef.current!.setMatrixAt(i, m.matrix); });
      lRef.current.instanceMatrix.needsUpdate = true;
    }
    if (cRef.current) {
      cars.forEach((c, i) => {
        m.position.set(c.x, 0.07, c.z); m.rotation.set(0, c.rot, 0); m.scale.setScalar(1); m.updateMatrix();
        cRef.current!.setMatrixAt(i, m.matrix);
        cRef.current!.setColorAt(i, col.set(CAR_PALETTE[Math.floor(c.tone * CAR_PALETTE.length) % CAR_PALETTE.length]));
      });
      cRef.current.instanceMatrix.needsUpdate = true;
      if (cRef.current.instanceColor) cRef.current.instanceColor.needsUpdate = true;
    }
  }, [lights, cars]);

  useEffect(() => () => { res.lg.dispose(); res.cg.dispose(); res.lm.dispose(); res.cm.dispose(); }, [res]);

  return (
    <group name="street-props">
      {showLights && lights.length > 0 && <instancedMesh ref={lRef} args={[res.lg, res.lm, lights.length]} castShadow frustumCulled={false} />}
      {showCars && cars.length > 0 && <instancedMesh ref={cRef} args={[res.cg, res.cm, cars.length]} castShadow frustumCulled={false} />}
    </group>
  );
}
