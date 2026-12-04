// Import, association, duplicates and file-serving tests.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { writeFixtures } from './fixtures.mjs';
import { importInterior, record, upload, withServer } from './lib.mjs';

const S = 'import';
const F = writeFixtures();
const rd = (p) => readFileSync(p);
const VIDEO = join(F.glb, '..', 'walkthrough-mpeg4.mp4');
const J = { 'content-type': 'application/json' };

await withServer(async ({ base, dataDir }) => {
  const g1 = (await upload(base, 'model', 'room.glb', rd(F.glb))).json;
  const rp = (await upload(base, 'model', 'room.roomplan.json', rd(F.roomplan))).json;
  const vid = existsSync(VIDEO) ? (await upload(base, 'video', 'walkthrough.mp4', rd(VIDEO))).json : null;

  let imp = await importInterior(base, { buildingId: 'bldg-A', buildingName: 'Mubarak manzil', floor: 0, modelUploadId: g1.uploadId, videoUploadId: vid?.uploadId, rooms: [{ name: 'Living room', position: [0, 1, 0], videoStartSec: 0 }] });
  record(S, 'import succeeds', imp.status === 201 && imp.json.status === 'ready', imp.json.error ?? '');
  const first = imp.json;
  record(S, 'asset is associated with the selected building and floor', first.buildingId === 'bldg-A' && first.floor === 0 && first.model?.file === 'model.glb');
  record(S, 'asset files exist on disk', existsSync(join(dataDir, first.id, 'model.glb')) && (!vid || existsSync(join(dataDir, first.id, first.video.file))));
  record(S, 'room name + video timestamp stored', first.rooms[0].name === 'Living room' && first.rooms[0].videoStartSec === 0);

  imp = await importInterior(base, { buildingId: 'bldg-A', floor: 0, modelUploadId: g1.uploadId });
  record(S, 'consumed upload cannot be imported twice (410)', imp.status === 410, imp.json.error?.slice(0, 60));

  let dup = (await upload(base, 'model', 'copy.glb', rd(F.glb))).json;
  record(S, 'upload step flags an already-imported model', dup.duplicates.length === 1);
  imp = await importInterior(base, { buildingId: 'bldg-A', floor: 0, modelUploadId: dup.uploadId });
  record(S, 'duplicate for same building+floor refused (409)', imp.status === 409, imp.json.error?.slice(0, 60));

  dup = (await upload(base, 'model', 'copy.glb', rd(F.glb))).json;
  imp = await importInterior(base, { buildingId: 'bldg-A', floor: 1, floorLabel: 'First floor', modelUploadId: dup.uploadId });
  record(S, 'same model on a different floor is allowed', imp.status === 201 && imp.json.floorLabel === 'First floor');

  imp = await importInterior(base, { buildingId: 'bldg-B', buildingName: 'Al Duvairat', floor: 0, modelUploadId: rp.uploadId });
  record(S, 'RoomPlan JSON import: GLB generated + rooms listed', imp.status === 201 && imp.json.model.source === 'roomplan-json' && imp.json.rooms.length === 1);

  const empty = (await upload(base, 'model', 'empty.glb', rd(F.emptyGlb))).json;
  imp = await importInterior(base, { buildingId: 'bldg-C', floor: 0, modelUploadId: empty.uploadId });
  record(S, 'invalid upload refused at import (422)', imp.status === 422, imp.json.error?.slice(0, 60));
  imp = await importInterior(base, { buildingId: '', floor: 0, modelUploadId: 'x' });
  record(S, 'missing building refused (400)', imp.status === 400);
  imp = await importInterior(base, { buildingId: 'bldg-A', floor: 'abc' });
  record(S, 'invalid floor refused (400)', imp.status === 400);
  imp = await importInterior(base, { buildingId: 'bldg-A', floor: 3 });
  record(S, 'import without any file refused (400)', imp.status === 400);

  const cnt = async (b) => (await (await fetch(`${base}/api/interiors?building=${b}`)).json()).interiors.length;
  record(S, 'listing is filtered per building', (await cnt('bldg-A')) === 2 && (await cnt('bldg-B')) === 1 && (await cnt('bldg-C')) === 0);

  const g = await fetch(`${base}/api/interiors/${first.id}/files/model.glb`);
  record(S, 'model downloads byte-identical', g.status === 200 && Buffer.from(await g.arrayBuffer()).equals(rd(F.glb)));
  if (vid) {
    const rg = await fetch(`${base}/api/interiors/${first.id}/files/${first.video.file}`, { headers: { range: 'bytes=0-99' } });
    record(S, 'video supports HTTP Range (206) for seeking', rg.status === 206 && (await rg.arrayBuffer()).byteLength === 100);
  }
  record(S, 'path traversal in file name blocked', (await fetch(`${base}/api/interiors/${first.id}/files/..%2F..%2Findex.json`)).status === 404);

  const pr = await fetch(`${base}/api/interiors/${first.id}`, { method: 'PATCH', body: JSON.stringify({ rooms: [{ name: 'Kitchen', position: [1, 1, 1], videoStartSec: 12 }] }), headers: J });
  record(S, 'room labels editable in-app (PATCH)', pr.status === 200 && (await pr.json()).rooms[0].name === 'Kitchen');
  const xs = await fetch(`${base}/api/interiors/${first.id}`, { method: 'PATCH', body: JSON.stringify({ rooms: [{ name: '<img src=x onerror=1>' }] }), headers: J });
  record(S, 'room names are sanitised', !(await xs.json()).rooms[0].name.includes('<'));
});
