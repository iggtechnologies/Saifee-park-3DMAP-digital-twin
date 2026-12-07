import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';

export interface AerialCameraCommand {
  id: number;
  position: [number, number, number];
  target: [number, number, number];
}

interface AerialCameraProps {
  enabled: boolean;
  command: AerialCameraCommand | null;
  zoomDeltaSignal: { id: number; factor: number } | null;
  onHeadingChange: (headingDeg: number) => void;
  onZoomOutToGeo?: (state: { targetX: number; targetZ: number; bearingDeg: number; pitchDeg: number }) => void;
}

export function AerialCamera({
  enabled,
  command,
  zoomDeltaSignal,
  onHeadingChange,
  onZoomOutToGeo,
}: AerialCameraProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();
  const animRef = useRef<{
    active: boolean;
    goalPos: THREE.Vector3;
    goalTarget: THREE.Vector3;
  }>({
    active: false,
    goalPos: new THREE.Vector3(0, 175, 195),
    goalTarget: new THREE.Vector3(0, 0, 0),
  });
  const lastHeadingRef = useRef(0);
  const dirVecRef = useRef(new THREE.Vector3());
  const offsetVecRef = useRef(new THREE.Vector3());
  const geoTriggeredRef = useRef(false);

  useEffect(() => {
    if (!enabled || !command) return;
    geoTriggeredRef.current = false;
    animRef.current.goalPos.set(...command.position);
    animRef.current.goalTarget.set(...command.target);
    animRef.current.active = true;
  }, [enabled, command]);

  useEffect(() => {
    if (!enabled || !zoomDeltaSignal || !controlsRef.current) return;
    const ctrl = controlsRef.current;
    const offset = offsetVecRef.current.copy(camera.position).sub(ctrl.target);
    const newLen = THREE.MathUtils.clamp(offset.length() * zoomDeltaSignal.factor, 18, 750);
    offset.setLength(newLen);
    animRef.current.goalPos.copy(ctrl.target).add(offset);
    animRef.current.goalTarget.copy(ctrl.target);
    animRef.current.active = true;
  }, [enabled, zoomDeltaSignal, camera]);

  useFrame((_, delta) => {
    if (!enabled || !controlsRef.current) return;
    const ctrl = controlsRef.current;

    if (animRef.current.active) {
      const t = 1 - Math.exp(-5.5 * delta);
      camera.position.lerp(animRef.current.goalPos, t);
      ctrl.target.lerp(animRef.current.goalTarget, t);
      if (
        camera.position.distanceTo(animRef.current.goalPos) < 0.35 &&
        ctrl.target.distanceTo(animRef.current.goalTarget) < 0.35
      ) {
        animRef.current.active = false;
      }
    }

    ctrl.update();

    // Clamp pan target within the Marol / Saifee Park OSM bounds
    ctrl.target.x = THREE.MathUtils.clamp(ctrl.target.x, -800, 800);
    ctrl.target.z = THREE.MathUtils.clamp(ctrl.target.z, -800, 800);
    ctrl.target.y = THREE.MathUtils.clamp(ctrl.target.y, 0, 80);

    // Calculate compass heading (0 = North / -Z)
    const dir = dirVecRef.current;
    camera.getWorldDirection(dir);
    const headingRad = Math.atan2(dir.x, -dir.z);
    const headingDeg = (THREE.MathUtils.radToDeg(headingRad) + 360) % 360;
    if (Math.abs(headingDeg - lastHeadingRef.current) > 1.5) {
      lastHeadingRef.current = headingDeg;
      onHeadingChange(headingDeg);
    }

    // Smoothly hand off to Neighbourhood Satellite View when zooming out past 350m
    if (onZoomOutToGeo && !animRef.current.active) {
      const dist = camera.position.distanceTo(ctrl.target);
      if (dist > 350 && !geoTriggeredRef.current) {
        geoTriggeredRef.current = true;
        const pitchRad = Math.acos(THREE.MathUtils.clamp((camera.position.y - ctrl.target.y) / Math.max(dist, 1), -1, 1));
        const pitchDeg = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(pitchRad), 0, 60);
        onZoomOutToGeo({
          targetX: ctrl.target.x,
          targetZ: ctrl.target.z,
          bearingDeg: headingDeg,
          pitchDeg,
        });
      } else if (dist < 320) {
        geoTriggeredRef.current = false;
      }
    }
  });

  if (!enabled) return null;

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={18}
      maxDistance={750}
      maxPolarAngle={Math.PI * 0.46}
      minPolarAngle={0.12}
      onStart={() => {
        animRef.current.active = false;
      }}
    />
  );
}
