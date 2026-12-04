// Test fixtures. SYNTHETIC: built by this script, NOT captured on a device.
// The RoomPlan JSON follows Apple's documented CapturedRoom model (surfaces/objects with `transform` + `dimensions`)
// but its exact field layout has not been verified against a real iPhone export.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeBoxGlb } from '../server/lib/glbWriter.mjs';

export const FIX = resolve(dirname(fileURLToPath(import.meta.url)), 'fixtures');
mkdirSync(FIX, { recursive: true });

/** Column-major 4x4 translation + yaw. */
export function tf(x, y, z, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x, y, z, 1];
}

/** A 4 m x 3 m room, 2.6 m high: 4 walls, a door, a window, a floor, a table and a sofa. */
export function roomplanJson(offsetX = 0) {
  const W = 4, D = 3, H = 2.6;
  const wall = (x, z, yaw, len) => ({ category: { wall: {} }, dimensions: [len, H, 0.1], transform: tf(offsetX + x, H / 2, z, yaw), confidence: { high: {} } });
  return {
    version: 2,
    identifier: 'FIXTURE-SYNTHETIC-ROOM',
    walls: [wall(0, -D / 2, 0, W), wall(0, D / 2, 0, W), wall(-W / 2, 0, Math.PI / 2, D), wall(W / 2, 0, Math.PI / 2, D)],
    doors: [{ category: { door: { isOpen: false } }, dimensions: [0.9, 2.0, 0.1], transform: tf(offsetX + 1, 1.0, D / 2, 0) }],
    windows: [{ category: { window: {} }, dimensions: [1.2, 1.1, 0.1], transform: tf(offsetX - 1, 1.5, -D / 2, 0) }],
    openings: [],
    floors: [{ category: { floor: {} }, dimensions: [W, D, 0.05], transform: [1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, offsetX, 0, 0, 1] }],
    objects: [
      { category: { table: {} }, dimensions: [1.2, 0.75, 0.8], transform: tf(offsetX, 0.375, 0, 0) },
      { category: { sofa: {} }, dimensions: [2.0, 0.85, 0.9], transform: tf(offsetX - 1, 0.425, 1.0, 0) },
    ],
  };
}

export function writeFixtures() {
  // A valid GLB made of the same synthetic room, via the project's own writer.
  const json = roomplanJson();
  const boxes = [];
  for (const k of ['walls', 'doors', 'windows', 'objects']) {
    for (const it of json[k]) {
      const [x, y, z] = it.dimensions;
      const m = it.transform;
      const s = [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
      const o = new Array(16).fill(0);
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) o[c * 4 + r] += m[q * 4 + r] * s[c * 4 + q];
      boxes.push({ matrix: o, color: k === 'walls' ? [0.9, 0.88, 0.82, 1] : [0.5, 0.5, 0.7, 1], name: k });
    }
  }
  const glb = writeBoxGlb(boxes);
  const out = {
    glb: join(FIX, 'room.glb'),
    glb2: join(FIX, 'room-b.glb'),
    roomplan: join(FIX, 'room.roomplan.json'),
    emptyGlb: join(FIX, 'empty.glb'),
    badJson: join(FIX, 'not-roomplan.json'),
    truncated: join(FIX, 'truncated.glb'),
    fakeGlb: join(FIX, 'fake.glb'),
    obj: join(FIX, 'room.obj'),
    notVideo: join(FIX, 'fake.mp4'),
  };
  writeFileSync(out.glb, glb);
  writeFileSync(out.glb2, writeBoxGlb(boxes.slice(0, 5)));
  writeFileSync(out.roomplan, JSON.stringify(json, null, 2));
  // GLB with a mesh list but zero geometry
  const emptyJson = Buffer.from(JSON.stringify({ asset: { version: '2.0' }, scenes: [{ nodes: [] }], scene: 0 }));
  const pad = Buffer.concat([emptyJson, Buffer.alloc((4 - (emptyJson.length % 4)) % 4, 0x20)]);
  const head = Buffer.alloc(20);
  head.write('glTF', 0, 'ascii'); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + pad.length, 8);
  head.writeUInt32LE(pad.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
  writeFileSync(out.emptyGlb, Buffer.concat([head, pad]));
  writeFileSync(out.badJson, JSON.stringify({ hello: 'world' }));
  writeFileSync(out.truncated, glb.subarray(0, Math.floor(glb.length / 2)));
  writeFileSync(out.fakeGlb, Buffer.from('this is plain text, not a glb'));
  writeFileSync(out.obj, 'v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n');
  writeFileSync(out.notVideo, Buffer.from('definitely not a video'));
  return out;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(writeFixtures());
}
