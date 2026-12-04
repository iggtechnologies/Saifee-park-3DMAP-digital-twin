import { useMemo, useState } from 'react';
import { Html } from '@react-three/drei';
import { BUILDINGS, ZONE_LABELS } from '../../data/buildings';
import type { BuildingFootprint, CameraMode } from '../../types/map';

interface Buildings3DProps {
  visible: boolean;
  showAreaLabels: boolean;
  showLandmarkLabels: boolean;
  selectedId: string | null;
  cameraMode: CameraMode;
  onSelectBuilding: (building: BuildingFootprint) => void;
}

function BuildingMesh({
  building,
  isSelected,
  showLabel,
  onSelect,
}: {
  building: BuildingFootprint;
  isSelected: boolean;
  showLabel: boolean;
  onSelect: (b: BuildingFootprint) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const [w, h, d] = building.size;

  const floorBands = useMemo(() => {
    const bands: number[] = [];
    const step = h / building.floors;
    for (let i = 1; i < building.floors; i++) {
      bands.push(i * step);
    }
    return bands;
  }, [h, building.floors]);

  return (
    <group
      position={building.position}
      rotation={[0, building.rotationY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(building);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Plinth */}
      <mesh position={[0, 0.35, 0]} receiveShadow castShadow>
        <boxGeometry args={[w + 0.4, 0.7, d + 0.4]} />
        <meshStandardMaterial color="#64748b" roughness={0.9} />
      </mesh>

      {/* Main Structure */}
      <mesh position={[0, h / 2 + 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial
          color={building.wallColor}
          roughness={0.82}
          emissive={isSelected ? '#0284c7' : hovered ? '#38bdf8' : '#000000'}
          emissiveIntensity={isSelected ? 0.28 : hovered ? 0.12 : 0}
        />
      </mesh>

      {/* Horizontal floor cornice bands & window strips */}
      {floorBands.map((bandY, idx) => (
        <group key={idx}>
          <mesh position={[0, bandY + 0.35, 0]}>
            <boxGeometry args={[w + 0.25, 0.22, d + 0.25]} />
            <meshStandardMaterial color={building.trimColor} roughness={0.7} />
          </mesh>
          {/* Front & back recessed window bands */}
          <mesh position={[0, bandY - 1.1, d / 2 + 0.04]}>
            <boxGeometry args={[w * 0.76, 1.15, 0.08]} />
            <meshStandardMaterial color="#1e293b" roughness={0.25} metalness={0.35} />
          </mesh>
          <mesh position={[0, bandY - 1.1, -d / 2 - 0.04]}>
            <boxGeometry args={[w * 0.76, 1.15, 0.08]} />
            <meshStandardMaterial color="#1e293b" roughness={0.25} metalness={0.35} />
          </mesh>
          {/* Side windows */}
          <mesh position={[w / 2 + 0.04, bandY - 1.1, 0]}>
            <boxGeometry args={[0.08, 1.1, d * 0.68]} />
            <meshStandardMaterial color="#1e293b" roughness={0.25} metalness={0.35} />
          </mesh>
          <mesh position={[-w / 2 - 0.04, bandY - 1.1, 0]}>
            <boxGeometry args={[0.08, 1.1, d * 0.68]} />
            <meshStandardMaterial color="#1e293b" roughness={0.25} metalness={0.35} />
          </mesh>

          {/* Optional residential balconies */}
          {building.hasBalconies && idx < building.floors - 1 && (
            <>
              <mesh position={[0, bandY - 0.3, d / 2 + 0.45]} castShadow>
                <boxGeometry args={[w * 0.55, 0.85, 0.9]} />
                <meshStandardMaterial color={building.wallColor} roughness={0.85} />
              </mesh>
              <mesh position={[0, bandY - 0.3, -d / 2 - 0.45]} castShadow>
                <boxGeometry args={[w * 0.55, 0.85, 0.9]} />
                <meshStandardMaterial color={building.wallColor} roughness={0.85} />
              </mesh>
            </>
          )}
        </group>
      ))}

      {/* Ground floor shopfront awning & signboard for commercial buildings */}
      {building.hasShopfront && (
        <group position={[0, 0, 0]}>
          {/* Awning */}
          <mesh position={[0, 3.2, d / 2 + 0.9]} rotation={[0.25, 0, 0]} castShadow>
            <boxGeometry args={[w * 0.88, 0.16, 2.0]} />
            <meshStandardMaterial color={building.shopSignColor ?? '#b45309'} roughness={0.65} />
          </mesh>
          {/* Signboard */}
          <mesh position={[0, 4.0, d / 2 + 0.25]}>
            <boxGeometry args={[w * 0.72, 0.9, 0.2]} />
            <meshStandardMaterial color={building.shopSignColor ?? '#0f766e'} roughness={0.5} />
          </mesh>
          {/* Ground shop shutter / glass */}
          <mesh position={[0, 1.8, d / 2 + 0.06]}>
            <boxGeometry args={[w * 0.8, 2.4, 0.1]} />
            <meshStandardMaterial color="#0f172a" roughness={0.3} metalness={0.4} />
          </mesh>
        </group>
      )}

      {/* Roof parapet & Mumbai rooftop water tank / stair head */}
      <mesh position={[0, h + 0.75, 0]} receiveShadow castShadow>
        <boxGeometry args={[w + 0.2, 0.5, d + 0.2]} />
        <meshStandardMaterial color={building.roofColor} roughness={0.88} />
      </mesh>
      <mesh position={[w * 0.22, h + 1.9, -d * 0.18]} castShadow>
        <boxGeometry args={[3.4, 2.0, 3.4]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.85} />
      </mesh>
      <mesh position={[-w * 0.2, h + 1.8, d * 0.15]} castShadow>
        <cylinderGeometry args={[1.1, 1.1, 1.8, 12]} />
        <meshStandardMaterial color="#1e293b" roughness={0.5} />
      </mesh>

      {/* Selection ring */}
      {isSelected && (
        <mesh position={[0, 0.22, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[Math.max(w, d) * 0.65, Math.max(w, d) * 0.74, 32]} />
          <meshBasicMaterial color="#0ea5e9" />
        </mesh>
      )}

      {/* Building Name Label */}
      {showLabel && (
        <Html position={[0, h + 3.8, 0]} center distanceFactor={130} zIndexRange={[5, 0]}>
          <div
            className={`px-2 py-0.5 rounded text-[11px] font-medium whitespace-nowrap shadow transition-all pointer-events-none ${
              isSelected
                ? 'bg-sky-600 text-white ring-2 ring-white scale-110'
                : 'bg-slate-900/75 text-slate-100 border border-slate-700/70'
            }`}
          >
            {building.name}
          </div>
        </Html>
      )}
    </group>
  );
}

export function Buildings3D({
  visible,
  showAreaLabels,
  showLandmarkLabels,
  selectedId,
  cameraMode,
  onSelectBuilding,
}: Buildings3DProps) {
  if (!visible) return null;

  return (
    <group name="buildings-layer">
      {BUILDINGS.map((b) => (
        <BuildingMesh
          key={b.id}
          building={b}
          isSelected={selectedId === b.id}
          showLabel={showLandmarkLabels && (cameraMode === 'aerial' || selectedId === b.id)}
          onSelect={onSelectBuilding}
        />
      ))}

      {/* Zone / Sector Badges from PDF */}
      {showAreaLabels &&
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
              className="px-3 py-1 rounded-full text-xs font-bold tracking-wider shadow-lg border border-white/30 whitespace-nowrap pointer-events-none"
            >
              {zone.name}
            </div>
          </Html>
        ))}
    </group>
  );
}
