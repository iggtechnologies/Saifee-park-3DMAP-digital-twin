import { useMemo } from 'react';
import { DomLabel } from './DomLabel';
import { getPBRTextures } from '../../utils/pbrTextures';
import type { CameraMode } from '../../types/map';

interface HeroLandmarksProps {
  visible: boolean;
  showLabels: boolean;
  selectedId: string | null;
  cameraMode: CameraMode;
  saifeeMasjidId?: string;
  osmMode?: boolean;
  gatePosition?: [number, number, number];
  onSelectLandmark: (landmarkId: string) => void;
}

/**
 * Photo-accurate prototype of Saifee Masjid, Marol ([-35, 0, 34.6]):
 * Reconstructed from the two supplied photographs:
 * 1. Front street-level photo: 10-bay 3-storey cream-white facade split by a central
 *    square turret with chhatri cupola, deep-recessed arched windows, pilasters,
 *    merlon parapet, compound wall with jaali screens, and palm trees.
 * 2. Elevated rooftop photo: flat weathered concrete terrace (no giant center dome),
 *    tilted solar panel array on steel trusses over a blue utility room + brown shed,
 *    and the prominent square minaret tower on the right with arched jaali panel,
 *    lantern drum, and white dome.
 */
function SaifeeMasjidPhotoAccurate({
  isSelected,
  showLabel,
  onSelect,
}: {
  isSelected: boolean;
  showLabel: boolean;
  onSelect: () => void;
}) {
  const textures = useMemo(() => getPBRTextures(), []);

  // 10-bay front facade: 5 bays left of center turret, 5 bays right of center turret
  const frontBays = useMemo(
    () => [-14.2, -11.4, -8.6, -5.8, -3.0, 3.0, 5.8, 8.6, 11.4, 14.2],
    [],
  );
  // 5-bay side facades
  const sideBays = useMemo(() => [-8.0, -4.0, 0, 4.0, 8.0], []);
  // Merlon parapet teeth along front/back & sides
  const frontMerlons = useMemo(() => {
    const arr: number[] = [];
    for (let x = -15.4; x <= 15.4; x += 1.4) {
      if (Math.abs(x) > 1.3) arr.push(Number(x.toFixed(2)));
    }
    return arr;
  }, []);
  const sideMerlons = useMemo(() => {
    const arr: number[] = [];
    for (let z = -10.5; z <= 10.5; z += 1.4) {
      arr.push(Number(z.toFixed(2)));
    }
    return arr;
  }, []);

  // Solar panels along the rear rooftop truss
  const solarPanels = useMemo(() => [-11.5, -8.2, -4.9, -1.6, 1.7, 5.0, 8.3], []);

  const W = 33; // Front width (10 bays + center turret + corner pilasters)
  const H = 12.8; // 3 storeys
  const D = 23; // Depth

  return (
    <group
      position={[0, 0, 0]}
      rotation={[0, 0.08, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Ground Integration: Paved Courtyard & Foundation Apron (flush with road) */}
      <mesh position={[0, 0.06, 1.5]} receiveShadow>
        <boxGeometry args={[W + 10, 0.12, D + 11]} />
        <meshStandardMaterial map={textures.concreteMap} color="#b5aea2" roughness={0.94} />
      </mesh>
      <mesh position={[0, 0.22, 0]} receiveShadow castShadow>
        <boxGeometry args={[W + 1.2, 0.32, D + 1.2]} />
        <meshStandardMaterial map={textures.concreteMap} color="#cfc8bc" roughness={0.88} />
      </mesh>

      {/* Main 3-Storey Rectangular Mosque Structure */}
      <mesh position={[0, H / 2 + 0.35, 0]} castShadow receiveShadow>
        <boxGeometry args={[W, H, D]} />
        <meshStandardMaterial
          map={textures.plasterMap}
          roughnessMap={textures.plasterRoughness}
          color="#f2ece0"
          roughness={0.84}
          emissive={isSelected ? '#0284c7' : '#000000'}
          emissiveIntensity={isSelected ? 0.14 : 0}
        />
      </mesh>

      {/* Flat Weathered Concrete Rooftop Terrace (matching elevated photo) */}
      <mesh position={[0, H + 0.38, 0]} receiveShadow>
        <boxGeometry args={[W - 0.6, 0.12, D - 0.6]} />
        <meshStandardMaterial
          map={textures.concreteMap}
          roughnessMap={textures.plasterRoughness}
          color="#bfb8ac"
          roughness={0.95}
        />
      </mesh>

      {/* Horizontal Cornice String Courses */}
      {[4.5, 8.8, H + 0.35].map((cy, idx) => (
        <mesh key={`cornice-${idx}`} position={[0, cy, 0]} castShadow>
          <boxGeometry args={[W + 0.45, 0.26, D + 0.45]} />
          <meshStandardMaterial map={textures.concreteMap} color="#e5decb" roughness={0.82} />
        </mesh>
      ))}

      {/* Front & Back 10-Bay Repeated Arched Windows (3 Storeys) */}
      {frontBays.map((bx, i) => (
        <group key={`fbay-${i}`}>
          {[2.35, 6.6, 10.75].map((wy, tIdx) => (
            <group key={`tier-${tIdx}`}>
              {/* Front Facade (+Z) */}
              <group position={[bx, wy, D / 2 + 0.04]}>
                {/* Cream outer arch trim */}
                <mesh position={[0, -0.2, -0.02]}>
                  <boxGeometry args={[1.95, 2.3, 0.12]} />
                  <meshStandardMaterial color="#e6decb" roughness={0.82} />
                </mesh>
                {/* Deep dark recessed opening */}
                <mesh position={[0, -0.15, 0.02]}>
                  <boxGeometry args={[1.48, 2.05, 0.14]} />
                  <meshStandardMaterial color="#16191e" roughness={0.3} metalness={0.4} />
                </mesh>
                <mesh position={[0, 0.88, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.74, 0.74, 0.14, 14, 1, false, 0, Math.PI]} />
                  <meshStandardMaterial color="#16191e" roughness={0.3} metalness={0.4} />
                </mesh>
                {/* Vertical window mullion on upper tiers */}
                {tIdx > 0 && (
                  <mesh position={[0, 0, 0.08]}>
                    <boxGeometry args={[0.08, 2.1, 0.06]} />
                    <meshStandardMaterial color="#d8cfbe" roughness={0.8} />
                  </mesh>
                )}
              </group>

              {/* Back Facade (-Z) */}
              <mesh position={[bx, wy, -D / 2 - 0.04]}>
                <boxGeometry args={[1.45, 2.0, 0.12]} />
                <meshStandardMaterial color="#16191e" roughness={0.3} metalness={0.4} />
              </mesh>
            </group>
          ))}

          {/* Slender Pilaster between bays */}
          <mesh position={[bx + 1.4, H / 2 + 0.35, D / 2 + 0.08]}>
            <boxGeometry args={[0.24, H - 0.4, 0.14]} />
            <meshStandardMaterial color="#e6decb" roughness={0.84} />
          </mesh>
        </group>
      ))}

      {/* Left & Right 5-Bay Side Facades */}
      {sideBays.map((bz, i) => (
        <group key={`sbay-${i}`}>
          {[2.35, 6.6, 10.75].map((wy, tIdx) => (
            <group key={`stier-${tIdx}`}>
              {/* Left Side (-X) */}
              <group position={[-W / 2 - 0.04, wy, bz]}>
                <mesh>
                  <boxGeometry args={[0.14, 2.05, 1.85]} />
                  <meshStandardMaterial color="#16191e" roughness={0.3} metalness={0.4} />
                </mesh>
              </group>
              {/* Right Side (+X) */}
              <group position={[W / 2 + 0.04, wy, bz]}>
                <mesh>
                  <boxGeometry args={[0.14, 2.05, 1.85]} />
                  <meshStandardMaterial color="#16191e" roughness={0.3} metalness={0.4} />
                </mesh>
              </group>
            </group>
          ))}
        </group>
      ))}

      {/* Crenellated Merlon Parapet Crown (Front, Back, Sides) */}
      {frontMerlons.map((mx, idx) => (
        <group key={`fm-${idx}`}>
          <mesh position={[mx, H + 0.85, D / 2 - 0.1]} castShadow>
            <boxGeometry args={[0.68, 0.72, 0.28]} />
            <meshStandardMaterial color="#efe8d8" roughness={0.84} />
          </mesh>
          <mesh position={[mx, H + 0.85, -D / 2 + 0.1]} castShadow>
            <boxGeometry args={[0.68, 0.72, 0.28]} />
            <meshStandardMaterial color="#efe8d8" roughness={0.84} />
          </mesh>
        </group>
      ))}
      {sideMerlons.map((mz, idx) => (
        <group key={`sm-${idx}`}>
          <mesh position={[-W / 2 + 0.1, H + 0.85, mz]} castShadow>
            <boxGeometry args={[0.28, 0.72, 0.68]} />
            <meshStandardMaterial color="#efe8d8" roughness={0.84} />
          </mesh>
          <mesh position={[W / 2 - 0.1, H + 0.85, mz]} castShadow>
            <boxGeometry args={[0.28, 0.72, 0.68]} />
            <meshStandardMaterial color="#efe8d8" roughness={0.84} />
          </mesh>
        </group>
      ))}

      {/* Central Front Square Turret with Chhatri Cupola (prominent in front photo) */}
      <group position={[0, 0, D / 2 + 0.15]}>
        <mesh position={[0, (H + 2.6) / 2 + 0.35, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.5, H + 2.6, 2.2]} />
          <meshStandardMaterial map={textures.plasterMap} color="#f2ece0" roughness={0.84} />
        </mesh>
        <mesh position={[0, H + 3.05, 0]} castShadow>
          <boxGeometry args={[2.8, 0.3, 2.5]} />
          <meshStandardMaterial color="#dfd6c3" roughness={0.82} />
        </mesh>
        {/* Chhatri Cupola */}
        <mesh position={[0, H + 3.9, 0]} castShadow>
          <cylinderGeometry args={[0.85, 0.95, 1.4, 8]} />
          <meshStandardMaterial color="#efe8d8" roughness={0.82} />
        </mesh>
        <mesh position={[0, H + 4.7, 0]} castShadow>
          <sphereGeometry args={[0.9, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.4} />
        </mesh>
        <mesh position={[0, H + 5.75, 0]}>
          <cylinderGeometry args={[0.04, 0.08, 0.6, 8]} />
          <meshStandardMaterial color="#ca8a04" metalness={0.85} roughness={0.22} />
        </mesh>
      </group>

      {/* Front-Left Corner Turret with Small Cupola (visible in both photos) */}
      <group position={[-W / 2 + 0.4, 0, D / 2 - 0.4]}>
        <mesh position={[0, (H + 1.4) / 2 + 0.35, 0]} castShadow>
          <boxGeometry args={[2.2, H + 1.4, 2.2]} />
          <meshStandardMaterial map={textures.plasterMap} color="#f2ece0" roughness={0.84} />
        </mesh>
        <mesh position={[0, H + 2.35, 0]} castShadow>
          <cylinderGeometry args={[0.75, 0.85, 1.1, 8]} />
          <meshStandardMaterial color="#efe8d8" roughness={0.82} />
        </mesh>
        <mesh position={[0, H + 3.0, 0]} castShadow>
          <sphereGeometry args={[0.8, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.4} />
        </mesh>
      </group>

      {/* Prominent Square Minaret Tower (Front-Right / East Corner — matching both photos) */}
      <group position={[W / 2 + 1.2, 0, D / 2 - 2.6]}>
        {/* Massive Square Tower Shaft */}
        <mesh position={[0, (H + 4.8) / 2 + 0.35, 0]} castShadow receiveShadow>
          <boxGeometry args={[5.8, H + 4.8, 5.8]} />
          <meshStandardMaterial map={textures.plasterMap} color="#f2ece0" roughness={0.83} />
        </mesh>
        {/* Tall Recessed Arched Jaali Lattice Panel on Tower Face */}
        <mesh position={[0, H * 0.62, 2.94]}>
          <boxGeometry args={[2.3, 6.2, 0.1]} />
          <meshStandardMaterial color="#dcd3c1" roughness={0.88} />
        </mesh>
        <mesh position={[2.94, H * 0.62, 0]}>
          <boxGeometry args={[0.1, 6.2, 2.3]} />
          <meshStandardMaterial color="#dcd3c1" roughness={0.88} />
        </mesh>
        {/* Tower Top Cornice */}
        <mesh position={[0, H + 5.25, 0]} castShadow>
          <boxGeometry args={[6.5, 0.5, 6.5]} />
          <meshStandardMaterial color="#e2d9c6" roughness={0.82} />
        </mesh>
        {/* Octagonal/Circular Lantern Drum with Arched Openings */}
        <mesh position={[0, H + 6.45, 0]} castShadow>
          <cylinderGeometry args={[2.35, 2.55, 1.9, 12]} />
          <meshStandardMaterial color="#efe8d8" roughness={0.82} />
        </mesh>
        {/* Prominent White Dome & Finial */}
        <mesh position={[0, H + 7.55, 0]} castShadow>
          <sphereGeometry args={[2.3, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.38} metalness={0.06} />
        </mesh>
        <mesh position={[0, H + 10.15, 0]}>
          <cylinderGeometry args={[0.06, 0.12, 1.1, 10]} />
          <meshStandardMaterial color="#ca8a04" metalness={0.85} roughness={0.22} />
        </mesh>
      </group>

      {/* Rooftop Solar Panel Installation (from elevated photograph) */}
      <group position={[0, H + 0.45, -D / 2 + 4.4]}>
        {/* Light-blue rooftop utility structure on left rear */}
        <mesh position={[-11.2, 1.1, 0]} castShadow receiveShadow>
          <boxGeometry args={[5.8, 2.2, 4.6]} />
          <meshStandardMaterial color="#3880b8" roughness={0.75} />
        </mesh>
        {/* Brown corrugated shed roof on right rear */}
        <mesh position={[8.6, 1.4, -0.4]} rotation={[0.14, 0, 0]} castShadow>
          <boxGeometry args={[8.5, 0.25, 5.2]} />
          <meshStandardMaterial color="#5c4738" roughness={0.88} />
        </mesh>
        {/* Steel Support Frames & Tilted Photovoltaic Solar Panels */}
        {solarPanels.map((sx, idx) => (
          <group key={`solar-${idx}`} position={[sx, 2.35, 0.3]}>
            {/* Tilted dark blue-grey solar panel */}
            <mesh rotation={[0.26, 0, 0]} castShadow>
              <boxGeometry args={[3.05, 0.08, 4.6]} />
              <meshStandardMaterial color="#1b2a41" roughness={0.25} metalness={0.65} />
            </mesh>
            {/* Silver aluminum frame rim */}
            <mesh position={[0, -0.05, 0]} rotation={[0.26, 0, 0]}>
              <boxGeometry args={[3.12, 0.04, 4.68]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.7} roughness={0.35} />
            </mesh>
            {/* Steel support struts */}
            <mesh position={[-1.2, -1.1, 1.4]}>
              <cylinderGeometry args={[0.05, 0.05, 2.2, 6]} />
              <meshStandardMaterial color="#64748b" metalness={0.6} />
            </mesh>
            <mesh position={[1.2, -1.1, -1.4]}>
              <cylinderGeometry args={[0.05, 0.05, 2.6, 6]} />
              <meshStandardMaterial color="#64748b" metalness={0.6} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Front Compound Boundary Wall with Pillars & Decorative Jaali Panels (from front photo) */}
      <group position={[0, 0, D / 2 + 4.4]}>
        {/* Left Entrance Kiosk/Pillar with small white dome */}
        <group position={[-W / 2 + 1.5, 0, 0]}>
          <mesh position={[0, 1.7, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.2, 3.4, 1.8]} />
            <meshStandardMaterial map={textures.plasterMap} color="#eae2d2" roughness={0.85} />
          </mesh>
          <mesh position={[0, 3.6, 0]} castShadow>
            <sphereGeometry args={[0.75, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.4} />
          </mesh>
        </group>

        {/* Compound Wall Segments & Pillars */}
        {[-11.5, -5.5, 0.5, 6.5, 12.5].map((px, idx) => (
          <group key={`cw-${idx}`} position={[px, 0, 0]}>
            {/* Square Pillar */}
            <mesh position={[-2.6, 1.25, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.55, 2.5, 0.55]} />
              <meshStandardMaterial color="#e5dccb" roughness={0.85} />
            </mesh>
            {/* Lower Solid Wall */}
            <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
              <boxGeometry args={[5.0, 1.1, 0.28]} />
              <meshStandardMaterial map={textures.plasterMap} color="#ebe3d3" roughness={0.86} />
            </mesh>
            {/* Upper Jaali Screen Section */}
            <mesh position={[0, 1.55, 0]} castShadow>
              <boxGeometry args={[4.6, 0.85, 0.16]} />
              <meshStandardMaterial color="#f5efe2" roughness={0.85} />
            </mesh>
          </group>
        ))}

        {/* Courtyard Palm Trees inside the compound (visible in front photo) */}
        {[-12, -5.5, 1.5, 7.5, 13.5].map((tx, idx) => (
          <group key={`cpalm-${idx}`} position={[tx, 0, -1.8]} scale={0.88 + (idx % 2) * 0.18}>
            <mesh position={[0, 2.7, 0]} castShadow>
              <cylinderGeometry args={[0.1, 0.2, 5.4, 8]} />
              <meshStandardMaterial color="#5c4a3a" roughness={0.95} />
            </mesh>
            {[0, 0.9, 1.8, 2.7, 3.6, 4.5, 5.4].map((ang, fIdx) => (
              <mesh
                key={fIdx}
                position={[Math.cos(ang) * 1.1, 5.3, Math.sin(ang) * 1.1]}
                rotation={[0.45, -ang, 0]}
                castShadow
              >
                <boxGeometry args={[0.36, 0.06, 2.2]} />
                <meshStandardMaterial map={textures.foliageMap} color="#345626" roughness={0.88} />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {isSelected && (
        <mesh position={[0, 0.16, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[21, 22.4, 42]} />
          <meshBasicMaterial color="#0ea5e9" />
        </mesh>
      )}

      {showLabel && (
        <DomLabel
          position={[0, H + 11.5, 0]}
          distanceFactor={140}
          text="Saifee Masjid"
          className={`px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap shadow-lg ${
            isSelected
              ? 'bg-emerald-600 text-white ring-2 ring-white'
              : 'bg-slate-900/85 text-emerald-200 border border-emerald-500/40'
          }`}
        />
      )}
    </group>
  );
}

export function HeroLandmarks({
  visible,
  showLabels,
  selectedId,
  cameraMode,
  saifeeMasjidId = 'LANDMARK_Saifee_Masjid_PROXY',
  osmMode = false,
  gatePosition,
  onSelectLandmark,
}: HeroLandmarksProps) {
  const textures = useMemo(() => getPBRTextures(), []);

  if (!visible) return null;

  return (
    <group name="hero-landmarks">
      {/* 1. SAIFEE MASJID (Photo-Accurate Prototype at exact OSM centroid [0, 0, 0]) */}
      <SaifeeMasjidPhotoAccurate
        isSelected={selectedId === saifeeMasjidId}
        showLabel={showLabels}
        onSelect={() => onSelectLandmark(saifeeMasjidId)}
      />

      {!osmMode && (
        <>

      {/* 2. SAIFEE PARK GATE (between Mubarak and Al Duvairat) */}
      <group
        position={[5, 0, 50]}
        rotation={[0, 0.08, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectLandmark('LANDMARK_Saifee_Park_Gate');
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        <mesh position={[-5.4, 3.0, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.6, 6.0, 2.0]} />
          <meshStandardMaterial
            map={textures.plasterMap}
            color="#e7dfd0"
            roughness={0.85}
            emissive={selectedId === 'LANDMARK_Saifee_Park_Gate' ? '#0284c7' : '#000000'}
            emissiveIntensity={selectedId === 'LANDMARK_Saifee_Park_Gate' ? 0.2 : 0}
          />
        </mesh>
        <mesh position={[5.4, 3.0, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.6, 6.0, 2.0]} />
          <meshStandardMaterial
            map={textures.plasterMap}
            color="#e7dfd0"
            roughness={0.85}
            emissive={selectedId === 'LANDMARK_Saifee_Park_Gate' ? '#0284c7' : '#000000'}
            emissiveIntensity={selectedId === 'LANDMARK_Saifee_Park_Gate' ? 0.2 : 0}
          />
        </mesh>
        <mesh position={[0, 5.4, 0]} castShadow>
          <boxGeometry args={[12.6, 1.15, 1.5]} />
          <meshStandardMaterial map={textures.concreteMap} color="#dcd4c6" roughness={0.85} />
        </mesh>
        <mesh position={[0, 5.45, 0.8]}>
          <boxGeometry args={[8.2, 0.78, 0.12]} />
          <meshStandardMaterial color="#18181b" roughness={0.45} />
        </mesh>
        <mesh position={[-8.2, 1.45, -1.6]} castShadow receiveShadow>
          <boxGeometry args={[3.0, 2.9, 2.6]} />
          <meshStandardMaterial map={textures.plasterMap} color="#d6d3cd" roughness={0.88} />
        </mesh>
        <mesh position={[-12, 1.1, 0]} castShadow receiveShadow>
          <boxGeometry args={[9.5, 2.2, 0.5]} />
          <meshStandardMaterial map={textures.concreteMap} color="#d4cec3" roughness={0.9} />
        </mesh>
        <mesh position={[11, 1.1, 0]} castShadow receiveShadow>
          <boxGeometry args={[7.5, 2.2, 0.5]} />
          <meshStandardMaterial map={textures.concreteMap} color="#d4cec3" roughness={0.9} />
        </mesh>

        {selectedId === 'LANDMARK_Saifee_Park_Gate' && (
          <mesh position={[0, 0.15, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[7.5, 8.6, 32]} />
            <meshBasicMaterial color="#0ea5e9" />
          </mesh>
        )}

        {showLabels && (
          <DomLabel
            position={[0, 8.2, 0]}
            distanceFactor={130}
            text="Saifee Park Gate"
            className={`px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap shadow-lg ${
              selectedId === 'LANDMARK_Saifee_Park_Gate'
                ? 'bg-amber-500 text-slate-950 ring-2 ring-white'
                : 'bg-slate-900/85 text-amber-200 border border-amber-500/40'
            }`}
          />
        )}
      </group>

      {/* 3. AL JAMEA TUS SAIFIYAH CAMPUS ([-80, 0, -104.0]) */}
      <group
        position={[-80, 0, -104.0]}
        rotation={[0, -0.35, 0]}
        scale={[0.85, 0.85, 0.85]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectLandmark('LANDMARK_Al_Jamea_tus_Saifiyah_PROXY');
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        <mesh position={[0, 0.12, 0]} receiveShadow>
          <boxGeometry args={[68, 0.24, 62]} />
          <meshStandardMaterial map={textures.concreteMap} color="#cfc8bc" roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.25, 2]} receiveShadow>
          <boxGeometry args={[26, 0.1, 24]} />
          <meshStandardMaterial color="#4b6b43" roughness={0.95} />
        </mesh>

        <mesh position={[0, 8.5, -22]} castShadow receiveShadow>
          <boxGeometry args={[62, 17, 15]} />
          <meshStandardMaterial
            map={textures.plasterMap}
            roughnessMap={textures.plasterRoughness}
            color="#ece3d2"
            roughness={0.86}
            emissive={selectedId === 'LANDMARK_Al_Jamea_tus_Saifiyah_PROXY' ? '#0284c7' : '#000000'}
            emissiveIntensity={selectedId === 'LANDMARK_Al_Jamea_tus_Saifiyah_PROXY' ? 0.18 : 0}
          />
        </mesh>
        <mesh position={[0, 18.2, -22]} castShadow>
          <cylinderGeometry args={[4.5, 4.8, 2.2, 20]} />
          <meshStandardMaterial color="#e0d6c3" roughness={0.8} />
        </mesh>
        <mesh position={[0, 19.6, -22]} castShadow>
          <sphereGeometry args={[4.4, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.4} />
        </mesh>

        <mesh position={[-24, 7.5, 4]} castShadow receiveShadow>
          <boxGeometry args={[14, 15, 38]} />
          <meshStandardMaterial map={textures.plasterMap} color="#eae1cf" roughness={0.86} />
        </mesh>
        <mesh position={[24, 7.5, 4]} castShadow receiveShadow>
          <boxGeometry args={[14, 15, 38]} />
          <meshStandardMaterial map={textures.plasterMap} color="#eae1cf" roughness={0.86} />
        </mesh>

        <mesh position={[0, 17.2, -22]}>
          <boxGeometry args={[62.4, 0.5, 15.4]} />
          <meshStandardMaterial color="#8c4a2e" roughness={0.85} />
        </mesh>
        <mesh position={[-24, 15.2, 4]}>
          <boxGeometry args={[14.4, 0.5, 38.4]} />
          <meshStandardMaterial color="#8c4a2e" roughness={0.85} />
        </mesh>
        <mesh position={[24, 15.2, 4]}>
          <boxGeometry args={[14.4, 0.5, 38.4]} />
          <meshStandardMaterial color="#8c4a2e" roughness={0.85} />
        </mesh>

        {selectedId === 'LANDMARK_Al_Jamea_tus_Saifiyah_PROXY' && (
          <mesh position={[0, 0.32, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[36, 38, 48]} />
            <meshBasicMaterial color="#0ea5e9" />
          </mesh>
        )}
        {showLabels && cameraMode === 'aerial' && (
          <DomLabel
            position={[0, 26, -12]}
            distanceFactor={160}
            text="Al Jamea Tus Saifiyah"
            className={`px-3 py-1 rounded-md text-xs font-bold whitespace-nowrap shadow-lg ${
              selectedId === 'LANDMARK_Al_Jamea_tus_Saifiyah_PROXY'
                ? 'bg-amber-500 text-slate-950 ring-2 ring-white'
                : 'bg-slate-900/85 text-amber-200 border border-amber-500/40'
            }`}
          />
        )}
      </group>
        </>
      )}
      {osmMode && gatePosition && (
        <group
          position={gatePosition}
          onClick={(e) => {
            e.stopPropagation();
            onSelectLandmark('saifee-masjid-gate');
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
          }}
        >
          <mesh position={[-4, 2.4, 0]}>
            <boxGeometry args={[0.8, 4.8, 0.8]} />
            <meshStandardMaterial color="#e7dfd0" roughness={0.85} />
          </mesh>
          <mesh position={[4, 2.4, 0]}>
            <boxGeometry args={[0.8, 4.8, 0.8]} />
            <meshStandardMaterial color="#e7dfd0" roughness={0.85} />
          </mesh>
          <mesh position={[0, 4.6, 0]}>
            <boxGeometry args={[8.8, 0.8, 1.0]} />
            <meshStandardMaterial color="#dcd4c6" roughness={0.85} />
          </mesh>
          {selectedId === 'saifee-masjid-gate' && (
            <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[6, 7, 32]} />
              <meshBasicMaterial color="#0ea5e9" />
            </mesh>
          )}
        </group>
      )}
    </group>
  );
}
