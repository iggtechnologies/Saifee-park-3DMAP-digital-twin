// Routing classification of landmarks, computed from the real OSM data in public/data (no browser needed).
import { createServer } from 'vite';
import { readFileSync } from 'node:fs';
import { record } from './lib.mjs';

const S = 'routing';
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; record(S, name, ok, detail); };

try {
  const raw = readFileSync('public/data/saifee_park_osm.geojson', 'utf8');
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => JSON.parse(raw) });
  const { loadOsmWorld } = await server.ssrLoadModule('/src/utils/osmLoader.ts');
  const w = await loadOsmWorld();
  const by = (re) => w.landmarks.filter((l) => re.test(l.name));

  check('every landmark has a routing status', w.landmarks.every((l) => ['routable', 'area-label', 'no-road-link'].includes(l.routing)), `${w.landmarks.length} landmarks`);
  check('every landmark has a road distance', w.landmarks.every((l) => Number.isFinite(l.roadDistance)));

  const counts = {};
  for (const l of w.landmarks) counts[l.routing] = (counts[l.routing] ?? 0) + 1;
  check('most landmarks are routable', (counts.routable ?? 0) > w.landmarks.length / 2, JSON.stringify(counts));

  for (const [label, re] of [['Emerald', /emerald/i], ['CGI', /\bcgi\b/i]]) {
    const hits = by(re);
    check(`${label} exists as a landmark`, hits.length > 0);
    check(`${label} is flagged as having no road link (not silently routed)`, hits.length > 0 && hits.every((l) => l.routing === 'no-road-link'), hits.map((l) => l.routing).join(','));
  }

  const fatemi = by(/fatemi/i);
  check('Fatemi Mohalla exists', fatemi.length > 0);
  check('Fatemi Mohalla is an area label, not a destination', fatemi.length > 0 && fatemi.every((l) => l.routing === 'area-label'), fatemi.map((l) => l.routing).join(','));

  const mosque = by(/saifee masjid/i);
  check('Saifee Masjid is routable', mosque.length > 0 && mosque.every((l) => l.routing === 'routable'), mosque.map((l) => l.routing).join(','));

  // Every routable landmark must connect to the same network: a node it reaches must be in the largest component.
  const adj = new Map(w.roadNodes.map((n) => [n.id, []]));
  for (const e of w.roadEdges) { adj.get(e.from)?.push(e.to); adj.get(e.to)?.push(e.from); }
  const seen = new Set();
  let main = new Set();
  for (const n of w.roadNodes) {
    if (seen.has(n.id)) continue;
    const comp = new Set([n.id]);
    const st = [n.id];
    seen.add(n.id);
    while (st.length) for (const y of adj.get(st.pop()) ?? []) if (!seen.has(y)) { seen.add(y); comp.add(y); st.push(y); }
    if (comp.size > main.size) main = comp;
  }
  const bad = w.landmarks.filter((l) => l.routing === 'routable' && !main.has(l.nearestNodeId));
  check('every routable landmark is on the main road network', bad.length === 0, bad.map((l) => l.name).join(', '));
} catch (e) {
  failed++;
  record(S, 'routing test ran without error', false, String(e).slice(0, 160));
} finally {
  await server.close();
  process.exit(failed ? 1 : 0);
}
