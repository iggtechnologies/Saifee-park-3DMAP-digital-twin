import * as THREE from 'three';
import { getPBRTextures } from './pbrTextures';

export interface GroundTextureSet {
  asphalt: THREE.Texture;
  asphaltRough: THREE.Texture;
  concrete: THREE.Texture;
  soil: THREE.Texture;
  grass: THREE.Texture;
  wall: THREE.Texture;
}

let cache: GroundTextureSet | null = null;

function rng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function noiseTex(size: number, base: string, speck: (r: () => number) => string, count: number, seed: number, dot: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d')!;
  x.fillStyle = base;
  x.fillRect(0, 0, size, size);
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    x.fillStyle = speck(r);
    x.fillRect(r() * size, r() * size, 1 + r() * dot, 1 + r() * dot);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Tiling textures for the procedural ground. UVs are world metres, so repeat = 1 / tile size in metres. */
export function getGroundTextures(): GroundTextureSet {
  if (cache) return cache;
  const p = getPBRTextures();
  const tile = (src: THREE.Texture, metres: number): THREE.Texture => {
    const t = src.clone();
    t.repeat.set(1 / metres, 1 / metres);
    t.needsUpdate = true;
    return t;
  };

  const soil = noiseTex(256, '#9f9684', (r) => {
    const v = 85 + r() * 70;
    return `rgba(${v + 40},${v + 30},${v + 8},0.35)`;
  }, 5200, 11, 3);
  soil.repeat.set(1 / 6, 1 / 6);

  const grass = noiseTex(256, '#4f6b34', (r) => {
    const g = 80 + r() * 70;
    return `rgba(${g * 0.55},${g},${g * 0.32},0.4)`;
  }, 6500, 12, 2.5);
  grass.repeat.set(1 / 5, 1 / 5);

  const wall = noiseTex(128, '#c9c1b3', (r) => {
    const v = 150 + r() * 70;
    return `rgba(${v},${v - 6},${v - 18},0.22)`;
  }, 1500, 13, 3);
  wall.repeat.set(1 / 2, 1 / 2);

  cache = {
    asphalt: tile(p.asphaltMap, 5),
    asphaltRough: tile(p.asphaltRoughness, 5),
    concrete: tile(p.concreteMap, 3),
    soil,
    grass,
    wall,
  };
  return cache;
}
