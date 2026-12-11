// Unit tests for Masjid proximity detection (N/S/E/W approach, dismissal lock, exit+return reset).
import { createServer } from 'vite';
import { readFileSync } from 'node:fs';
import { record } from './lib.mjs';

const S = 'masjid-proximity';
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; record(S, name, ok, detail); };

try {
  const raw = readFileSync('public/data/saifee_park_osm.geojson', 'utf8');
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => JSON.parse(raw) });
  const { loadOsmWorld } = await server.ssrLoadModule('/src/utils/osmLoader.ts');
  const { findSaifeeMasjidBuilding } = await server.ssrLoadModule('/src/utils/masjidEntry.ts');
  const {
    INITIAL_PROXIMITY_STATE,
    DEFAULT_MASJID_PROXIMITY_RADIUS_M,
    evaluateMasjidProximity,
    distanceToMasjidMeters,
  } = await server.ssrLoadModule('/src/utils/masjidProximity.ts');

  const w = await loadOsmWorld();
  const masjid = findSaifeeMasjidBuilding(w.buildings);
  check('Saifee Masjid OSM building loaded', Boolean(masjid), masjid?.id);

  // Compute bounding box of the Masjid polygon to test all 4 cardinal directions
  const xs = masjid.polygon.map((p) => p[0]);
  const zs = masjid.polygon.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minZ = Math.min(...zs);
  const maxZ = Math.max(...zs);
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;

  // 1. Outside radius (50m away) does not trigger
  const far = evaluateMasjidProximity(INITIAL_PROXIMITY_STATE, cx, minZ - 50, masjid);
  check('outside radius does not auto-open', !far.shouldAutoOpen && !far.state.isNearby, `${far.distanceMeters.toFixed(1)}m`);

  // 2. Approach from North, South, East, West within 15m triggers once
  const approaches = [
    ['north', cx, minZ - 8],
    ['south', cx, maxZ + 8],
    ['east', maxX + 8, cz],
    ['west', minX - 8, cz],
  ];
  for (const [dir, px, pz] of approaches) {
    const dist = distanceToMasjidMeters(px, pz, masjid);
    const res = evaluateMasjidProximity(INITIAL_PROXIMITY_STATE, px, pz, masjid);
    check(`approach from ${dir} within ${DEFAULT_MASJID_PROXIMITY_RADIUS_M}m triggers`, dist <= DEFAULT_MASJID_PROXIMITY_RADIUS_M && res.shouldAutoOpen, `${dist.toFixed(1)}m`);
  }

  // 3. Moving slightly while nearby does NOT re-trigger
  const firstEnter = evaluateMasjidProximity(INITIAL_PROXIMITY_STATE, cx, minZ - 8, masjid);
  const jitterStep = evaluateMasjidProximity(firstEnter.state, cx + 0.5, minZ - 7.5, masjid);
  check('slight movement nearby does not re-trigger', !jitterStep.shouldAutoOpen && jitterStep.state.isNearby);

  // 4. Dismissal keeps it suppressed while staying nearby
  const dismissedState = { ...jitterStep.state, dismissedForVisit: true };
  const whileNearbyAfterDismiss = evaluateMasjidProximity(dismissedState, cx - 1, minZ - 6, masjid);
  check('dismissed journey does not reopen while nearby', !whileNearbyAfterDismiss.shouldAutoOpen && whileNearbyAfterDismiss.state.dismissedForVisit);

  // 5. Leaving beyond radius + buffer resets trigger, returning re-triggers
  const exited = evaluateMasjidProximity(whileNearbyAfterDismiss.state, cx, minZ - 30, masjid);
  check('leaving radius resets proximity state', !exited.state.isNearby && !exited.state.hasTriggeredForVisit && !exited.state.dismissedForVisit);
  const reEntered = evaluateMasjidProximity(exited.state, cx, minZ - 8, masjid);
  check('returning into radius re-triggers journey', reEntered.shouldAutoOpen);
} finally {
  await server.close();
}

process.exit(failed ? 1 : 0);
