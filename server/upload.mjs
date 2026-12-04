// POST /api/uploads?kind=model|video&name=<file name>   (raw body)
// Streams the file to staging, then validates it by CONTENT (not just the extension).

import { randomUUID } from 'node:crypto';
import { readFileSync, rmSync } from 'node:fs';
import { extname } from 'node:path';
import { validateGlb } from './lib/glb.mjs';
import { convertRoomPlan } from './lib/roomplan.mjs';
import { usdzSupport } from './lib/convert.mjs';
import { inspectVideo } from './lib/video.mjs';
import { MAX_MODEL, MAX_VIDEO, cleanName, fail, send } from './lib/http.mjs';

/** In-flight uploads keyed by uploadId. Held in memory; staged files are swept after an hour. */
export const uploads = new Map();

function sniffModel(path, ext) {
  const head = readFileSync(path).subarray(0, 8);
  if (head.toString('ascii', 0, 4) === 'glTF') return 'glb';
  if (head[0] === 0x50 && head[1] === 0x4b) return 'usdz';
  if (head.toString('ascii', 0, 4) === 'PXR-') return 'usdc';
  const txt = head.toString('utf8').trimStart();
  if (ext === '.json' || txt.startsWith('{') || txt.startsWith('[')) return 'json';
  return 'unknown';
}

function validateVideo(path, bytes) {
  const v = inspectVideo(path);
  return {
    ok: v.ok,
    errors: v.ok ? [] : [v.error],
    warnings: v.ok && !v.playableEverywhere ? [v.note] : [],
    stats: { codec: v.codec, durationSec: v.durationSec, width: v.width, height: v.height, container: v.container, bytes, note: v.note },
  };
}

function validateModel(rec) {
  const sniff = sniffModel(rec.stagingPath, rec.ext);
  rec.sniff = sniff;
  const bad = (msg) => ({ ok: false, errors: [msg], warnings: [], stats: {} });
  if (sniff === 'glb') return validateGlb(readFileSync(rec.stagingPath));
  if (sniff === 'json') {
    let data = null;
    try { data = JSON.parse(readFileSync(rec.stagingPath, 'utf8')); } catch { /* handled below */ }
    if (!data) return bad('This .json file could not be parsed.');
    try {
      rec.roomplan = convertRoomPlan(data);
    } catch (e) {
      return bad(e.message);
    }
    return { ok: true, errors: [], warnings: rec.roomplan.warnings, stats: { source: 'RoomPlan JSON', ...rec.roomplan.summary, rooms: rec.roomplan.rooms.length } };
  }
  if (sniff === 'usdz' || sniff === 'usdc') {
    const usd = usdzSupport();
    return usd.available
      ? { ok: true, errors: [], warnings: ['USDZ will be converted to GLB with Blender during import (can take up to a minute).'], stats: { source: 'USDZ', bytes: rec.bytes } }
      : bad('USDZ files need Blender to be converted for the browser, and Blender was not found. Install Blender (free, blender.org) or export the scan as GLB.');
  }
  return bad(`The file content does not look like GLB, USDZ or RoomPlan JSON (even though it is named ${rec.ext}).`);
}

export async function handleUpload(store, req, res, url) {
  const kind = url.searchParams.get('kind');
  const name = cleanName(url.searchParams.get('name') || 'upload', 120);
  if (kind !== 'model' && kind !== 'video') return fail(res, 400, 'kind must be "model" or "video".');
  const ext = extname(name).toLowerCase();
  const allowed = kind === 'model' ? ['.glb', '.usdz', '.json'] : ['.mp4', '.mov', '.m4v'];
  if (!allowed.includes(ext)) {
    const conv = ['.obj', '.ply', '.fbx', '.stl', '.dae', '.gltf'].includes(ext)
      ? ` ${ext} is not supported directly: convert it to a single GLB file (Blender: File > Export > glTF 2.0, format "glTF Binary").`
      : '';
    return fail(res, 415, `Unsupported ${kind} file type "${ext || 'none'}". Allowed: ${allowed.join(', ')}.${kind === 'model' ? conv : ''}`);
  }
  let staged;
  try {
    staged = await store.stage(req, kind === 'model' ? MAX_MODEL : MAX_VIDEO);
  } catch (e) {
    return fail(res, e.status ?? 500, e.message);
  }
  if (staged.bytes === 0) {
    rmSync(staged.stagingPath, { force: true });
    return fail(res, 400, 'The uploaded file is empty.');
  }
  const rec = { kind, name, ext, ...staged, validation: null };
  try {
    rec.validation = kind === 'video' ? validateVideo(staged.stagingPath, staged.bytes) : validateModel(rec);
  } catch (e) {
    rec.validation = { ok: false, errors: [`Validation failed: ${e.message}`], warnings: [], stats: {} };
  }
  const uploadId = randomUUID();
  uploads.set(uploadId, rec);
  const duplicates = kind === 'model'
    ? store.list().filter((i) => i.model?.sha256 === rec.sha256).map((i) => ({ id: i.id, buildingName: i.buildingName, floorLabel: i.floorLabel }))
    : [];
  return send(res, 201, { uploadId, kind, name, bytes: rec.bytes, sha256: rec.sha256, sniff: rec.sniff ?? null, validation: rec.validation, duplicates });
}
