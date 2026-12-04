import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { lonLatToXZ } from '../../utils/osmLoader';

const CENTER_LAT = 19.11413;
const CENTER_LON = 72.875916;
const ZOOM = 18;
const GRID_RADIUS = 2; // 5x5 grid = ~760m x 760m centered on Saifee Masjid

function lonLatToTile(lon: number, lat: number, zoom: number): [number, number] {
  const n = Math.pow(2, zoom);
  const x = Math.floor(((lon + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n,
  );
  return [x, y];
}

function tileToLonLatBounds(
  tx: number,
  ty: number,
  zoom: number,
): { west: number; east: number; north: number; south: number } {
  const n = Math.pow(2, zoom);
  const west = (tx / n) * 360 - 180;
  const east = ((tx + 1) / n) * 360 - 180;
  const north = (Math.atan(Math.sinh(Math.PI * (1 - (2 * ty) / n))) * 180) / Math.PI;
  const south = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (ty + 1)) / n))) * 180) / Math.PI;
  return { west, east, north, south };
}

interface SatelliteTileSpec {
  key: string;
  url: string;
  centerX: number;
  centerZ: number;
  width: number;
  depth: number;
}

function SatelliteTileMesh({ tile }: { tile: SatelliteTileSpec }) {
  const [texture, setTexture] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    let mounted = true;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(
      tile.url,
      (tex) => {
        if (!mounted) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        setTexture(tex);
      },
      undefined,
      () => {
        // Silently ignore failed tile load (fallback ground stays visible)
      },
    );
    return () => {
      mounted = false;
    };
  }, [tile.url]);

  useEffect(() => {
    return () => {
      texture?.dispose();
    };
  }, [texture]);

  if (!texture) return null;

  return (
    <mesh
      position={[tile.centerX, 0.005, tile.centerZ]}
      rotation={[-Math.PI / 2, 0, 0]}
      receiveShadow
    >
      <planeGeometry args={[tile.width, tile.depth]} />
      <meshStandardMaterial map={texture} roughness={0.95} metalness={0} />
    </mesh>
  );
}

/**
 * Renders georeferenced Esri World Imagery satellite tiles aligned 1:1
 * with the local OSM meter coordinate system.
 */
export function SatelliteGround({ visible }: { visible: boolean }) {
  const tiles = useMemo<SatelliteTileSpec[]>(() => {
    const [cx, cy] = lonLatToTile(CENTER_LON, CENTER_LAT, ZOOM);
    const list: SatelliteTileSpec[] = [];
    for (let dx = -GRID_RADIUS; dx <= GRID_RADIUS; dx++) {
      for (let dy = -GRID_RADIUS; dy <= GRID_RADIUS; dy++) {
        const tx = cx + dx;
        const ty = cy + dy;
        const { west, east, north, south } = tileToLonLatBounds(tx, ty, ZOOM);
        const [minX, minZ] = lonLatToXZ(west, north);
        const [maxX, maxZ] = lonLatToXZ(east, south);
        list.push({
          key: `${ZOOM}_${tx}_${ty}`,
          url: `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${ZOOM}/${ty}/${tx}`,
          centerX: (minX + maxX) / 2,
          centerZ: (minZ + maxZ) / 2,
          width: Math.abs(maxX - minX),
          depth: Math.abs(maxZ - minZ),
        });
      }
    }
    return list;
  }, []);

  if (!visible) return null;

  return (
    <group name="satellite-ground">
      {tiles.map((tile) => (
        <SatelliteTileMesh key={tile.key} tile={tile} />
      ))}
    </group>
  );
}
