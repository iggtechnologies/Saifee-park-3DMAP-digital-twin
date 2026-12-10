import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

interface DomLabelProps {
  position: [number, number, number];
  text: string;
  /** Optional second, smaller run of text (rendered in a span with `subClassName`). */
  sub?: string;
  className: string;
  subClassName?: string;
  /** Same meaning as drei <Html distanceFactor>: label scales with 1/distance. */
  distanceFactor?: number;
}

const tmp = new THREE.Vector3();

/**
 * Screen-space text label made of plain DOM nodes (no React root).
 * drei's <Html> creates a React root per label and unmounts it inside renders, which produced
 * "Attempted to synchronously unmount a root while React was already rendering" floods.
 */
export function DomLabel({ position, text, sub, className, subClassName, distanceFactor }: DomLabelProps) {
  const { camera, gl } = useThree();
  const outer = useRef<HTMLDivElement | null>(null);
  const inner = useRef<HTMLDivElement | null>(null);
  const world = useRef(new THREE.Vector3(...position));

  useEffect(() => {
    world.current.set(position[0], position[1], position[2]);
  }, [position]);

  useEffect(() => {
    const parent = gl.domElement.parentElement;
    if (!parent) return;
    const o = document.createElement('div');
    o.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;will-change:transform;display:none;';
    const i = document.createElement('div');
    i.style.cssText = 'transform-origin:50% 50%;';
    o.appendChild(i);
    parent.appendChild(o);
    outer.current = o;
    inner.current = i;
    return () => {
      o.remove();
      outer.current = null;
      inner.current = null;
    };
  }, [gl]);

  useEffect(() => {
    const i = inner.current;
    if (!i) return;
    i.className = className;
    i.textContent = text;
    if (sub) {
      const s = document.createElement('span');
      s.className = subClassName ?? '';
      s.textContent = sub;
      i.appendChild(s);
    }
  }, [text, sub, className, subClassName]);

  useFrame(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    tmp.copy(world.current).project(camera);
    if (tmp.z > 1 || tmp.z < -1) {
      o.style.display = 'none';
      return;
    }
    const w = gl.domElement.clientWidth;
    const h = gl.domElement.clientHeight;
    const x = (tmp.x * 0.5 + 0.5) * w;
    const y = (-tmp.y * 0.5 + 0.5) * h;
    let scale = 1;
    if (distanceFactor !== undefined && camera instanceof THREE.PerspectiveCamera) {
      const dist = camera.position.distanceTo(world.current);
      scale = distanceFactor / (2 * Math.tan((camera.fov * Math.PI) / 360) * Math.max(dist, 1));
    }
    o.style.display = 'block';
    o.style.zIndex = String(Math.max(1, Math.min(19, Math.round(10 - tmp.z * 9))));
    o.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%)`;
    i.style.transform = `scale(${scale})`;
  });

  return null;
}
