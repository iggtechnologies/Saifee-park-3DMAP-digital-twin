// Core logic checks that do not need a browser: routing, collision, building plan, geometry budget.
// usage: node claude-tools/test_core.mjs
import { createServer } from 'vite';
import { readFileSync } from 'node:fs';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const results = [];
const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${detail}`);
};

try {
  const raw = readFileSync('public/data/saifee_park_osm.geojson', 'utf8');
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => JSON.parse(raw) });

  const { loadOsmWorld } = await server.ssrLoadModule('/src/utils/osmLoader.ts');
  const routing = await server.ssrLoadModule('/src/utils/routing.ts');
  const collision = await server.ssrLoadModule('/src/utils/collision.ts');
  const plan = await server.ssrLoadModule('/src/utils/buildingPlan.ts');
  const markers = await server.ssrLoadModule('/src/data/ezziMarkers.ts');

  const world = await loadOsmWorld();
  routing.setActiveRoadGraph(world.roadNodes, world.roadEdges);
  collision.setOsmColliders(world.buildings, world.bounds);
  check('world loads', world.buildings.length > 400 && world.roads.length > 300,
    `${world.buildings.length} buildings, ${world.roads.length} roads, ${world.landuse.length} landuse`);

  // Routing: masjid -> every landmark, count failures
  const masjid = world.landmarks.find((l) => /saifee masjid/i.test(l.name));
  let ok = 0, fail = [];
  for (const lm of world.landmarks) {
    if (lm === masjid) continue;
    const r = routing.findShortestRoute(masjid.nearestNodeId, lm.nearestNodeId);
    if (r && r.points && r.points.length >= 2) ok++; else fail.push(lm.name);
  }
  const total = ok + fail.length;
  check('routing masjid -> landmarks', ok / total > 0.9, `${ok}/${total} reachable; unreachable sample: ${fail.slice(0, 5).join(', ')}`);

  const gate = world.landmarks.find((l) => l.category === 'gate');
  const kb = world.landmarks.find((l) => l.id === 'pdf-kohinoor-bakery');
  const r2 = routing.findShortestRoute(gate.nearestNodeId, kb.nearestNodeId);
  check('routing gate -> Kohinoor Bakery', !!r2 && r2.points.length > 1, r2 ? `${Math.round(r2.totalDistanceMeters)} m, ${r2.steps.length} steps` : 'no route');

  // Ezzi markers
  check('Ezzi markers are approximate', kb.accuracy === 'approximate' && /APPROXIMATE/.test(kb.sourceNote),
    `Kohinoor at (${kb.position[0]}, ${kb.position[2]})`);
  check('10 PDF markers present', markers.PDF_DERIVED_MARKERS.length === 10);

  // Collision: points well inside footprints must be pushed out of the AABB; open road stays put
  let inside = 0, pushed = 0;
  for (const b of world.buildings.slice(0, 400)) {
    if (b.isSaifeeMasjid) continue;
    const [x, z] = b.center;
    inside++;
    const [rx, rz] = collision.resolvePlayerCollision(x, z);
    if (Math.hypot(rx - x, rz - z) > 0.5) pushed++;
  }
  check('collision pushes player out of buildings', pushed / inside > 0.95, `${pushed}/${inside}`);
  const gp = gate.walkPosition;
  const [gx, gz] = collision.resolvePlayerCollision(gp[0], gp[2]);
  check('gate walk spawn is free', Math.hypot(gx - gp[0], gz - gp[2]) < 0.2, `spawn (${gp[0].toFixed(1)}, ${gp[2].toFixed(1)}) -> (${gx.toFixed(1)}, ${gz.toFixed(1)})`);
  const mid = world.roadNodes[Math.floor(world.roadNodes.length / 2)].position;
  const [mx, mz] = collision.resolvePlayerCollision(mid[0], mid[1]);
  check('mid-road point is free', Math.hypot(mx - mid[0], mz - mid[1]) < 0.2);

  // Building plan + geometry budget
  const t0 = performance.now();
  const p = plan.planBuildings(world);
  const ms = performance.now() - t0;
  const counts = {};
  for (const v of p.info.values()) counts[v.arch] = (counts[v.arch] || 0) + 1;
  const m = p.meshes;
  const accs = [...Object.values(m.walls), m.shops, m.trim, m.roof, m.parts];
  const tris = accs.reduce((s, a) => s + a.idx.length / 3, 0);
  const verts = accs.reduce((s, a) => s + a.pos.length / 3, 0);
  check('building plan builds', p.info.size > 400, `${p.info.size} buildings in ${ms.toFixed(0)} ms`);
  console.log('      archetypes:', JSON.stringify(counts));
  console.log(`      geometry: ${(tris / 1000).toFixed(0)}k triangles, ${(verts / 1000).toFixed(0)}k vertices; balconies ${m.stats.balconies}, tanks ${m.stats.tanks}`);
  check('archetype variety (>=5 types used)', Object.keys(counts).length >= 5);
  check('triangle budget < 1.5M', tris < 1.5e6, `${(tris / 1e6).toFixed(2)}M`);
  const lv = [...p.info.values()].map((v) => v.levels);
  console.log(`      storeys: min ${Math.min(...lv)}, max ${Math.max(...lv)}, mean ${(lv.reduce((a, b) => a + b, 0) / lv.length).toFixed(1)}`);
} catch (e) {
  console.log('FAIL  test crashed', e && e.stack ? e.stack.split('\n').slice(0, 6).join('\n') : e);
  results.push(false);
} finally {
  await server.close();
  console.log(results.every(Boolean) ? 'ALL PASS' : `FAILED ${results.filter((x) => !x).length}`);
  process.exit(results.every(Boolean) ? 0 : 1);
}
