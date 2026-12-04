import { useEffect, useMemo, useState } from 'react';
import { useGLTF, Html } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { BUILDINGS, ZONE_LABELS } from '../../data/buildings';
import { LANDMARKS } from '../../data/landmarks';
import { getPBRTextures } from '../../utils/pbrTextures';
import type { CameraMode, LayerVisibility, RouteResult } from '../../types/map';
import {
  RealisticCommercialBuilding,
  RealisticResidentialBuilding,
} from './RealisticBuildings';

const GLB_PATH = '/models/Saifee_Park_Blockout_v2.glb';
const GLB_SCALE = 5;

interface SaifeeParkGLBProps {
  layers: LayerVisibility;
  selectedId: string | null;
  cameraMode: CameraMode;
  activeRoute: RouteResult | null;
  onSelectPlace: (id: string) => void;
  onFocusPlace: (id: string) => void;
}

const ZONE_COLOR_MAP: Record<string, { color: string; opacity: number }> = {
  zone_BADRI_APPROX: { color: '#94b49f', opacity: 0.2 },
  zone_BURHANI_APPROX: { color: '#a79ec4', opacity: 0.2 },
  zone_EZZI_APPROX: { color: '#c49dae', opacity: 0.16 },
  zone_FATEMI_APPROX: { color: '#cbb985', opacity: 0.22 },
  zone_JAMALI_APPROX: { color: '#a3a8b0', opacity: 0.22 },
  zone_SAIFEE_APPROX: { color: '#8ea8c4', opacity: 0.2 },
  zone_ZAINEE_APPROX: { color: '#8ab4c9', opacity: 0.2 },
};

const BUILDING_PREFIXES = ['BADRI_', 'BURHANI_', 'FATEMI_', 'JAMALI_', 'SAIFEE_', 'ZAINEE_'];

function isBuildingNode(name: string): boolean {
  return BUILDING_PREFIXES.some((p) => name.startsWith(p));
}

export function SaifeeParkGLB({
  layers,
  selectedId,
  cameraMode,
  activeRoute,
  onSelectPlace,
  onFocusPlace,
}: SaifeeParkGLBProps) {
  const { scene } = useGLTF(GLB_PATH);
  const textures = useMemo(() => getPBRTextures(), []);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [hoverPos, setHoverPos] = useState<[number, number, number] | null>(null);

  const clonedScene = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const name = obj.name || '';

      if (name === 'Ground_Plane_100x77_APPROX') {
        obj.receiveShadow = true;
        obj.material = new THREE.MeshStandardMaterial({
          map: textures.concreteMap,
          color: '#cbc4b8',
          roughness: 0.94,
        });
      } else if (name.startsWith('road_surface_')) {
        obj.receiveShadow = true;
        obj.material = new THREE.MeshStandardMaterial({
          map: textures.asphaltMap,
          roughnessMap: textures.asphaltRoughness,
          color: '#4a4e54',
          roughness: 0.88,
        });
      } else if (name in ZONE_COLOR_MAP) {
        const cfg = ZONE_COLOR_MAP[name];
        obj.receiveShadow = true;
        obj.material = new THREE.MeshStandardMaterial({
          color: cfg.color,
          transparent: true,
          opacity: cfg.opacity,
          roughness: 0.95,
        });
      } else if (name.startsWith('OPEN_AREA_')) {
        obj.receiveShadow = true;
        obj.material = new THREE.MeshStandardMaterial({
          map: textures.concreteMap,
          color: '#d4cdc2',
          transparent: true,
          opacity: 0.45,
          roughness: 0.92,
        });
      } else if (name.startsWith('INT_')) {
        obj.receiveShadow = true;
        obj.material = new THREE.MeshStandardMaterial({
          map: textures.asphaltMap,
          color: '#43474d',
          roughness: 0.9,
        });
      } else if (
        isBuildingNode(name) ||
        name.startsWith('POINT_') ||
        name === 'LANDMARK_Saifee_Masjid_PROXY' ||
        name === 'LANDMARK_Al_Jamea_tus_Saifiyah_PROXY' ||
        name === 'LANDMARK_Saifee_Park_Gate' ||
        name.startsWith('label_')
      ) {
        // Replaced at exact GLB coordinates by detailed architectural components
        obj.visible = false;
      }
    });
    return clone;
  }, [scene, textures]);

  useEffect(() => {
    clonedScene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const name = obj.name || '';
      if (name.startsWith('road_surface_') || name.startsWith('INT_')) {
        obj.visible = layers.roads;
      } else if (name in ZONE_COLOR_MAP) {
        obj.visible = layers.areaLabels;
      }
    });
  }, [clonedScene, layers]);

  const handleSelect = (id: string, e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelectPlace(id);
  };

  const handleFocus = (id: string, e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onFocusPlace(id);
  };

  const handleHover = (id: string, e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHoveredId(id);
    setHoverPos([e.point.x, e.point.y + 8, e.point.z]);
  };

  const handleHoverOut = () => {
    setHoveredId(null);
    setHoverPos(null);
  };

  useEffect(() => {
    document.body.style.cursor = hoveredId ? 'pointer' : 'auto';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hoveredId]);

  const hoveredLabel = useMemo(() => {
    if (!hoveredId) return null;
    const lm = LANDMARKS.find((l) => l.id === hoveredId);
    if (lm) return { name: lm.name, zone: lm.zone };
    const b = BUILDINGS.find((bld) => bld.id === hoveredId);
    if (b) return { name: b.name, zone: b.zone };
    return null;
  }, [hoveredId]);

  const routeSegments = useMemo(() => {
    if (!activeRoute || activeRoute.points.length < 2) return [];
    const segs: { midX: number; midZ: number; length: number; angle: number; key: string }[] = [];
    for (let i = 0; i < activeRoute.points.length - 1; i++) {
      const a = activeRoute.points[i];
      const b = activeRoute.points[i + 1];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      segs.push({
        key: `route-seg-${i}`,
        midX: (a[0] + b[0]) / 2,
        midZ: (a[1] + b[1]) / 2,
        length: Math.hypot(dx, dz),
        angle: Math.atan2(dx, dz),
      });
    }
    return segs;
  }, [activeRoute]);

  return (
    <group name="saifee-park-glb-world">
      {/* Primary Blender GLB Ground, Zones & Roads (scaled 5x to meters) */}
      <primitive object={clonedScene} scale={[GLB_SCALE, GLB_SCALE, GLB_SCALE]} />

      {/* Realistic Residential Architecture at exact GLB Building Coordinates */}
      {layers.buildings &&
        BUILDINGS.map((b) => (
          <group
            key={b.id}
            onClick={(e) => handleSelect(b.id, e)}
            onDoubleClick={(e) => handleFocus(b.id, e)}
            onPointerOver={(e) => handleHover(b.id, e)}
            onPointerOut={handleHoverOut}
          >
            <RealisticResidentialBuilding
              building={b}
              isSelected={selectedId === b.id}
              detailed={b.id === 'FATEMI_Mubarak_PROXY' || b.id === 'ZAINEE_Al_Burhan' || b.id === 'JAMALI_Tashyeed'}
            />
          </group>
        ))}

      {/* Realistic Commercial Architecture at Ezzi POINT_* GLB Coordinates */}
      {layers.landmarks &&
        LANDMARKS.filter((lm) => lm.id.startsWith('POINT_') && lm.category === 'commercial').map(
          (lm) => (
            <group
              key={`shop-${lm.id}`}
              onClick={(e) => handleSelect(lm.id, e)}
              onDoubleClick={(e) => handleFocus(lm.id, e)}
              onPointerOver={(e) => handleHover(lm.id, e)}
              onPointerOut={handleHoverOut}
            >
              <RealisticCommercialBuilding
                id={lm.id}
                position={lm.position}
                isSelected={selectedId === lm.id}
                detailed={lm.id === 'POINT_Kohinoor_Bakery' || lm.id === 'POINT_Decent_Tailor'}
                signColor={lm.id === 'POINT_Kohinoor_Bakery' ? '#7c2d12' : '#1e3a5f'}
              />
              {cameraMode === 'aerial' && (
                <Html
                  position={[lm.position[0], 12.2, lm.position[2]]}
                  center
                  distanceFactor={135}
                  zIndexRange={[5, 0]}
                >
                  <div
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap shadow pointer-events-none ${
                      selectedId === lm.id
                        ? 'bg-sky-600 text-white ring-2 ring-white'
                        : 'bg-slate-900/80 text-amber-200 border border-amber-500/40'
                    }`}
                  >
                    {lm.name}
                  </div>
                </Html>
              )}
            </group>
          ),
        )}

      {/* Active Route Ribbon */}
      {layers.routes && activeRoute && (
        <group name="active-route-ribbon">
          {routeSegments.map((seg) => (
            <group key={seg.key} position={[seg.midX, 0.95, seg.midZ]} rotation={[0, seg.angle, 0]}>
              <mesh>
                <boxGeometry args={[1.6, 0.08, seg.length + 0.6]} />
                <meshStandardMaterial
                  color="#0ea5e9"
                  emissive="#0284c7"
                  emissiveIntensity={0.55}
                  roughness={0.35}
                />
              </mesh>
            </group>
          ))}
          {activeRoute.points.map((pt, idx) => (
            <mesh key={`node-dot-${idx}`} position={[pt[0], 1.0, pt[1]]}>
              <cylinderGeometry args={[1.0, 1.0, 0.12, 16]} />
              <meshStandardMaterial
                color={
                  idx === 0
                    ? '#22c55e'
                    : idx === activeRoute.points.length - 1
                      ? '#ef4444'
                      : '#38bdf8'
                }
                emissive={
                  idx === 0
                    ? '#16a34a'
                    : idx === activeRoute.points.length - 1
                      ? '#dc2626'
                      : '#0284c7'
                }
                emissiveIntensity={0.6}
              />
            </mesh>
          ))}
        </group>
      )}

      {/* Subtle Zone Badges in Aerial Mode */}
      {layers.areaLabels &&
        cameraMode === 'aerial' &&
        ZONE_LABELS.map((zone) => (
          <Html
            key={zone.id}
            position={zone.position}
            center
            distanceFactor={200}
            zIndexRange={[8, 0]}
          >
            <div
              style={{ backgroundColor: zone.bgColor, color: zone.color }}
              className="px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider shadow-md border border-white/25 whitespace-nowrap pointer-events-none opacity-90"
            >
              {zone.name}
            </div>
          </Html>
        ))}

      {/* Hover Tooltip */}
      {hoveredLabel && hoverPos && cameraMode === 'aerial' && (
        <Html position={hoverPos} center zIndexRange={[20, 0]}>
          <div className="px-2.5 py-1 rounded-lg bg-slate-950/90 text-white border border-sky-400/50 text-xs font-semibold whitespace-nowrap shadow-xl pointer-events-none">
            {hoveredLabel.name}{' '}
            <span className="text-[10px] uppercase text-sky-300 ml-1">{hoveredLabel.zone}</span>
          </div>
        </Html>
      )}
    </group>
  );
}

useGLTF.preload(GLB_PATH);
