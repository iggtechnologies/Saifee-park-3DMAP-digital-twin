import { useMemo } from 'react';
import * as THREE from 'three';
import { Html } from '@react-three/drei';
import { ROAD_EDGES, ROAD_NODES } from '../../data/roads';
import type { RouteResult } from '../../types/map';

interface GroundAndRoadsProps {
  showRoads: boolean;
  showRoutes: boolean;
  showAreaLabels: boolean;
  activeRoute: RouteResult | null;
}

const ZONE_PADS: {
  name: string;
  pos: [number, number, number];
  size: [number, number];
  rotY: number;
  color: string;
}[] = [
  { name: 'burhani', pos: [-122, 0.01, -92], size: [86, 130], rotY: -0.52, color: '#d8cef0' },
  { name: 'campus', pos: [-26, 0.01, -112], size: [86, 98], rotY: -0.35, color: '#e6dfd1' },
  { name: 'zainee', pos: [-92, 0.01, 4], size: [135, 58], rotY: -0.38, color: '#cfe0eb' },
  { name: 'fatemi', pos: [-34, 0.01, 78], size: [130, 56], rotY: 0.2, color: '#efe3b8' },
  { name: 'badri', pos: [-176, 0.01, 122], size: [54, 86], rotY: -0.45, color: '#cfe6cc' },
  { name: 'saifee', pos: [-132, 0.01, 100], size: [48, 92], rotY: -0.45, color: '#c8d9ee' },
  { name: 'jamali', pos: [22, 0.01, -12], size: [44, 72], rotY: -0.28, color: '#ddd6cc' },
  { name: 'ezzi', pos: [134, 0.01, 6], size: [120, 290], rotY: 0, color: '#eed2de' },
];

const EXTERNAL_SIGNS: { label: string; pos: [number, number, number] }[] = [
  { label: '← TOWARDS SHIVAJI NAGAR', pos: [-95, 5, -185] },
  { label: '← TOWARDS MAROL PIPELINE RD', pos: [-225, 5, 12] },
  { label: 'TOWARDS MAROL MAROSHI RD →', pos: [225, 5, -165] },
  { label: '↓ TOWARDS ST. JOHN', pos: [-65, 5, 180] },
  { label: '↓ TOWARDS JALARAM', pos: [165, 5, 180] },
];

export function GroundAndRoads({
  showRoads,
  showRoutes,
  showAreaLabels,
  activeRoute,
}: GroundAndRoadsProps) {
  const nodeMap = useMemo(
    () => new Map(ROAD_NODES.map((n) => [n.id, n.position])),
    [],
  );

  const edgeGeometries = useMemo(() => {
    return ROAD_EDGES.map((edge) => {
      const a = nodeMap.get(edge.from);
      const b = nodeMap.get(edge.to);
      if (!a || !b) return null;
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const length = Math.hypot(dx, dz);
      const midX = (a[0] + b[0]) / 2;
      const midZ = (a[1] + b[1]) / 2;
      const angle = Math.atan2(dx, dz);
      return { edge, length, midX, midZ, angle };
    }).filter((item): item is NonNullable<typeof item> => item !== null);
  }, [nodeMap]);

  const routeSegments = useMemo(() => {
    if (!activeRoute || activeRoute.points.length < 2) return [];
    const segs: {
      midX: number;
      midZ: number;
      length: number;
      angle: number;
      key: string;
    }[] = [];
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
    <group name="ground-and-roads">
      {/* Base ground plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[700, 600]} />
        <meshStandardMaterial color="#d9d5cc" roughness={0.95} />
      </mesh>

      {/* Subtle PDF-calibrated neighborhood zone pads */}
      {ZONE_PADS.map((pad) => (
        <mesh
          key={pad.name}
          rotation={[-Math.PI / 2, 0, pad.rotY]}
          position={pad.pos}
          receiveShadow
        >
          <planeGeometry args={pad.size} />
          <meshStandardMaterial color={pad.color} roughness={0.95} opacity={0.55} transparent />
        </mesh>
      ))}

      {/* Road network */}
      {showRoads && (
        <group name="road-network">
          {edgeGeometries.map(({ edge, length, midX, midZ, angle }) => (
            <group key={edge.id} position={[midX, 0, midZ]} rotation={[0, angle, 0]}>
              {/* Sidewalk / curb base */}
              {edge.hasSidewalk && (
                <mesh position={[0, 0.03, 0]} receiveShadow>
                  <boxGeometry args={[edge.width + 2.4, 0.06, length + 2]} />
                  <meshStandardMaterial color="#94a3b8" roughness={0.9} />
                </mesh>
              )}
              {/* Asphalt road surface */}
              <mesh position={[0, 0.05, 0]} receiveShadow>
                <boxGeometry args={[edge.width, 0.06, length + 1.5]} />
                <meshStandardMaterial
                  color={edge.isInternal ? '#3f4756' : '#2d3440'}
                  roughness={0.85}
                />
              </mesh>
              {/* Center dashed line */}
              {length > 10 && (
                <mesh position={[0, 0.085, 0]}>
                  <boxGeometry args={[0.16, 0.01, length * 0.75]} />
                  <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
                </mesh>
              )}
            </group>
          ))}

          {/* Intersection caps */}
          {ROAD_NODES.map((node) => (
            <mesh
              key={node.id}
              position={[node.position[0], 0.055, node.position[1]]}
              rotation={[-Math.PI / 2, 0, 0]}
              receiveShadow
            >
              <circleGeometry args={[4.8, 16]} />
              <meshStandardMaterial color="#363e4c" roughness={0.85} />
            </mesh>
          ))}
        </group>
      )}

      {/* Active Navigation Route Ribbon */}
      {showRoutes && activeRoute && (
        <group name="active-route">
          {routeSegments.map((seg) => (
            <group key={seg.key} position={[seg.midX, 0.14, seg.midZ]} rotation={[0, seg.angle, 0]}>
              <mesh>
                <boxGeometry args={[1.8, 0.08, seg.length + 0.8]} />
                <meshStandardMaterial
                  color="#0ea5e9"
                  emissive="#0284c7"
                  emissiveIntensity={0.65}
                  roughness={0.3}
                />
              </mesh>
            </group>
          ))}
          {activeRoute.points.map((pt, idx) => (
            <mesh key={`node-dot-${idx}`} position={[pt[0], 0.16, pt[1]]}>
              <cylinderGeometry args={[1.1, 1.1, 0.1, 16]} />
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
                emissiveIntensity={0.7}
              />
            </mesh>
          ))}
        </group>
      )}

      {/* External road direction labels */}
      {showAreaLabels &&
        EXTERNAL_SIGNS.map((sign) => (
          <Html
            key={sign.label}
            position={sign.pos}
            center
            distanceFactor={160}
            zIndexRange={[10, 0]}
          >
            <div className="px-2.5 py-1 rounded-full bg-slate-900/85 text-amber-300 border border-amber-500/40 text-[11px] font-semibold whitespace-nowrap shadow-lg backdrop-blur-sm pointer-events-none">
              {sign.label}
            </div>
          </Html>
        ))}

      {/* Subtle North-East-South-West ground compass ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <ringGeometry args={[248, 250, 64]} />
        <meshBasicMaterial color="#94a3b8" transparent opacity={0.22} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}
