// Persistence and recovery: data must survive restarts and a corrupt index must not lose files.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { writeFixtures } from './fixtures.mjs';
import { importInterior, record, upload, withServer } from './lib.mjs';

const S = 'persistence';
const F = writeFixtures();
const rd = (p) => readFileSync(p);
const dataDir = mkdtempSync(join(tmpdir(), 'saifee-persist-'));
let firstId = '';
let count = 0;

await withServer(async ({ base }) => {
  const up = (await upload(base, 'model', 'room.glb', rd(F.glb))).json;
  const imp = await importInterior(base, { buildingId: 'bldg-A', floor: 0, modelUploadId: up.uploadId });
  firstId = imp.json.id;
  const up2 = (await upload(base, 'model', 'room-b.glb', rd(F.glb2))).json;
  await importInterior(base, { buildingId: 'bldg-B', floor: 0, modelUploadId: up2.uploadId });
  count = (await (await fetch(`${base}/api/interiors`)).json()).interiors.length;
  record(S, 'two interiors stored before restart', count === 2);
}, { dataDir });

await withServer(async ({ base }) => {
  const list = (await (await fetch(`${base}/api/interiors`)).json()).interiors;
  record(S, 'interiors survive a server restart', list.length === count && list.some((i) => i.id === firstId), `${list.length}/${count}`);
  const g = await fetch(`${base}/api/interiors/${firstId}/files/model.glb`);
  record(S, 'assets still downloadable after restart', g.status === 200 && Buffer.from(await g.arrayBuffer()).equals(rd(F.glb)));
  const up = (await upload(base, 'model', 'x.glb', rd(F.glb2))).json;
  const imp = await importInterior(base, { buildingId: 'bldg-A', floor: 2, modelUploadId: up.uploadId });
  const after = (await (await fetch(`${base}/api/interiors`)).json()).interiors;
  record(S, 'new import after restart preserves earlier assets', imp.status === 201 && after.length === count + 1 && after.some((i) => i.id === firstId));
  writeFileSync(join(dataDir, 'index.json'), '{ not json');
}, { dataDir });

await withServer(async ({ base }) => {
  record(S, 'server starts even if index.json is corrupt', (await fetch(`${base}/api/health`)).status === 200);
  record(S, 'corrupt index is quarantined, not deleted', readdirSync(dataDir).some((f) => f.startsWith('index.json.corrupt-')));
}, { dataDir });

// Interrupted upload: client aborts mid-stream; the server must survive and leave no usable partial record.
await withServer(async ({ base, dataDir: d }) => {
  const ac = new AbortController();
  const big = Buffer.alloc(8 * 1024 * 1024, 7);
  const p = fetch(`${base}/api/uploads?kind=model&name=big.glb`, { method: 'POST', body: big, signal: ac.signal, headers: { 'content-type': 'application/octet-stream' } }).catch(() => 'aborted');
  setTimeout(() => ac.abort(), 5);
  await p;
  await new Promise((r) => setTimeout(r, 300));
  record(S, 'server survives an aborted upload', (await fetch(`${base}/api/health`)).status === 200);
  const list = (await (await fetch(`${base}/api/interiors`)).json()).interiors;
  record(S, 'aborted upload creates no interior record', list.length === 0);
  void d;
});
