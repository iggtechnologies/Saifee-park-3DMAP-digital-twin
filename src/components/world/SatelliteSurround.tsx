import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { lonLatToXZ } from '../../utils/osmLoader';
import type { QualityTier } from '../../utils/deviceProfile';

// Same anchor as osmLoader.ts (Saifee Masjid, Marol, Mumbai)
const ORIGIN_LAT = 19.11413;
const ORIGIN_LON = 72.875916;
const ZOOM = 15;
const MAX_CACHED_TILES = 25;

// Persistent module-level cache so zooming in/out or switching modes never re-downloads tiles.
const tileTextureCache = new Map<string, THREE.Texture>();
const sharedTileGeom = new THREE.PlaneGeometry(1, 1);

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

function setCachedTexture(url: string, tex: THREE.Texture) {
  if (tileTextureCache.size >= MAX_CACHED_TILES && !tileTextureCache.has(url)) {
    const oldestKey = tileTextureCache.keys().next().value;
    if (oldestKey) {
      tileTextureCache.get(oldestKey)?.dispose();
      tileTextureCache.delete(oldestKey);
    }
  }
  tileTextureCache.set(url, tex);
}

const SatelliteTile = memo(function SatelliteTile({
  tile,
  opacity,
}: {
  tile: TileSpec;
  opacity: number;
}) {
  const [tex, setTex] = useState<THREE.Texture | null>(() => tileTextureCache.get(tile.url) ?? null);

  useEffect(() => {
    const existing = tileTextureCache.get(tile.url);
    if (existing) {
      return;
    }

    let active = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');

    const attemptLoad = (retriesLeft: number) => {
      if (!active) return;
      loader.load(
        tile.url,
        (t) => {
          if (!active) {
            t.dispose();
            return;
          }
          t.colorSpace = THREE.SRGBColorSpace;
          t.wrapS = THREE.ClampToEdgeWrapping;
          t.wrapT = THREE.ClampToEdgeWrapping;
          t.minFilter = THREE.LinearMipmapLinearFilter;
          t.magFilter = THREE.LinearFilter;
          t.anisotropy = 4;
          setCachedTexture(tile.url, t);
          setTex(t);
        },
        undefined,
        () => {
          if (!active || retriesLeft <= 0) return;
          timer = setTimeout(() => attemptLoad(retriesLeft - 1), 1500);
        },
      );
    };

    attemptLoad(2);

    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [tile.url]);

  if (!tex) return null;

  return (
    <mesh
      position={[tile.cx, -0.05, tile.cz]}
      rotation={[-Math.PI / 2, 0, 0]}
      scale={[tile.w, tile.h, 1]}
      geometry={sharedTileGeom}
      renderOrder={-2}
    >
      <meshBasicMaterial
        map={tex}
        transparent
        opacity={opacity}
        depthWrite={false}
        polygonOffset
        polygonOffsetFactor={-1}
        polygonOffsetUnits={-1}
      />
    </mesh>
  );
});

interface SatelliteSurroundProps {
  visible: boolean;
  cameraMode: 'aerial' | 'first-person';
  qualityTier: QualityTier;
  onBlendChange?: (opacity: number) => void;
}

/**
 * Geo-aligned Esri World Imagery satellite tiles covering Marol & Andheri (~3.5–5.8 km).
 * Uses a persistent texture cache and sits cleanly below UrbanGround (y = -0.18, renderOrder = -2)
 * with zero tile overlap to eliminate z-fighting and prevent disappearing on zoom/pan.
 */
export function SatelliteSurround({
  visible,
  cameraMode,
  qualityTier,
  onBlendChange,
}: SatelliteSurroundProps) {
  const [activated, setActivated] = useState(false);
  const [opacity, setOpacity] = useState(0);
  const stateRef = useRef({ lastCheck: -1, activated: false, opacity: 0 });

  const radiusTiles = qualityTier === 'low' ? 1 : 2; // 3x3 (~3.5 km) or 5x5 (~5.8 km)
  const tiles = useMemo(() => buildTileGrid(radiusTiles), [radiusTiles]);

  useFrame(({ camera, controls, clock }) => {
    const now = clock.elapsedTime;
    const st = stateRef.current;
    if (st.lastCheck >= 0 && now - st.lastCheck < 0.15) return;
    st.lastCheck = now;

    if (!visible || cameraMode !== 'aerial') {
      if (st.opacity !== 0) {
        st.opacity = 0;
        setOpacity(0);
        onBlendChange?.(0);
      }
      return;
    }

    const ctrl = controls as unknown as { target?: THREE.Vector3 } | null;
    const dist = ctrl?.target ? camera.position.distanceTo(ctrl.target) : camera.position.y;

    // Smooth fade-in from 65m to 180m so satellite context stays stable during pan/zoom.
    const nextOpacity = Number(THREE.MathUtils.clamp((dist - 65) / 115, 0, 1).toFixed(2));
    if (!st.activated && dist >= 75) {
      st.activated = true;
      setActivated(true);
    }

    if (
      Math.abs(nextOpacity - st.opacity) >= 0.04 ||
      (nextOpacity === 0 && st.opacity !== 0) ||
      (nextOpacity === 1 && st.opacity !== 1)
    ) {
      st.opacity = nextOpacity;
      setOpacity(nextOpacity);
      onBlendChange?.(nextOpacity);
    }
  });

  if (!activated) return null;

  return (
    <group name="satellite-surround" visible={visible && cameraMode === 'aerial' && opacity > 0.01}>
      {tiles.map((tile) => (
        <SatelliteTile key={tile.key} tile={tile} opacity={opacity} />
      ))}
    </group>
  );
}
