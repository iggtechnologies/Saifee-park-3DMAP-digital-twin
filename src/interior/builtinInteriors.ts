import type { Interior } from './types';

/**
 * Interiors that ship with the website as static files (no interior API server needed), so they also work on the
 * static Vercel deployment and inside the Flutter WebView. The GLB is NOT imported or bundled: it is only fetched
 * by the viewer when "Interior View" is opened.
 */

/** OpenStreetMap way of the Saifee Masjid building (building=mosque). Same id as its landmark in osmLoader. */
export const SAIFEE_MASJID_BUILDING_ID = 'way/356531814';

export const MADRESA_SCAN_URL = '/models/madresa_scan.glb';

export const BUILTIN_INTERIORS: Interior[] = [
  {
    id: 'builtin-madresa-scan',
    buildingId: SAIFEE_MASJID_BUILDING_ID,
    buildingName: 'Saifee Masjid',
    floor: 0,
    floorLabel: 'Madresa scan',
    createdAt: '2026-12-10T00:00:00.000Z',
    rooms: [],
    video: null,
    notes: 'Real 3D scan exported by masjid-converter/export-glb.mjs (17 textured parts, units: feet).',
    status: 'ready',
    builtin: true,
    model: {
      file: 'madresa_scan.glb',
      url: MADRESA_SCAN_URL,
      native: true,
      bytes: 11441668,
      source: 'GLB',
      originalName: 'madresa_scan.glb',
      warnings: [],
      stats: { triangles: 303859, meshes: 17, textures: 17 },
    },
  },
];
