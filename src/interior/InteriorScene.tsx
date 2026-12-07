import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { InteriorRoom } from './types';
import { DomLabel } from '../components/world/DomLabel';

export interface FocusRequest {
  id: number;
  position: [number, number, number];
}

function disposeObject3D(root: THREE.Object3D): void {
  const textureKeys = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap'] as const;
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry?.dispose();
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat) continue;
      for (const key of textureKeys) {
        const tex = (mat as unknown as Record<string, THREE.Texture | undefined>)[key];
        tex?.dispose();
      }
      mat.dispose();
    }
  });
}

function Model({ url, onLoaded, onError }: { url: string; onLoaded: (size: [number, number, number], center: THREE.Vector3) => void; onError: (m: string) => void }) {
  const gltf = useGLTF(url, false, false, (loader) => {
    loader.manager.onError = () => onError('The 3D model file could not be loaded.');
  });
  const scene = useMemo(() => gltf.scene.clone(true), [gltf.scene]);

  useEffect(() => {
    const box = new THREE.Box3().setFromObject(scene);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
        const mat = m.material as THREE.MeshStandardMaterial;
        if (mat) mat.side = THREE.DoubleSide;
      }
    });
    onLoaded([size.x, size.y, size.z], center);
  }, [scene, onLoaded]);

  useEffect(
    () => () => {
      disposeObject3D(scene);
      useGLTF.clear(url);
    },
    [scene, url],
  );
  return <primitive object={scene} />;
}

/** Moves the camera to a requested room, keeping the viewing direction; slides smoothly. */
function CameraRig({ focus, home }: { focus: FocusRequest | null; home: { center: THREE.Vector3; size: number } | null }) {
  const { camera } = useThree();
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3; update: () => void } | null;
  const goal = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);

  useEffect(() => {
    if (!home) return;
    const d = Math.max(home.size * 0.9, 4);
    camera.position.set(home.center.x + d * 0.6, home.center.y + d * 0.7, home.center.z + d * 0.9);
    controls?.target.copy(home.center);
    controls?.update();
  }, [home, camera, controls]);

  useEffect(() => {
    if (!focus || !controls) return;
    const target = new THREE.Vector3(...focus.position);
    const eye = new THREE.Vector3(target.x + 1.6, Math.max(target.y, 1.4) + 0.6, target.z + 2.2);
    goal.current = { pos: eye, target };
  }, [focus, controls]);

  useFrame((_, dt) => {
    const g = goal.current;
    if (!g || !controls) return;
    const t = 1 - Math.exp(-5 * dt);
    camera.position.lerp(g.pos, t);
    controls.target.lerp(g.target, t);
    controls.update();
    if (camera.position.distanceTo(g.pos) < 0.05) goal.current = null;
  });
  return null;
}

export interface InteriorSceneProps {
  modelUrl: string;
  rooms: InteriorRoom[];
  showLabels: boolean;
  focus: FocusRequest | null;
  onSelectRoom: (room: InteriorRoom) => void;
  onLoaded: (info: { size: [number, number, number] }) => void;
  onError: (message: string) => void;
}

export default function InteriorScene({ modelUrl, rooms, showLabels, focus, onSelectRoom, onLoaded, onError }: InteriorSceneProps) {
  const [home, setHome] = useState<{ center: THREE.Vector3; size: number } | null>(null);
  const pinRes = useMemo(
    () => ({
      geom: new THREE.SphereGeometry(0.16, 16, 16),
      mat: new THREE.MeshBasicMaterial({ color: '#38bdf8' }),
    }),
    [],
  );
  useEffect(() => () => { pinRes.geom.dispose(); pinRes.mat.dispose(); }, [pinRes]);

  const handleLoaded = useMemo(
    () => (size: [number, number, number], center: THREE.Vector3) => {
      const s = Math.max(...size);
      setHome({ center, size: s });
      onLoaded({ size });
    },
    [onLoaded, setHome],
  );

  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ fov: 55, near: 0.05, far: 500, position: [6, 5, 8] }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
      className="w-full h-full block"
    >
      <color attach="background" args={['#1e2530']} />
      <ambientLight intensity={0.9} />
      <hemisphereLight args={['#ffffff', '#6b7280', 0.8]} />
      <directionalLight position={[6, 10, 4]} intensity={1.4} castShadow />
      <Suspense fallback={null}>
        <Model url={modelUrl} onLoaded={handleLoaded} onError={onError} />
      </Suspense>
      {showLabels &&
        rooms
          .filter((r) => r.position)
          .map((r) => (
            <group key={r.id} position={r.position as [number, number, number]}>
              <mesh
                geometry={pinRes.geom}
                material={pinRes.mat}
                onClick={(e) => { e.stopPropagation(); onSelectRoom(r); }}
              />
              <DomLabel
                position={[r.position![0], r.position![1] + 0.45, r.position![2]]}
                text={r.name}
                className="px-2 py-0.5 rounded-md bg-slate-900/90 text-sky-100 border border-sky-400/60 text-[11px] font-semibold whitespace-nowrap shadow"
              />
            </group>
          ))}
      <OrbitControls makeDefault enableDamping dampingFactor={0.1} minDistance={0.6} maxDistance={60} maxPolarAngle={Math.PI * 0.95} />
      <CameraRig focus={focus} home={home} />
    </Canvas>
  );
}
