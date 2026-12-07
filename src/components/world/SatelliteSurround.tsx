import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { lonLatToXZ } from '../../utils/osmLoader';
import type { QualityTier } from '../../utils/deviceProfile';

// Same anchor as osmLoader.ts (Saifee Masjid, Marol, Mumbai)
const ORIGIN_LAT = 19.11413;
const ORIGIN_LON = 72.875916;
const ZOOM = 15;

interface TileSpec {
  key: string;
  tx: number;
  ty: number;
  cx: number;
  cz: number;
  w: number;
  h: number;
  url: string;
}

function lonToTileX(lon: number, z: number): number {
  return Math.floor(((lon + 180) / 360) * 2 ** z);
}

function latToTileY(lat: number, z: number): number {
  const rad = (lat * Math.PI) / 180;
  return Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * 2 ** z);
}

function tileXToLon(tx: number, z: number): number {
  return (tx / 2 ** z) * 360 - 180;
}

function tileYToLat(ty: number, z: number): number {
  const n = Math.PI - (2 * Math.PI * ty) / 2 ** z;
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

function buildTileGrid(radiusTiles: number): TileSpec[] {
  const cxTile = lonToTileX(ORIGIN_LON, ZOOM);
  const cyTile = latToTileY(ORIGIN_LAT, ZOOM);
  const tiles: TileSpec[] = [];

  for (let dy = -radiusTiles; dy <= radiusTiles; dy++) {
    for (let dx = -radiusTiles; dx <= radiusTiles; dx++) {
      const tx = cxTile + dx;
      const ty = cyTile + dy;
      const [x0, z0] = lonLatToXZ(tileXToLon(tx, ZOOM), tileYToLat(ty, ZOOM));
      const [x1, z1] = lonLatToXZ(tileXToLon(tx + 1, ZOOM), tileYToLat(ty + 1, ZOOM));
      tiles.push({
        key: `${ZOOM}-${tx}-${ty}`,
        tx,
        ty,
        cx: (x0 + x1) / 2,
        cz: (z0 + z1) / 2,
        w: Math.abs(x1 - x0),
        h: Math.abs(z1 - z0),
        url: `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${ZOOM}/${ty}/${tx}`,
      });
    }
  }
  return tiles;
}

function SatelliteTile({
  tile,
  opacity,
}: {
  tile: TileSpec;
  opacity: number;
}) {
  const [tex, setTex] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    let active = true;
    let loaded: THREE.Texture | null = null;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(
      tile.url,
      (t) => {
        if (!active) {
          t.dispose();
          return;
        }
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        loaded = t;
        setTex(t);
      },
      undefined,
      () => {
        // Offline or network-blocked environments silently fall back to the base ground plane.
      },
    );
    return () => {
      active = false;
      loaded?.dispose();
    };
  }, [tile.url]);

  if (!tex) return null;

  return (
    <mesh position={[tile.cx, -0.055, tile.cz]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[tile.w + 1.5, tile.h + 1.5]} />
      <meshBasicMaterial map={tex} transparent opacity={opacity} depthWrite={false} />
    </mesh>
  );
}

interface SatelliteSurroundProps {
  visible: boolean;
  cameraMode: 'aerial' | 'first-person';
  qualityTier: QualityTier;
  onBlendChange?: (opacity: number) => void;
}

/**
 * Progressive Esri World Imagery satellite tiles covering Marol & Andheri (~3.5–5.8 km).
 * Only fetches and fades in when the user zooms out in Aerial mode.
 */
export function SatelliteSurround({
  visible,
  cameraMode,
  qualityTier,
  onBlendChange,
}: SatelliteSurroundProps) {
  const [enabled, setEnabled] = useState(false);
  const [opacity, setOpacity] = useState(0);
  const stateRef = useRef({ lastCheck: -1, enabled: false, opacity: 0 });

  const radiusTiles = qualityTier === 'low' ? 1 : 2; // 3x3 (~3.5 km) or 5x5 (~5.8 km)
  const tiles = useMemo(() => buildTileGrid(radiusTiles), [radiusTiles]);

  useFrame(({ camera, controls, clock }) => {
    const now = clock.elapsedTime;
    const st = stateRef.current;
    if (st.lastCheck >= 0 && now - st.lastCheck < 0.2) return;
    st.lastCheck = now;

    if (!visible || cameraMode !== 'aerial') {
      if (st.enabled || st.opacity !== 0) {
        st.enabled = false;
        st.opacity = 0;
        setEnabled(false);
        setOpacity(0);
        onBlendChange?.(0);
      }
      return;
    }

    const ctrl = controls as unknown as { target?: THREE.Vector3 } | null;
    const dist = ctrl?.target ? camera.position.distanceTo(ctrl.target) : camera.position.y;
    const nextOpacity = Number(THREE.MathUtils.clamp((dist - 105) / 115, 0, 1).toFixed(2));
    const nextEnabled = dist >= 100;

    if (nextEnabled !== st.enabled) {
      st.enabled = nextEnabled;
      setEnabled(nextEnabled);
    }
    if (Math.abs(nextOpacity - st.opacity) >= 0.05 || (nextOpacity === 0 && st.opacity !== 0) || (nextOpacity === 1 && st.opacity !== 1)) {
      st.opacity = nextOpacity;
      setOpacity(nextOpacity);
      onBlendChange?.(nextOpacity);
    }
  });

  if (!visible || !enabled || opacity <= 0.01) return null;

  return (
    <group name="satellite-surround">
      {tiles.map((tile) => (
        <SatelliteTile key={tile.key} tile={tile} opacity={opacity} />
      ))}
    </group>
  );
}
