// Converts an Apple RoomPlan CapturedRoom JSON export into a GLB of boxes + structured room metadata.
//
// VERIFIED FACTS (Apple docs): CapturedRoom has walls, doors, windows, openings, objects (each with
// `dimensions` simd_float3 and `transform` simd_float4x4, `category`, `confidence`), plus `floors` (iOS 17+),
// `sections`, `story`, `identifier`, `version`. It is Codable, so JSON export is possible.
// NOT VERIFIED (no real device export available): the exact JSON field layout produced by a given app.
// This parser therefore accepts several encodings and fails with a clear message when nothing usable is found.
// Real-device verification is listed as an open item in docs/TEST_REPORT.md.

import { writeBoxGlb } from './glbWriter.mjs';

const KINDS = {
  walls: { color: [0.93, 0.91, 0.86, 1], label: 'wall' },
  doors: { color: [0.55, 0.36, 0.2, 1], label: 'door' },
  windows: { color: [0.55, 0.75, 0.9, 0.55], label: 'window' },
  openings: { color: [0.8, 0.8, 0.8, 0.35], label: 'opening' },
  floors: { color: [0.62, 0.58, 0.52, 1], label: 'floor' },
  objects: { color: [0.45, 0.55, 0.7, 1], label: 'object' },
};

function toMatrix(t) {
  // 16 numbers, or 4 arrays of 4 (column-major rows as simd serialises them)
  let flat = null;
  if (Array.isArray(t) && t.length === 16 && t.every((n) => typeof n === 'number')) flat = t;
  else if (Array.isArray(t) && t.length === 4 && t.every((r) => Array.isArray(r) && r.length === 4)) flat = t.flat();
  else if (t && typeof t === 'object' && Array.isArray(t.columns) && t.columns.length === 4) flat = t.columns.flat();
  if (!flat || flat.some((n) => !Number.isFinite(n))) return null;
  return flat;
}

function toVec3(d) {
  if (Array.isArray(d) && d.length >= 3 && d.slice(0, 3).every(Number.isFinite)) return d.slice(0, 3);
  if (d && typeof d === 'object' && ['x', 'y', 'z'].every((k) => Number.isFinite(d[k]))) return [d.x, d.y, d.z];
  return null;
}

function mul(a, b) {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}

/**
 * @param {unknown} data parsed JSON
 * @returns {{glb: Buffer, rooms: object[], summary: object, warnings: string[]}}
 */
export function convertRoomPlan(data) {
  const warnings = [];
  const sources = [];
  const roomsIn = Array.isArray(data) ? data : Array.isArray(data?.rooms) ? data.rooms : [data];
  roomsIn.forEach((r, i) => { if (r && typeof r === 'object') sources.push({ room: r, name: r.name ?? r.roomName ?? null, index: i }); });
  const boxes = [];
  const rooms = [];
  const counts = {};
  for (const { room, name, index } of sources) {
    const inner = room.room ?? room.capturedRoom ?? room;
    let roomBoxes = 0;
    const bmin = [Infinity, Infinity, Infinity], bmax = [-Infinity, -Infinity, -Infinity];
    for (const [key, spec] of Object.entries(KINDS)) {
      const list = inner[key];
      if (!Array.isArray(list)) continue;
      list.forEach((item, n) => {
        const m = toMatrix(item?.transform);
        const d = toVec3(item?.dimensions);
        if (!m || !d) { warnings.push(`${spec.label} #${n} in room ${index + 1} skipped: missing/invalid transform or dimensions.`); return; }
        const thin = d.map((v) => Math.max(v, 0.02));
        const scale = [thin[0], 0, 0, 0, 0, thin[1], 0, 0, 0, 0, key === 'floors' ? Math.max(d[2], 0.05) : Math.max(d[2], 0.03), 0, 0, 0, 0, 1];
        const cat = item.category && typeof item.category === 'object' ? Object.keys(item.category)[0] : item.category;
        boxes.push({ matrix: mul(m, scale), color: spec.color, name: `${index}:${spec.label}${cat ? ':' + cat : ''}` });
        counts[key] = (counts[key] ?? 0) + 1;
        roomBoxes++;
        for (let a = 0; a < 3; a++) { bmin[a] = Math.min(bmin[a], m[12 + a] - d[0] / 2); bmax[a] = Math.max(bmax[a], m[12 + a] + d[0] / 2); }
      });
    }
    if (roomBoxes > 0) {
      rooms.push({
        id: `room-${index + 1}`, name: name || `Room ${index + 1}`,
        center: [(bmin[0] + bmax[0]) / 2, (bmin[1] + bmax[1]) / 2, (bmin[2] + bmax[2]) / 2],
      });
    }
  }
  if (boxes.length === 0) {
    throw new Error('No usable RoomPlan geometry found. Expected a CapturedRoom JSON with walls / doors / windows / objects arrays, each item having "transform" (4x4) and "dimensions" (x,y,z). If your app exports USDZ instead, upload the USDZ file.');
  }
  if (!counts.walls) warnings.push('No walls were found; the result may not look like a room.');
  return { glb: writeBoxGlb(boxes), rooms, summary: counts, warnings };
}
