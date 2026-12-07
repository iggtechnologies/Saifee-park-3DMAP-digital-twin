import { useEffect, useRef } from 'react';
import { AttributionControl, Map as MapLibreMap, Marker } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { ORIGIN_LAT, ORIGIN_LON, lonLatToXZ, xzToLonLat } from '../../utils/osmLoader';

export type GeoLevel = 'twin' | 'andheri' | 'mumbai' | 'earth';

export interface GeoCameraState {
  targetX: number;
  targetZ: number;
  bearingDeg: number;
  pitchDeg: number;
}

interface GeographicMapViewProps {
  level: Exclude<GeoLevel, 'twin'>;
  initialCamera: GeoCameraState;
  zoomSignal: { id: number; delta: number } | null;
  onZoomInToTwin: (state: GeoCameraState) => void;
  onLevelAutoChange: (level: Exclude<GeoLevel, 'twin'>) => void;
}

const PRESET_ZOOMS: Record<Exclude<GeoLevel, 'twin'>, { zoom: number; center: [number, number]; pitch: number }> = {
  andheri: { zoom: 15.2, center: [ORIGIN_LON, ORIGIN_LAT], pitch: 38 },
  mumbai: { zoom: 11.2, center: [72.8777, 19.076], pitch: 20 },
  earth: { zoom: 1.8, center: [72.8777, 19.076], pitch: 0 },
};

export default function GeographicMapView({
  level,
  initialCamera,
  zoomSignal,
  onZoomInToTwin,
  onLevelAutoChange,
}: GeographicMapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const ignoreMoveRef = useRef(false);
  const callbacksRef = useRef({ onZoomInToTwin, onLevelAutoChange });
  useEffect(() => {
    callbacksRef.current = { onZoomInToTwin, onLevelAutoChange };
  }, [onZoomInToTwin, onLevelAutoChange]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const [lon, lat] = xzToLonLat(initialCamera.targetX, initialCamera.targetZ);
    const preset = PRESET_ZOOMS[level];

    const map = new MapLibreMap({
      container: el,
      center: level === 'andheri' ? [lon, lat] : preset.center,
      zoom: level === 'andheri' ? 15.8 : preset.zoom,
      bearing: initialCamera.bearingDeg,
      pitch: level === 'andheri' ? Math.min(55, initialCamera.pitchDeg) : preset.pitch,
      maxPitch: 65,
      attributionControl: false,
      style: {
        version: 8,
        sources: {
          'esri-satellite': {
            type: 'raster',
            tiles: [
              'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
            ],
            tileSize: 256,
            maxzoom: 19,
            attribution: 'Tiles © Esri — Esri, Maxar, Earthstar Geographics, GIS User Community',
          },
          'esri-labels': {
            type: 'raster',
            tiles: [
              'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
            ],
            tileSize: 256,
            maxzoom: 18,
          },
        },
        layers: [
          {
            id: 'satellite-base',
            type: 'raster',
            source: 'esri-satellite',
          },
          {
            id: 'places-overlay',
            type: 'raster',
            source: 'esri-labels',
            paint: { 'raster-opacity': 0.85 },
          },
        ],
      },
    });

    map.addControl(new AttributionControl({ compact: true }), 'bottom-left');

    // Enable 3D Globe projection for Earth zoom-out
    map.on('style.load', () => {
      try {
        map.setProjection({ type: 'globe' });
      } catch {
        /* fallback to mercator if globe unsupported */
      }
    });

    // Anchor marker for Saifee Park / Saifee Masjid
    const markerEl = document.createElement('div');
    markerEl.className = 'flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-950/90 border border-amber-400 text-amber-300 text-[11px] font-bold shadow-lg cursor-pointer';
    markerEl.textContent = 'Saifee Park 3D';
    markerEl.onclick = () => {
      callbacksRef.current.onZoomInToTwin({
        targetX: 0,
        targetZ: 0,
        bearingDeg: map.getBearing(),
        pitchDeg: map.getPitch(),
      });
    };
    const marker = new Marker({ element: markerEl })
      .setLngLat([ORIGIN_LON, ORIGIN_LAT])
      .addTo(map);

    map.on('zoomend', () => {
      if (ignoreMoveRef.current) return;
      const z = map.getZoom();
      const c = map.getCenter();
      const [tx, tz] = lonLatToXZ(c.lng, c.lat);
      const distFromOrigin = Math.hypot(tx, tz);

      // Hand back to Level 1 Detailed 3D Digital Twin when zooming close to Saifee Park
      if (z >= 16.6 && distFromOrigin < 2000) {
        callbacksRef.current.onZoomInToTwin({
          targetX: tx,
          targetZ: tz,
          bearingDeg: (map.getBearing() + 360) % 360,
          pitchDeg: map.getPitch(),
        });
        return;
      }

      if (z >= 13.0) callbacksRef.current.onLevelAutoChange('andheri');
      else if (z >= 7.5) callbacksRef.current.onLevelAutoChange('mumbai');
      else callbacksRef.current.onLevelAutoChange('earth');
    });

    mapRef.current = map;
    return () => {
      marker.remove();
      map.remove();
      mapRef.current = null;
    };
    // Mount once per geographic session; preset transitions handled below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fly smoothly when user clicks a preset level button
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const preset = PRESET_ZOOMS[level];
    ignoreMoveRef.current = true;
    map.flyTo({
      center: preset.center,
      zoom: preset.zoom,
      pitch: preset.pitch,
      duration: 1100,
      essential: true,
    });
    const timer = window.setTimeout(() => {
      ignoreMoveRef.current = false;
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [level]);

  // Respond to MapControls +/- zoom buttons while in Geographic View
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !zoomSignal) return;
    const nextZoom = map.getZoom() + zoomSignal.delta;
    if (nextZoom >= 16.6) {
      const c = map.getCenter();
      const [tx, tz] = lonLatToXZ(c.lng, c.lat);
      if (Math.hypot(tx, tz) < 2000) {
        callbacksRef.current.onZoomInToTwin({
          targetX: tx,
          targetZ: tz,
          bearingDeg: (map.getBearing() + 360) % 360,
          pitchDeg: map.getPitch(),
        });
        return;
      }
    }
    map.easeTo({ zoom: Math.max(1.0, nextZoom), duration: 300 });
  }, [zoomSignal]);

  return (
    <div
      ref={containerRef}
      data-testid="geographic-map-view"
      className="absolute inset-0 z-10 w-full h-full bg-slate-950"
    />
  );
}
