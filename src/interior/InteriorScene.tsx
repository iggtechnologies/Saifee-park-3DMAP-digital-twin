import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, PointerLockControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { InteriorRoom } from './types';
import { DomLabel } from '../components/world/DomLabel';
import {
  getMadresaFloorY,
  INTERIOR_EYE_HEIGHT_FT,
  INTERIOR_WALK_SPEED_FT,
  resolveMadresaCollision,
} from './madresaCollision';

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

function Model({
  url,
  onLoaded,
  onError,
}: {
  url: string;
  onLoaded: (size: [number, number, number], center: THREE.Vector3, matrix: THREE.Matrix4) => void;
  onError: (m: string) => void;
}) {
  const { gl } = useThree();
  const gltf = useGLTF(url, false, false, (loader) => {
    loader.manager.onError = () => onError('The 3D model file could not be loaded.');
  });
  const scene = useMemo(() => gltf.scene.clone(true), [gltf.scene]);

  useEffect(() => {
    const box = new THREE.Box3().setFromObject(scene);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    scene.updateMatrixWorld(true);
    const maxAniso = Math.min(16, gl.capabilities.getMaxAnisotropy());
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = true;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const rawMat of mats) {
        if (!rawMat) continue;
        const mat = rawMat as THREE.MeshStandardMaterial;
        mat.side = THREE.DoubleSide;
        if (mat.map) {
          mat.map.anisotropy = maxAniso;
          mat.map.colorSpace = THREE.SRGBColorSpace;
          mat.map.needsUpdate = true;
        }
        // Unlit materials (e.g. KHR_materials_unlit photogrammetry scans) hold final baked colors.
        if (rawMat.type === 'MeshBasicMaterial') {
          rawMat.toneMapped = false;
        }
        rawMat.needsUpdate = true;
      }
    });
    onLoaded([size.x, size.y, size.z], center, scene.matrixWorld.clone());
  }, [scene, onLoaded, gl]);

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

function InteriorFirstPersonRig({
  home,
  modelMatrix,
  spawn,
  move,
  lookRef,
  onPositionChange,
}: {
  home: { center: THREE.Vector3; size: number; min: THREE.Vector3; max: THREE.Vector3 } | null;
  modelMatrix: THREE.Matrix4 | null;
  spawn: { position: [number, number, number]; yaw: number } | null;
  move: { x: number; y: number };
  lookRef: { current: { x: number; y: number } };
  onPositionChange?: (x: number, z: number, headingDeg: number) => void;
}) {
  const { camera } = useThree();
  const keys = useRef(new Set<string>());
  const velocity = useRef(new THREE.Vector3());
  const forward = useRef(new THREE.Vector3());
  const right = useRef(new THREE.Vector3());
  const dirScratch = useRef(new THREE.Vector3());
  const up = useRef(new THREE.Vector3(0, 1, 0));
  const lastReport = useRef({ time: 0, x: 0, z: 0, heading: -1 });

  useEffect(() => {
    if (!home || !modelMatrix || !spawn) return;
    const raw = new THREE.Vector3(...spawn.position).applyMatrix4(modelMatrix);
    const [sx, sz] = resolveMadresaCollision(raw.x, raw.z);
    const floorY = getMadresaFloorY(sx, sz);
    camera.position.set(sx, floorY + INTERIOR_EYE_HEIGHT_FT, sz);
    // Planner yaw defines forward = [sin(yaw), cos(yaw)]; Three.js camera forward at yaw=0 is [0, 0, -1].
    camera.rotation.set(THREE.MathUtils.degToRad(-2), spawn.yaw + Math.PI, 0, 'YXZ');
    velocity.current.set(0, 0, 0);
    const deg = (THREE.MathUtils.radToDeg(Math.atan2(Math.sin(spawn.yaw), -Math.cos(spawn.yaw))) + 360) % 360;
    onPositionChange?.(sx, sz, deg);
  }, [camera, home, modelMatrix, spawn, onPositionChange]);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return;
      keys.current.add(event.code);
    };
    const upKey = (event: KeyboardEvent) => keys.current.delete(event.code);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', upKey);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', upKey);
    };
  }, []);

  /* eslint-disable react-hooks/immutability -- Three.js camera updates are intentionally imperative in R3F's render loop. */
  useFrame((state, delta) => {
    if (!home) return;
    const dt = Math.min(delta, 0.05);
    camera.rotation.y -= lookRef.current.x * 0.0035;
    camera.rotation.x = THREE.MathUtils.clamp(camera.rotation.x - lookRef.current.y * 0.0035, -1.25, 1.25);
    lookRef.current.x = 0;
    lookRef.current.y = 0;

    camera.getWorldDirection(forward.current);
    forward.current.y = 0;
    if (forward.current.lengthSq() > 1e-6) forward.current.normalize();
    right.current.crossVectors(forward.current, up.current).normalize();

    const direction = dirScratch.current.set(0, 0, 0);
    if (keys.current.has('KeyW') || keys.current.has('ArrowUp')) direction.add(forward.current);
    if (keys.current.has('KeyS') || keys.current.has('ArrowDown')) direction.sub(forward.current);
    if (keys.current.has('KeyD') || keys.current.has('ArrowRight')) direction.add(right.current);
    if (keys.current.has('KeyA') || keys.current.has('ArrowLeft')) direction.sub(right.current);
    direction.addScaledVector(forward.current, -move.y);
    direction.addScaledVector(right.current, move.x);

    const isSprinting = keys.current.has('ShiftLeft') || keys.current.has('ShiftRight');
    const speed = isSprinting ? INTERIOR_WALK_SPEED_FT * 1.55 : INTERIOR_WALK_SPEED_FT;
    if (direction.lengthSq() > 0) direction.normalize().multiplyScalar(speed);

    const damping = 1 - Math.exp(-10 * dt);
    velocity.current.x = THREE.MathUtils.lerp(velocity.current.x, direction.x, damping);
    velocity.current.z = THREE.MathUtils.lerp(velocity.current.z, direction.z, damping);

    const nextX = camera.position.x + velocity.current.x * dt;
    const nextZ = camera.position.z + velocity.current.z * dt;
    const [resolvedX, resolvedZ] = resolveMadresaCollision(nextX, nextZ);
    const targetEyeY = getMadresaFloorY(resolvedX, resolvedZ) + INTERIOR_EYE_HEIGHT_FT;
    const smoothY = THREE.MathUtils.lerp(camera.position.y, targetEyeY, 1 - Math.exp(-12 * dt));
    camera.position.set(resolvedX, smoothY, resolvedZ);

    const now = state.clock.elapsedTime;
    const headingDeg = (THREE.MathUtils.radToDeg(Math.atan2(forward.current.x, -forward.current.z)) + 360) % 360;
    const moved = Math.hypot(resolvedX - lastReport.current.x, resolvedZ - lastReport.current.z) > 0.6;
    const turned = Math.abs(((headingDeg - lastReport.current.heading + 540) % 360) - 180) > 4;
    if ((moved || turned) && now - lastReport.current.time > 0.25) {
      lastReport.current = { time: now, x: resolvedX, z: resolvedZ, heading: headingDeg };
      onPositionChange?.(resolvedX, resolvedZ, headingDeg);
    }
  });
  /* eslint-enable react-hooks/immutability */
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
  labelCoordinateSpace?: 'world' | 'model';
  navigationMode?: 'orbit' | 'first-person';
  onPointerLockChange?: (locked: boolean) => void;
  touchMove?: { x: number; y: number };
  touchLookRef?: { current: { x: number; y: number } };
  initialView?: { position: [number, number, number]; yaw: number } | null;
  onPositionChange?: (x: number, z: number, headingDeg: number) => void;
}

export default function InteriorScene({
  modelUrl,
  rooms,
  showLabels,
  focus,
  onSelectRoom,
  onLoaded,
  onError,
  labelCoordinateSpace = 'world',
  navigationMode = 'orbit',
  onPointerLockChange,
  touchMove = { x: 0, y: 0 },
  touchLookRef = { current: { x: 0, y: 0 } },
  initialView = null,
  onPositionChange,
}: InteriorSceneProps) {
  const [home, setHome] = useState<{ center: THREE.Vector3; size: number; min: THREE.Vector3; max: THREE.Vector3 } | null>(null);
  const [modelMatrix, setModelMatrix] = useState<THREE.Matrix4 | null>(null);
  const pinRes = useMemo(
    () => ({
      geom: new THREE.SphereGeometry(0.16, 16, 16),
      mat: new THREE.MeshBasicMaterial({ color: '#38bdf8' }),
    }),
    [],
  );
  useEffect(() => () => { pinRes.geom.dispose(); pinRes.mat.dispose(); }, [pinRes]);

  const handleLoaded = useMemo(
    () => (size: [number, number, number], center: THREE.Vector3, matrix: THREE.Matrix4) => {
      const s = Math.max(...size);
      const box = new THREE.Box3();
      box.setFromCenterAndSize(center, new THREE.Vector3(...size));
      setHome({ center, size: s, min: box.min.clone(), max: box.max.clone() });
      setModelMatrix(matrix);
      onLoaded({ size });
    },
    [onLoaded, setHome],
  );

  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ fov: navigationMode === 'first-person' ? 62 : 55, near: navigationMode === 'first-person' ? 0.25 : 0.05, far: 600, position: [6, 5, 8] }}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping }}
      className="w-full h-full block"
    >
      <color attach="background" args={['#181b20']} />
      <ambientLight intensity={0.8} />
      <hemisphereLight args={['#fffdf8', '#5c5852', 0.75]} />
      <directionalLight position={[12, 24, 8]} intensity={1.15} />
      <Suspense fallback={null}>
        <Model url={modelUrl} onLoaded={handleLoaded} onError={onError} />
      </Suspense>
      {showLabels &&
        rooms
          .filter((r) => r.position)
          .map((r) => {
            const position = new THREE.Vector3(...(r.position as [number, number, number]));
            if (labelCoordinateSpace === 'model' && modelMatrix) position.applyMatrix4(modelMatrix);
            position.y += navigationMode === 'first-person' ? 6.4 : 1.15;
            return (
            <group key={r.id} position={position}>
              {navigationMode === 'orbit' && (
                <mesh
                  geometry={pinRes.geom}
                  material={pinRes.mat}
                  onClick={(e) => { e.stopPropagation(); onSelectRoom(r); }}
                />
              )}
              <DomLabel
                position={[position.x, position.y, position.z]}
                text={r.name}
                className="rounded-md border border-[#d6b970]/65 bg-[#162820]/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#faf6ee] shadow-md backdrop-blur-sm"
                distanceFactor={navigationMode === 'first-person' ? 14 : 0.9}
              />
            </group>
            );
          })}
      {navigationMode === 'orbit' ? (
        <>
          <OrbitControls makeDefault enableDamping dampingFactor={0.1} minDistance={0.6} maxDistance={Math.max(60, (home?.size ?? 0) * 3)} maxPolarAngle={Math.PI * 0.95} />
          <CameraRig focus={focus} home={home} />
        </>
      ) : (
        <>
          <PointerLockControls
            makeDefault
            onLock={() => onPointerLockChange?.(true)}
            onUnlock={() => onPointerLockChange?.(false)}
          />
          <InteriorFirstPersonRig
            home={home}
            modelMatrix={modelMatrix}
            spawn={initialView}
            move={touchMove}
            lookRef={touchLookRef}
            onPositionChange={onPositionChange}
          />
        </>
      )}
    </Canvas>
  );
}
