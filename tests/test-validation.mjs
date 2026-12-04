// File validation tests (upload step). Fixtures are synthetic; see tests/fixtures.mjs.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { writeFixtures } from './fixtures.mjs';
import { record, upload, withServer } from './lib.mjs';

const S = 'validation';
const F = writeFixtures();
const rd = (p) => readFileSync(p);
const VIDEO = join(F.glb, '..', 'walkthrough-mpeg4.mp4');

await withServer(async ({ base }) => {
  const h = await (await fetch(`${base}/api/health`)).json();
  record(S, 'health endpoint', h.ok === true, `USDZ converter: ${h.usdz.available ? 'Blender found' : 'not found'}`);

  let r = await upload(base, 'model', 'room.glb', rd(F.glb));
  record(S, 'valid GLB accepted', r.status === 201 && r.json.validation.ok, `${r.json.validation.stats.triangles} triangles`);

  r = await upload(base, 'model', 'empty.glb', rd(F.emptyGlb));
  record(S, 'GLB with no geometry rejected', !r.json.validation.ok && /no 3D geometry/.test(r.json.validation.errors[0]), r.json.validation.errors[0]?.slice(0, 70));

  r = await upload(base, 'model', 'truncated.glb', rd(F.truncated));
  record(S, 'truncated GLB rejected', !r.json.validation.ok && /truncated|corrupt/.test(r.json.validation.errors[0]), r.json.validation.errors[0]?.slice(0, 70));

  r = await upload(base, 'model', 'fake.glb', rd(F.fakeGlb));
  record(S, 'text file renamed .glb rejected by content', !r.json.validation.ok, r.json.validation.errors[0]?.slice(0, 70));

  r = await upload(base, 'model', 'room.obj', rd(F.obj));
  record(S, '.obj rejected with conversion hint', r.status === 415 && /glTF/.test(r.json.error), r.json.error.slice(0, 70));

  r = await upload(base, 'model', 'room.glb', Buffer.alloc(0));
  record(S, 'empty file rejected', r.status === 400, r.json.error);

  r = await upload(base, 'video', 'fake.mp4', rd(F.notVideo));
  record(S, 'non-video renamed .mp4 rejected', !r.json.validation.ok && /ftyp|MP4/.test(r.json.validation.errors[0]), r.json.validation.errors[0]?.slice(0, 60));

  r = await upload(base, 'video', 'clip.avi', Buffer.from('x'));
  record(S, 'unsupported video type (.avi) rejected', r.status === 415, r.json.error.slice(0, 60));

  r = await upload(base, 'model', 'bad.json', rd(F.badJson));
  record(S, 'non-RoomPlan JSON rejected with explanation', !r.json.validation.ok && /RoomPlan/.test(r.json.validation.errors[0]), r.json.validation.errors[0]?.slice(0, 60));

  r = await upload(base, 'model', 'room.roomplan.json', rd(F.roomplan));
  record(S, 'RoomPlan-style JSON accepted and converted', r.status === 201 && r.json.validation.ok && r.json.validation.stats.walls === 4, JSON.stringify(r.json.validation.stats));

  r = await upload(base, 'model', 'x.usdz', rd(F.fakeGlb));
  record(S, 'text file renamed .usdz rejected by content', !r.json.validation.ok, r.json.validation.errors[0]?.slice(0, 70));

  if (existsSync(VIDEO)) {
    r = await upload(base, 'video', 'walkthrough.mp4', rd(VIDEO));
    record(S, 'valid MP4 accepted; duration and codec read', r.status === 201 && r.json.validation.ok && r.json.validation.stats.durationSec > 3, `codec ${r.json.validation.stats.codec}, ${r.json.validation.stats.durationSec?.toFixed(1)} s`);
    record(S, 'non-H.264 codec triggers a compatibility warning', r.json.validation.warnings.length === 1);
  } else {
    record(S, 'MP4 fixture present', false, 'run: python claude-tools/make_video_fixture.py');
  }
});
