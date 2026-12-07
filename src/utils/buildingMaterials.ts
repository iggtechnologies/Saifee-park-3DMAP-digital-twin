import * as THREE from 'three';
import type { Archetype } from './buildingArchetype';
import {
  paintApartment, paintCommercial, paintInstitutional, paintLowrise, paintShopfront,
} from './facadePainters';
import type { FacadeTex } from './facadeDraw';
import { getGroundTextures } from './groundTextures';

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
