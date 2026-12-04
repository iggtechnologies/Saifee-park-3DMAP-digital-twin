import { createServer } from 'vite';
import { readFileSync } from 'node:fs';
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
  const raw = readFileSync('public/data/saifee_park_osm.geojson', 'utf8');
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => JSON.parse(raw) });
  const { loadOsmWorld } = await server.ssrLoadModule('/src/utils/osmLoader.ts');
  const w = await loadOsmWorld();
  const adj = new Map(w.roadNodes.map((n) => [n.id, []]));
  for (const e of w.roadEdges) { adj.get(e.from)?.push(e.to); adj.get(e.to)?.push(e.from); }
  const comp = new Map(); let c = 0; const sizes = [];
  for (const n of w.roadNodes) { if (comp.has(n.id)) continue; let s = 0; const st = [n.id]; comp.set(n.id, c);
    while (st.length) { const x = st.pop(); s++; for (const y of adj.get(x) || []) if (!comp.has(y)) { comp.set(y, c); st.push(y); } }
    sizes.push(s); c++; }
  const main = sizes.indexOf(Math.max(...sizes));
  console.log('components', sizes.length, 'main size', sizes[main], 'of', w.roadNodes.length, 'nodes');
  const nodeById = new Map(w.roadNodes.map((n) => [n.id, n]));
  for (const lm of w.landmarks) {
    if (comp.get(lm.nearestNodeId) === main) continue;
    const n = nodeById.get(lm.nearestNodeId);
    let best = Infinity; for (const r of w.roadNodes) if (comp.get(r.id) === main) best = Math.min(best, Math.hypot(r.position[0]-lm.position[0], r.position[1]-lm.position[2]));
    console.log('OFF-MAIN', lm.name, lm.category, 'pos', lm.position.map(v=>Math.round(v)).join(','), 'nearest node comp size', sizes[comp.get(lm.nearestNodeId)], 'dist to nearest main-component node', Math.round(best), 'm');
  }
  const cats = {}; for (const l of w.landmarks) cats[l.category] = (cats[l.category]||0)+1; console.log('categories', JSON.stringify(cats));
} finally { await server.close(); process.exit(0); }
