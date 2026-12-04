// Generates SAMPLE interiors for testing the upload-to-viewer workflow.
// These are synthetic boxes made by this script. They are NOT scans of any real Saifee Park interior.
// Output: public/samples/{sample-ground.glb, sample-first.glb, manifest.json}
//   (sample-walkthrough.mp4 is rendered from sample-ground.glb by tools/make_sample_video.py using Blender)

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeBoxGlb } from '../server/lib/glbWriter.mjs';

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'samples');
mkdirSync(OUT, { recursive: true });

const WALL = [0.92, 0.9, 0.85, 1];
const box = (name, cx, cy, cz, sx, sy, sz, color) => ({
  name, color, matrix: [sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, sz, 0, cx, cy, cz, 1],
});
const H = 2.6;
const T = 0.12;

/** Wall along X at depth z from x0..x1 (optionally with a door gap g0..g1). */
function wallX(name, z, x0, x1, gap) {
  if (!gap) return [box(name, (x0 + x1) / 2, H / 2, z, x1 - x0, H, T, WALL)];
  return [
    box(name + '-a', (x0 + gap[0]) / 2, H / 2, z, gap[0] - x0, H, T, WALL),
    box(name + '-b', (gap[1] + x1) / 2, H / 2, z, x1 - gap[1], H, T, WALL),
    box(name + '-lintel', (gap[0] + gap[1]) / 2, H - 0.3, z, gap[1] - gap[0], 0.6, T, WALL),
  ];
}
/** Wall along Z at x from z0..z1 (optionally with a door gap). */
function wallZ(name, x, z0, z1, gap) {
  if (!gap) return [box(name, x, H / 2, (z0 + z1) / 2, T, H, z1 - z0, WALL)];
  return [
    box(name + '-a', x, H / 2, (z0 + gap[0]) / 2, T, H, gap[0] - z0, WALL),
    box(name + '-b', x, H / 2, (gap[1] + z1) / 2, T, H, z1 - gap[1], WALL),
    box(name + '-lintel', x, H - 0.3, (gap[0] + gap[1]) / 2, T, 0.6, gap[1] - gap[0], WALL),
  ];
}

const floorSlab = (w, d) => box('floor', 0, -0.05, 0, w + 0.3, 0.1, d + 0.3, [0.55, 0.42, 0.3, 1]);
const windowPane = (name, x, y, z, sx, sz) => box(name, x, y, z, sx, 1.1, sz, [0.55, 0.75, 0.9, 0.5]);

const ground = [
  floorSlab(8, 4),
  ...wallX('north', -2, -4, 4), ...wallX('south', 2, -4, 4, [-3, -2]),
  ...wallZ('west', -4, -2, 2), ...wallZ('east', 4, -2, 2), ...wallZ('partition', 1.2, -2, 2, [0.2, 1.1]),
  windowPane('window-1', -2, 1.5, -2, 1.4, 0.16), windowPane('window-2', 3, 1.5, -2, 1.0, 0.16),
  box('front-door', -2.5, 1.0, 2, 0.9, 2.0, 0.08, [0.45, 0.3, 0.2, 1]),
  box('sofa', -2.5, 0.4, -1.2, 2.0, 0.8, 0.9, [0.35, 0.45, 0.62, 1]),
  box('coffee-table', -1.5, 0.2, 0.2, 1.2, 0.4, 0.7, [0.6, 0.45, 0.3, 1]),
  box('counter', 3.2, 0.45, -1.6, 1.2, 0.9, 0.6, [0.75, 0.75, 0.72, 1]),
  box('fridge', 3.6, 0.9, 1.5, 0.7, 1.8, 0.7, [0.85, 0.85, 0.88, 1]),
];
const first = [
  floorSlab(6, 4),
  ...wallX('north', -2, -3, 3), ...wallX('south', 2, -3, 3),
  ...wallZ('west', -3, -2, 2), ...wallZ('east', 3, -2, 2), ...wallZ('partition', 0, -2, 2, [0.4, 1.3]),
  windowPane('window-1', -1.5, 1.5, -2, 1.2, 0.16), windowPane('window-2', 1.8, 1.5, -2, 0.8, 0.16),
  box('bed', -1.7, 0.3, -0.6, 1.6, 0.6, 2.0, [0.7, 0.55, 0.55, 1]),
  box('wardrobe', -2.6, 1.0, 1.5, 0.8, 2.0, 0.6, [0.5, 0.38, 0.28, 1]),
  box('bath', 1.9, 0.3, -1.4, 1.6, 0.6, 0.7, [0.9, 0.92, 0.95, 1]),
  box('basin', 2.7, 0.45, 1.5, 0.6, 0.9, 0.5, [0.88, 0.9, 0.93, 1]),
];

writeFileSync(join(OUT, 'sample-ground.glb'), writeBoxGlb(ground));
writeFileSync(join(OUT, 'sample-first.glb'), writeBoxGlb(first));
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify({
  label: 'SAMPLE CONTENT - synthetic test rooms, not a real Saifee Park interior',
  floors: [
    { floor: 0, floorLabel: 'Ground floor (sample)', model: 'sample-ground.glb', video: 'sample-walkthrough.mp4',
      rooms: [{ name: 'Living room (sample)', position: [-1.4, 1.2, 0], videoStartSec: 0 }, { name: 'Kitchen (sample)', position: [2.6, 1.2, 0], videoStartSec: 3 }] },
    { floor: 1, floorLabel: 'First floor (sample)', model: 'sample-first.glb', video: null,
      rooms: [{ name: 'Bedroom (sample)', position: [-1.5, 1.2, 0], videoStartSec: null }, { name: 'Bathroom (sample)', position: [1.5, 1.2, 0], videoStartSec: null }] },
  ],
}, null, 2));
console.log('wrote samples to', OUT);
