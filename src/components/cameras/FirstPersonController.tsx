import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { PointerLockControls } from '@react-three/drei';
import * as THREE from 'three';
import { LANDMARKS } from '../../data/landmarks';
import type { Landmark } from '../../types/map';
import { resolvePlayerCollision } from '../../utils/collision';

const EYE_HEIGHT = 1.75;
const WALK_SPEED = 7.5;
const SPRINT_SPEED = 14.5;
const JUMP_VELOCITY = 5.4;
const GRAVITY = -16.0;

interface FirstPersonControllerProps {
  enabled: boolean;
  paused?: boolean;
  landmarks?: Landmark[];
  spawnPosition: [number, number, number];
  spawnHeadingDeg: number;
  spawnSignal: number;
  isPointerLocked: boolean;
  onPointerLockChange: (locked: boolean) => void;
  onPlayerMove: (x: number, z: number, headingDeg: number) => void;
  onNearbyLandmarkChange: (landmark: Landmark | null) => void;
  onInteractLandmark: (landmark: Landmark) => void;
  touchMove: { x: number; y: number };
  touchLookRef: { current: { x: number; y: number } };
}

export function FirstPersonController({
  enabled,
  paused = false,
  landmarks = LANDMARKS,
  spawnPosition,
  spawnHeadingDeg,
  spawnSignal,
  isPointerLocked,
  onPointerLockChange,
  onPlayerMove,
  onNearbyLandmarkChange,
  onInteractLandmark,
  touchMove,
  touchLookRef,
}: FirstPersonControllerProps) {
  const { camera } = useThree();
  const keysRef = useRef<Set<string>>(new Set());
  const velocityRef = useRef(new THREE.Vector3());
  const verticalVelRef = useRef(0);
  const isGroundedRef = useRef(true);
  const lastReportRef = useRef({ x: 0, z: 0, heading: 0, time: 0 });
  const nearbyRef = useRef<Landmark | null>(null);
  const forwardRef = useRef(new THREE.Vector3());
  const rightRef = useRef(new THREE.Vector3());
  const moveDirRef = useRef(new THREE.Vector3());
  const upRef = useRef(new THREE.Vector3(0, 1, 0));
  const isTouchDevice = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;

  // Set spawn position when entering first-person or teleporting to a starting point
  useEffect(() => {
    if (!enabled) return;
    const [sx, , sz] = spawnPosition;
    const [safeX, safeZ] = resolvePlayerCollision(sx, sz);
    camera.position.set(safeX, EYE_HEIGHT, safeZ);
    camera.rotation.set(0, -THREE.MathUtils.degToRad(spawnHeadingDeg), 0, 'YXZ');
    velocityRef.current.set(0, 0, 0);
    verticalVelRef.current = 0;
    isGroundedRef.current = true;
    onPlayerMove(safeX, safeZ, spawnHeadingDeg);
  }, [enabled, spawnSignal, spawnPosition, spawnHeadingDeg, camera, onPlayerMove]);

  useEffect(() => {
    if (!enabled || paused) {
      keysRef.current.clear();
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      keysRef.current.add(e.code);
      if (e.code === 'Space' && isGroundedRef.current && isPointerLocked) {
        verticalVelRef.current = JUMP_VELOCITY;
        isGroundedRef.current = false;
      }
      if (e.code === 'KeyE' && nearbyRef.current) {
        onInteractLandmark(nearbyRef.current);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [enabled, paused, isPointerLocked, onInteractLandmark]);

  useFrame((state, delta) => {
    if (!enabled || paused) return;
    const dt = Math.min(delta, 0.05);

    camera.rotation.y -= touchLookRef.current.x * 0.004;
    camera.rotation.x = THREE.MathUtils.clamp(camera.rotation.x - touchLookRef.current.y * 0.004, -1.35, 1.35);
    touchLookRef.current.x = 0;
    touchLookRef.current.y = 0;

    // Horizontal movement vectors from camera yaw (reusing refs to avoid per-frame allocations)
    const forward = forwardRef.current;
    camera.getWorldDirection(forward);
    forward.y = 0;
    if (forward.lengthSq() > 1e-6) forward.normalize();

    const right = rightRef.current.crossVectors(forward, upRef.current).normalize();

    const moveDir = moveDirRef.current.set(0, 0, 0);
    const keys = keysRef.current;

    if (isPointerLocked || isTouchDevice) {
      if (keys.has('KeyW') || keys.has('ArrowUp')) moveDir.add(forward);
      if (keys.has('KeyS') || keys.has('ArrowDown')) moveDir.sub(forward);
      if (keys.has('KeyD') || keys.has('ArrowRight')) moveDir.add(right);
      if (keys.has('KeyA') || keys.has('ArrowLeft')) moveDir.sub(right);
      moveDir.addScaledVector(forward, -touchMove.y);
      moveDir.addScaledVector(right, touchMove.x);
    }

    const isSprinting = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const targetSpeed = isSprinting ? SPRINT_SPEED : WALK_SPEED;

    if (moveDir.lengthSq() > 0) {
      moveDir.normalize().multiplyScalar(targetSpeed);
    }

    // Smooth acceleration/deceleration
    const damping = 1 - Math.exp(-12 * dt);
    velocityRef.current.x = THREE.MathUtils.lerp(velocityRef.current.x, moveDir.x, damping);
    velocityRef.current.z = THREE.MathUtils.lerp(velocityRef.current.z, moveDir.z, damping);

    const nextX = camera.position.x + velocityRef.current.x * dt;
    const nextZ = camera.position.z + velocityRef.current.z * dt;
    const [resolvedX, resolvedZ] = resolvePlayerCollision(nextX, nextZ);

    // Vertical jump & gravity
    let nextY = camera.position.y;
    if (!isGroundedRef.current || verticalVelRef.current !== 0) {
      verticalVelRef.current += GRAVITY * dt;
      nextY += verticalVelRef.current * dt;
      if (nextY <= EYE_HEIGHT) {
        nextY = EYE_HEIGHT;
        verticalVelRef.current = 0;
        isGroundedRef.current = true;
      }
    } else {
      nextY = EYE_HEIGHT;
    }

    camera.position.set(resolvedX, nextY, resolvedZ);

    // Report player position & heading to minimap + check nearby landmarks
    const now = state.clock.elapsedTime;
    const headingDeg =
      (THREE.MathUtils.radToDeg(Math.atan2(forward.x, -forward.z)) + 360) % 360;

    const moved =
      Math.hypot(resolvedX - lastReportRef.current.x, resolvedZ - lastReportRef.current.z) > 0.5;
    const turned =
      Math.abs((((headingDeg - lastReportRef.current.heading + 540) % 360) - 180)) > 2.5;
    if (
      (moved && now - lastReportRef.current.time > 0.16) ||
      (turned && now - lastReportRef.current.time > 0.08)
    ) {
      lastReportRef.current = { x: resolvedX, z: resolvedZ, heading: headingDeg, time: now };
      onPlayerMove(resolvedX, resolvedZ, headingDeg);

      // Proximity landmark check
      let closest: Landmark | null = null;
      let closestDist = Infinity;
      for (const lm of landmarks) {
        const d = Math.hypot(resolvedX - lm.position[0], resolvedZ - lm.position[2]);
        if (d <= lm.interactionRadius && d < closestDist) {
          closestDist = d;
          closest = lm;
        }
      }
      if (closest?.id !== nearbyRef.current?.id) {
        nearbyRef.current = closest;
        onNearbyLandmarkChange(closest);
      }
    }
  });

  if (!enabled) return null;

  return (
    !isTouchDevice ? <PointerLockControls
      onLock={() => onPointerLockChange(true)}
      onUnlock={() => onPointerLockChange(false)}
    /> : null
  );
}
