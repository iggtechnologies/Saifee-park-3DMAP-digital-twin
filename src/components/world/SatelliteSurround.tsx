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
  opacityRef,
}: {
  tile: TileSpec;
  opacityRef: React.RefObject<number>;
}) {
  const [tex, setTex] = useState<THREE.Texture | null>(() => tileTextureCache.get(tile.url) ?? null);
  const matRef = useRef<THREE.MeshBasicMaterial | null>(null);

  useEffect(() => {
    if (tileTextureCache.get(tile.url)) return;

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

  useFrame(() => {
    if (matRef.current) {
      matRef.current.opacity = opacityRef.current;
    }
  });

  if (!tex) return null;

  return (
    <mesh
      position={[tile.cx, -0.35, tile.cz]}
      rotation={[-Math.PI / 2, 0, 0]}
      scale={[tile.w, tile.h, 1]}
      geometry={sharedTileGeom}
      renderOrder={-2}
    >
      <meshBasicMaterial
        ref={matRef}
        map={tex}
        transparent
        opacity={1}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
});

interface SatelliteSurroundProps {
  visible: boolean;
  cameraMode: 'aerial' | 'first-person';
  qualityTier: QualityTier;
}

/**
 * Geo-aligned Esri World Imagery satellite tiles covering Marol & Andheri (~3.5–5.8 km).
 * Uses a persistent texture cache, imperative opacity updates (zero React re-renders during zoom),
 * and generous vertical separation (y = -0.35 vs base y = -0.80) to eliminate mobile z-fighting/blinking.
 */
export function SatelliteSurround({
  visible,
  cameraMode,
  qualityTier,
}: SatelliteSurroundProps) {
  const [activated, setActivated] = useState(false);
  const [shown, setShown] = useState(false);
  const opacityRef = useRef(0);
  const stateRef = useRef({ activated: false, shown: false });

  const radiusTiles = qualityTier === 'low' ? 1 : 2;
  const tiles = useMemo(() => buildTileGrid(radiusTiles), [radiusTiles]);

  useFrame(({ camera, controls }) => {
    const st = stateRef.current;
    if (!visible || cameraMode !== 'aerial') {
      opacityRef.current = 0;
      if (st.shown) {
        st.shown = false;
        setShown(false);
      }
      return;
    }

    const ctrl = controls as unknown as { target?: THREE.Vector3 } | null;
    const dist = ctrl?.target ? camera.position.distanceTo(ctrl.target) : camera.position.y;
    const nextOpacity = THREE.MathUtils.clamp((dist - 65) / 110, 0, 1);
    opacityRef.current = nextOpacity;

    if (!st.activated && dist >= 70) {
      st.activated = true;
      setActivated(true);
    }

    const shouldShow = nextOpacity > 0.02;
    if (shouldShow !== st.shown) {
      st.shown = shouldShow;
      setShown(shouldShow);
    }
  });

  if (!activated) return null;

  return (
    <group name="satellite-surround" visible={visible && cameraMode === 'aerial' && shown}>
      {tiles.map((tile) => (
        <SatelliteTile key={tile.key} tile={tile} opacityRef={opacityRef} />
      ))}
    </group>
  );
}
