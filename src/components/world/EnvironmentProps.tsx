import { useMemo } from 'react';
import { BENCHES, PARKED_CARS, STREET_LIGHTS, TREES } from '../../data/environment';
import { getPBRTextures } from '../../utils/pbrTextures';

interface EnvironmentProps {
  showTrees: boolean;
  showStreetFurniture: boolean;
}

const CANOPY_OFFSETS: [number, number, number, number][] = [
  [0, 6.2, 0, 2.35],
  [1.6, 5.5, 1.1, 1.8],
  [-1.5, 5.6, 0.9, 1.85],
  [0.8, 5.4, -1.5, 1.75],
  [-1.2, 5.8, -1.1, 1.7],
  [0.2, 7.1, 0.3, 1.55],
];

export function EnvironmentProps({ showTrees, showStreetFurniture }: EnvironmentProps) {
  const textures = useMemo(() => getPBRTextures(), []);

  return (
    <group name="environment-props">
      {/* Realistic Multi-Branching Trees with Irregular Organic Foliage Crowns */}
      {showTrees &&
        TREES.map((tree, idx) => {
          if (tree.variant === 'palm') {
            return (
              <group key={`tree-${idx}`} position={tree.position} scale={tree.scale}>
                <mesh position={[0, 3.8, 0]} castShadow>
                  <cylinderGeometry args={[0.14, 0.28, 7.6, 8]} />
                  <meshStandardMaterial color="#5e4b3c" roughness={0.95} />
                </mesh>
                {[0, 0.9, 1.8, 2.7, 3.6, 4.5, 5.4].map((ang, i) => (
                  <mesh
                    key={i}
                    position={[Math.cos(ang) * 1.4, 7.4, Math.sin(ang) * 1.4]}
                    rotation={[0.48, -ang, 0]}
                    castShadow
                  >
                    <boxGeometry args={[0.45, 0.08, 2.9]} />
                    <meshStandardMaterial
                      map={textures.foliageMap}
                      color="#3b5e2b"
                      roughness={0.88}
                    />
                  </mesh>
                ))}
              </group>
            );
          }

          const baseGreen = tree.variant === 'gulmohar' ? '#3d5a2b' : '#2e4924';
          const altGreen = tree.variant === 'gulmohar' ? '#4f6d34' : '#3a572d';

          return (
            <group
              key={`tree-${idx}`}
              position={tree.position}
              scale={tree.scale}
              rotation={[0, (idx * 1.37) % (Math.PI * 2), 0]}
            >
              {/* Main Trunk */}
              <mesh position={[0, 2.3, 0]} castShadow>
                <cylinderGeometry args={[0.22, 0.42, 4.6, 8]} />
                <meshStandardMaterial color="#46372c" roughness={0.95} />
              </mesh>
              {/* Forked Primary Branches */}
              <mesh position={[0.7, 4.2, 0.35]} rotation={[0.22, 0, -0.45]} castShadow>
                <cylinderGeometry args={[0.1, 0.18, 2.4, 6]} />
                <meshStandardMaterial color="#46372c" roughness={0.95} />
              </mesh>
              <mesh position={[-0.65, 4.3, -0.3]} rotation={[-0.2, 0, 0.48]} castShadow>
                <cylinderGeometry args={[0.1, 0.18, 2.4, 6]} />
                <meshStandardMaterial color="#46372c" roughness={0.95} />
              </mesh>
              <mesh position={[0.15, 4.4, -0.65]} rotation={[-0.45, 0, -0.15]} castShadow>
                <cylinderGeometry args={[0.09, 0.16, 2.2, 6]} />
                <meshStandardMaterial color="#46372c" roughness={0.95} />
              </mesh>

              {/* Irregular Multi-Lobe Organic Canopy (non-spherical) */}
              {CANOPY_OFFSETS.map(([cx, cy, cz, r], cIdx) => (
                <mesh
                  key={cIdx}
                  position={[cx, cy, cz]}
                  scale={[1.15, 0.72, 1.05]}
                  castShadow
                  receiveShadow
                >
                  <icosahedronGeometry args={[r, 2]} />
                  <meshStandardMaterial
                    map={textures.foliageMap}
                    color={cIdx % 2 === 0 ? baseGreen : altGreen}
                    roughness={0.92}
                  />
                </mesh>
              ))}
            </group>
          );
        })}

      {/* Street Furniture: Realistic Parked Vehicles, Streetlights, Benches */}
      {showStreetFurniture && (
        <group name="street-furniture">
          {PARKED_CARS.map((car, idx) => (
            <group key={`car-${idx}`} position={car.position} rotation={[0, car.rotationY, 0]}>
              <mesh position={[0, 0.52, 0]} castShadow receiveShadow>
                <boxGeometry args={[1.75, 0.62, 3.85]} />
                <meshStandardMaterial color={car.color} roughness={0.32} metalness={0.55} />
              </mesh>
              <mesh position={[0, 1.02, -0.2]} castShadow>
                <boxGeometry args={[1.48, 0.52, 2.05]} />
                <meshStandardMaterial color="#18181b" roughness={0.15} metalness={0.65} />
              </mesh>
              {[
                [-0.86, 0.28, 1.18],
                [0.86, 0.28, 1.18],
                [-0.86, 0.28, -1.18],
                [0.86, 0.28, -1.18],
              ].map(([wx, wy, wz], wIdx) => (
                <mesh key={wIdx} position={[wx, wy, wz]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.28, 0.28, 0.2, 14]} />
                  <meshStandardMaterial color="#18181b" roughness={0.85} />
                </mesh>
              ))}
            </group>
          ))}

          {STREET_LIGHTS.map((sl, idx) => (
            <group key={`sl-${idx}`} position={sl.position} rotation={[0, sl.rotationY, 0]}>
              <mesh position={[0, 3.1, 0]} castShadow>
                <cylinderGeometry args={[0.06, 0.11, 6.2, 8]} />
                <meshStandardMaterial color="#52525b" metalness={0.7} roughness={0.38} />
              </mesh>
              <mesh position={[0.55, 6.05, 0]} rotation={[0, 0, 0.12]}>
                <boxGeometry args={[1.2, 0.08, 0.1]} />
                <meshStandardMaterial color="#52525b" metalness={0.7} roughness={0.38} />
              </mesh>
              <mesh position={[1.05, 6.05, 0]}>
                <boxGeometry args={[0.38, 0.09, 0.2]} />
                <meshStandardMaterial
                  color="#fef3c7"
                  emissive="#fde68a"
                  emissiveIntensity={0.45}
                />
              </mesh>
            </group>
          ))}

          {BENCHES.map((bench, idx) => (
            <group key={`bench-${idx}`} position={bench.position} rotation={[0, bench.rotationY, 0]}>
              <mesh position={[0, 0.44, 0]} castShadow>
                <boxGeometry args={[1.7, 0.09, 0.5]} />
                <meshStandardMaterial color="#6b4423" roughness={0.85} />
              </mesh>
              <mesh position={[0, 0.76, -0.2]} castShadow>
                <boxGeometry args={[1.7, 0.4, 0.08]} />
                <meshStandardMaterial color="#5c3a1e" roughness={0.85} />
              </mesh>
              <mesh position={[-0.68, 0.22, 0]}>
                <boxGeometry args={[0.1, 0.44, 0.46]} />
                <meshStandardMaterial color="#3f3f46" metalness={0.6} roughness={0.45} />
              </mesh>
              <mesh position={[0.68, 0.22, 0]}>
                <boxGeometry args={[0.1, 0.44, 0.46]} />
                <meshStandardMaterial color="#3f3f46" metalness={0.6} roughness={0.45} />
              </mesh>
            </group>
          ))}
        </group>
      )}
    </group>
  );
}
