import { useMemo } from 'react';
import { getPBRTextures } from '../../utils/pbrTextures';
import type { BuildingFootprint } from '../../types/map';

interface RealisticResidentialProps {
  building: BuildingFootprint;
  isSelected: boolean;
  detailed?: boolean;
}

/**
 * Realistic Mumbai apartment block architecture (approximate):
 * - Concrete plinth & entrance portico
 * - Textured plaster walls with floor slab ledges
 * - Individual framed windows with dark reflective glass & concrete chhajja sunshades
 * - Recessed balconies with vertical metal railings
 * - Parapet wall, staircase mumty & overhead water tank
 */
export function RealisticResidentialBuilding({
  building,
  isSelected,
  detailed = false,
}: RealisticResidentialProps) {
  const textures = useMemo(() => getPBRTextures(), []);
  const [w, h, d] = building.size;
  const floors = building.floors || 4;
  const floorH = h / floors;

  const windowCols = useMemo(() => {
    const count = Math.max(2, Math.floor(w / 4.2));
    const arr: number[] = [];
    const span = w * 0.72;
    for (let i = 0; i < count; i++) {
      arr.push(-span / 2 + (span / Math.max(1, count - 1)) * i);
    }
    return arr;
  }, [w]);

  const floorIndices = useMemo(() => Array.from({ length: floors }, (_, i) => i), [floors]);

  return (
    <group position={[building.position[0], 0.05, building.position[2]]}>
      {/* Concrete Plinth */}
      <mesh position={[0, 0.3, 0]} receiveShadow castShadow>
        <boxGeometry args={[w + 0.5, 0.6, d + 0.5]} />
        <meshStandardMaterial
          map={textures.concreteMap}
          color="#9e9a91"
          roughness={0.92}
        />
      </mesh>

      {/* Main Plaster Facade Body */}
      <mesh position={[0, h / 2 + 0.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial
          map={textures.plasterMap}
          roughnessMap={textures.plasterRoughness}
          color={building.wallColor}
          roughness={0.88}
          emissive={isSelected ? '#0284c7' : '#000000'}
          emissiveIntensity={isSelected ? 0.18 : 0}
        />
      </mesh>

      {/* Floor Slab Ledges & Individual Window Bays */}
      {floorIndices.map((fIdx) => {
        const floorBaseY = 0.6 + fIdx * floorH;
        const winY = floorBaseY + floorH * 0.55;
        return (
          <group key={fIdx}>
            {/* Subtle concrete floor slab band */}
            {fIdx > 0 && (
              <mesh position={[0, floorBaseY, 0]}>
                <boxGeometry args={[w + 0.22, 0.16, d + 0.22]} />
                <meshStandardMaterial
                  map={textures.concreteMap}
                  color="#c9c4ba"
                  roughness={0.88}
                />
              </mesh>
            )}

            {/* Front & Back Window Frames + Glass + Chhajja Sunshades */}
            {windowCols.map((wx, cIdx) => {
              const isCenterGround = fIdx === 0 && cIdx === Math.floor(windowCols.length / 2);
              if (isCenterGround && detailed) {
                // Ground floor entrance portico & lobby doorway
                return (
                  <group key={`ent-${cIdx}`} position={[wx, floorBaseY + 1.25, d / 2]}>
                    <mesh position={[0, 0, 0.05]}>
                      <boxGeometry args={[2.2, 2.3, 0.12]} />
                      <meshStandardMaterial color="#27272a" roughness={0.4} metalness={0.3} />
                    </mesh>
                    {/* Entrance Canopy */}
                    <mesh position={[0, 1.25, 0.65]} castShadow>
                      <boxGeometry args={[2.8, 0.18, 1.3]} />
                      <meshStandardMaterial color="#b4aea2" roughness={0.85} />
                    </mesh>
                  </group>
                );
              }

              return (
                <group key={`win-${cIdx}`}>
                  {/* Front window frame & glass */}
                  <mesh position={[wx, winY, d / 2 + 0.03]}>
                    <boxGeometry args={[1.55, 1.45, 0.08]} />
                    <meshStandardMaterial color="#52525b" roughness={0.65} />
                  </mesh>
                  <mesh position={[wx, winY, d / 2 + 0.06]}>
                    <boxGeometry args={[1.3, 1.2, 0.06]} />
                    <meshStandardMaterial color="#1e293b" roughness={0.18} metalness={0.55} />
                  </mesh>
                  {/* Concrete chhajja sunshade */}
                  <mesh position={[wx, winY + 0.82, d / 2 + 0.24]} castShadow>
                    <boxGeometry args={[1.8, 0.1, 0.45]} />
                    <meshStandardMaterial color="#cbc6bc" roughness={0.88} />
                  </mesh>

                  {/* Back window frame & glass */}
                  <mesh position={[wx, winY, -d / 2 - 0.03]}>
                    <boxGeometry args={[1.55, 1.45, 0.08]} />
                    <meshStandardMaterial color="#52525b" roughness={0.65} />
                  </mesh>
                  <mesh position={[wx, winY, -d / 2 - 0.06]}>
                    <boxGeometry args={[1.3, 1.2, 0.06]} />
                    <meshStandardMaterial color="#1e293b" roughness={0.18} metalness={0.55} />
                  </mesh>
                </group>
              );
            })}

            {/* Detailed Balconies with Metal Railings on upper floors */}
            {detailed && fIdx > 0 && (
              <group position={[0, floorBaseY + 0.45, d / 2 + 0.55]}>
                {/* Balcony slab */}
                <mesh position={[0, -0.35, 0]} castShadow>
                  <boxGeometry args={[w * 0.46, 0.16, 1.1]} />
                  <meshStandardMaterial color="#c4bfb5" roughness={0.88} />
                </mesh>
                {/* Top handrail */}
                <mesh position={[0, 0.45, 0.48]}>
                  <boxGeometry args={[w * 0.46, 0.06, 0.06]} />
                  <meshStandardMaterial color="#3f3f46" metalness={0.6} roughness={0.4} />
                </mesh>
                {/* Vertical balusters */}
                {[-0.2, -0.1, 0, 0.1, 0.2].map((frac, bIdx) => (
                  <mesh key={bIdx} position={[w * frac, 0.05, 0.48]}>
                    <boxGeometry args={[0.05, 0.78, 0.05]} />
                    <meshStandardMaterial color="#52525b" metalness={0.5} roughness={0.5} />
                  </mesh>
                ))}
              </group>
            )}
          </group>
        );
      })}

      {/* Roof Parapet Wall (hollow-look perimeter walls) */}
      <group position={[0, h + 0.95, 0]}>
        <mesh position={[0, 0, d / 2 - 0.12]} castShadow>
          <boxGeometry args={[w, 0.7, 0.24]} />
          <meshStandardMaterial map={textures.plasterMap} color={building.wallColor} roughness={0.88} />
        </mesh>
        <mesh position={[0, 0, -d / 2 + 0.12]} castShadow>
          <boxGeometry args={[w, 0.7, 0.24]} />
          <meshStandardMaterial map={textures.plasterMap} color={building.wallColor} roughness={0.88} />
        </mesh>
        <mesh position={[w / 2 - 0.12, 0, 0]} castShadow>
          <boxGeometry args={[0.24, 0.7, d - 0.4]} />
          <meshStandardMaterial map={textures.plasterMap} color={building.wallColor} roughness={0.88} />
        </mesh>
        <mesh position={[-w / 2 + 0.12, 0, 0]} castShadow>
          <boxGeometry args={[0.24, 0.7, d - 0.4]} />
          <meshStandardMaterial map={textures.plasterMap} color={building.wallColor} roughness={0.88} />
        </mesh>
        {/* Parapet coping */}
        <mesh position={[0, 0.38, 0]}>
          <boxGeometry args={[w + 0.18, 0.08, d + 0.18]} />
          <meshStandardMaterial color="#8c877e" roughness={0.9} />
        </mesh>
      </group>

      {/* Staircase Mumty & Overhead Water Tank */}
      <mesh position={[w * 0.22, h + 1.65, -d * 0.15]} castShadow>
        <boxGeometry args={[3.2, 2.1, 3.0]} />
        <meshStandardMaterial map={textures.plasterMap} color="#d6d1c7" roughness={0.9} />
      </mesh>
      <mesh position={[-w * 0.22, h + 1.35, d * 0.12]} castShadow>
        <cylinderGeometry args={[0.75, 0.75, 1.4, 14]} />
        <meshStandardMaterial color="#27272a" roughness={0.6} />
      </mesh>

      {isSelected && (
        <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[Math.max(w, d) * 0.62, Math.max(w, d) * 0.7, 36]} />
          <meshBasicMaterial color="#0ea5e9" />
        </mesh>
      )}
    </group>
  );
}

interface CommercialBuildingProps {
  id: string;
  position: [number, number, number];
  isSelected: boolean;
  detailed?: boolean;
  signColor?: string;
}

/**
 * Realistic Mumbai commercial + upper-storey building (e.g. Kohinoor Bakery):
 * - Ground-floor recessed retail bays with glazing & shutter boxes
 * - Cantilevered concrete chhajja + understated fascia signboard
 * - 2 upper floors with framed windows & AC outdoor units
 */
export function RealisticCommercialBuilding({
  position,
  isSelected,
  detailed = false,
  signColor = '#7c2d12',
}: CommercialBuildingProps) {
  const textures = useMemo(() => getPBRTextures(), []);
  const w = 13.5;
  const h = 9.8;
  const d = 10.0;

  return (
    <group position={[position[0], 0.05, position[2]]}>
      {/* Concrete Plinth */}
      <mesh position={[0, 0.22, 0]} receiveShadow castShadow>
        <boxGeometry args={[w + 0.5, 0.44, d + 0.5]} />
        <meshStandardMaterial map={textures.concreteMap} color="#9c978d" roughness={0.92} />
      </mesh>

      {/* Main Plaster Building Body */}
      <mesh position={[0, h / 2 + 0.44, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial
          map={textures.plasterMap}
          roughnessMap={textures.plasterRoughness}
          color="#ebe3d5"
          roughness={0.86}
          emissive={isSelected ? '#0284c7' : '#000000'}
          emissiveIntensity={isSelected ? 0.18 : 0}
        />
      </mesh>

      {/* Ground-Floor Shopfront Bays (2 recessed retail bays) */}
      {[-3.2, 3.2].map((bx, idx) => (
        <group key={`bay-${idx}`} position={[bx, 2.0, d / 2]}>
          {/* Dark shopfront glass */}
          <mesh position={[0, 0, 0.04]}>
            <boxGeometry args={[4.8, 2.7, 0.08]} />
            <meshStandardMaterial color="#18181b" roughness={0.2} metalness={0.5} />
          </mesh>
          {/* Rolling shutter housing */}
          <mesh position={[0, 1.55, 0.12]}>
            <boxGeometry args={[5.0, 0.42, 0.25]} />
            <meshStandardMaterial color="#71717a" metalness={0.45} roughness={0.55} />
          </mesh>
        </group>
      ))}

      {/* Cantilevered Concrete Shopfront Chhajja */}
      <mesh position={[0, 3.85, d / 2 + 0.75]} castShadow>
        <boxGeometry args={[w + 0.4, 0.2, 1.6]} />
        <meshStandardMaterial map={textures.concreteMap} color="#b5afa4" roughness={0.9} />
      </mesh>

      {/* Realistic Fascia Signboard */}
      <mesh position={[0, 4.45, d / 2 + 0.18]} castShadow>
        <boxGeometry args={[w * 0.82, 0.85, 0.22]} />
        <meshStandardMaterial color={signColor} roughness={0.55} />
      </mesh>

      {/* Upper Floor Slab */}
      <mesh position={[0, 6.8, 0]}>
        <boxGeometry args={[w + 0.2, 0.16, d + 0.2]} />
        <meshStandardMaterial map={textures.concreteMap} color="#c7c2b8" roughness={0.88} />
      </mesh>

      {/* Upper Floor Windows + Chhajjas + AC units */}
      {[-4.0, 0, 4.0].map((wx, idx) => (
        <group key={`up-win-${idx}`}>
          <mesh position={[wx, 8.2, d / 2 + 0.03]}>
            <boxGeometry args={[1.6, 1.45, 0.08]} />
            <meshStandardMaterial color="#52525b" roughness={0.65} />
          </mesh>
          <mesh position={[wx, 8.2, d / 2 + 0.06]}>
            <boxGeometry args={[1.35, 1.2, 0.06]} />
            <meshStandardMaterial color="#1e293b" roughness={0.18} metalness={0.55} />
          </mesh>
          <mesh position={[wx, 9.0, d / 2 + 0.22]} castShadow>
            <boxGeometry args={[1.85, 0.1, 0.42]} />
            <meshStandardMaterial color="#cbc6bc" roughness={0.88} />
          </mesh>
          {detailed && idx === 1 && (
            <mesh position={[wx + 1.3, 7.6, d / 2 + 0.22]} castShadow>
              <boxGeometry args={[0.75, 0.55, 0.35]} />
              <meshStandardMaterial color="#d4d4d8" roughness={0.6} />
            </mesh>
          )}
        </group>
      ))}

      {/* Parapet Roof */}
      <mesh position={[0, h + 0.65, 0]} castShadow>
        <boxGeometry args={[w + 0.24, 0.55, d + 0.24]} />
        <meshStandardMaterial color="#a8a298" roughness={0.9} />
      </mesh>

      {isSelected && (
        <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[8.5, 9.5, 32]} />
          <meshBasicMaterial color="#0ea5e9" />
        </mesh>
      )}
    </group>
  );
}
