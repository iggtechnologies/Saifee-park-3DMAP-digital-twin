// POST /api/interiors : turn validated uploads into a stored interior record. All-or-nothing.

import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateGlb } from './lib/glb.mjs';
import { convertUsdToGlb } from './lib/convert.mjs';
import { MIME, cleanName, cleanRooms, fail, readJson, send } from './lib/http.mjs';
import { uploads } from './upload.mjs';

/** Produces a validated GLB file for a model upload; returns { glbPath, validation, source }. */
async function materialiseModel(store, up, id) {
  let glbPath;
  if (up.roomplan) {
    glbPath = join(store.staging, `${id}.glb`);
    writeFileSync(glbPath, up.roomplan.glb);
  } else if (up.sniff === 'glb') {
    glbPath = up.stagingPath;
  } else {
    glbPath = join(store.staging, `${id}.glb`);
    await convertUsdToGlb(up.stagingPath, glbPath);
  }
  const buf = readFileSync(glbPath);
  const validation = validateGlb(buf);
  if (!validation.ok) throw Object.assign(new Error('The converted model is invalid: ' + validation.errors.join(' ')), { status: 422 });
  return { glbPath, validation, glbSha: createHash('sha256').update(buf).digest('hex'), source: up.roomplan ? 'roomplan-json' : up.sniff };
}

export async function handleImport(store, req, res) {
  const body = await readJson(req);
  const buildingId = cleanName(body.buildingId, 120);
  if (!buildingId) return fail(res, 400, 'Choose a building first.');
  const floor = Number.isInteger(body.floor) ? body.floor : parseInt(body.floor, 10);
  if (!Number.isInteger(floor) || floor < -5 || floor > 80) return fail(res, 400, 'Floor must be a whole number (0 = ground floor, -1 = basement).');

  const modelUp = body.modelUploadId ? uploads.get(body.modelUploadId) : null;
  const videoUp = body.videoUploadId ? uploads.get(body.videoUploadId) : null;
  if (body.modelUploadId && !modelUp) return fail(res, 410, 'The model upload expired or was already imported. Please upload it again.');
  if (body.videoUploadId && !videoUp) return fail(res, 410, 'The video upload expired or was already imported. Please upload it again.');
  if (!modelUp && !videoUp) return fail(res, 400, 'Upload at least a 3D model or a walkthrough video.');
  if (modelUp && !modelUp.validation.ok) return fail(res, 422, 'The 3D model did not pass validation: ' + modelUp.validation.errors.join(' '));
  if (videoUp && !videoUp.validation.ok) return fail(res, 422, 'The video did not pass validation: ' + videoUp.validation.errors.join(' '));
  if (modelUp) {
    const dup = store.findDuplicate(buildingId, floor, modelUp.sha256);
    if (dup) return fail(res, 409, `This exact model is already imported for this building and floor (${dup.floorLabel}). Nothing was changed.`, { existingId: dup.id });
  }

  const id = randomUUID();
  let rooms = cleanRooms(body.rooms);
  const rec = {
    id, buildingId,
    buildingName: cleanName(body.buildingName, 120) || buildingId,
    floor,
    floorLabel: cleanName(body.floorLabel, 40) || (floor === 0 ? 'Ground floor' : floor < 0 ? `Basement ${-floor}` : `Floor ${floor}`),
    createdAt: new Date().toISOString(),
    rooms, model: null, video: null, notes: cleanName(body.notes, 400), status: 'ready',
    // Sample/test content is labelled permanently so it can never be mistaken for a real capture.
    sample: body.sample === true,
  };
  if (rec.sample && !/sample/i.test(rec.floorLabel)) rec.floorLabel = `${rec.floorLabel} (sample)`;
  try {
    if (modelUp) {
      const m = await materialiseModel(store, modelUp, id);
      if (!rooms.length && modelUp.roomplan?.rooms.length) {
        rec.rooms = modelUp.roomplan.rooms.map((r) => ({ id: r.id, name: r.name, position: r.center, videoStartSec: null }));
      }
      store.adopt(m.glbPath, id, 'model.glb');
      rec.model = {
        file: 'model.glb', bytes: statSync(store.assetPath(id, 'model.glb')).size, sha256: modelUp.sha256, glbSha256: m.glbSha,
        source: m.source, originalName: modelUp.name, stats: m.validation.stats, warnings: m.validation.warnings,
      };
    }
    if (videoUp) {
      const file = `video${videoUp.ext === '.m4v' ? '.mp4' : videoUp.ext}`;
      store.adopt(videoUp.stagingPath, id, file);
      const s = videoUp.validation.stats;
      rec.video = {
        file, bytes: videoUp.bytes, sha256: videoUp.sha256, originalName: videoUp.name,
        mime: MIME[videoUp.ext] ?? 'video/mp4', durationSec: s.durationSec, width: s.width, height: s.height, codec: s.codec,
        playableEverywhere: videoUp.validation.warnings.length === 0, note: s.note,
      };
    }
    store.put(rec);
  } catch (e) {
    store.remove(id); // never leave a half-imported interior behind
    rmSync(join(store.staging, `${id}.glb`), { force: true });
    return fail(res, e.status ?? 500, e.message);
  }
  if (body.modelUploadId) uploads.delete(body.modelUploadId);
  if (body.videoUploadId) uploads.delete(body.videoUploadId);
  return send(res, 201, rec);
}
