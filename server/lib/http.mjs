// Small HTTP helpers shared by the API modules.

export const MAX_MODEL = 300 * 1024 * 1024;
export const MAX_VIDEO = 2 * 1024 * 1024 * 1024;
export const MIME = { '.glb': 'model/gltf-binary', '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mov': 'video/quicktime', '.json': 'application/json' };

export function send(res, status, body) {
  const data = typeof body === 'string' ? body : JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(data);
}

export function fail(res, status, message, extra = {}) {
  send(res, status, { error: message, ...extra });
}

export async function readJson(req, limit = 1_000_000) {
  const chunks = [];
  let n = 0;
  for await (const c of req) {
    n += c.length;
    if (n > limit) throw Object.assign(new Error('Request body too large.'), { status: 413 });
    chunks.push(c);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    throw Object.assign(new Error('Request body is not valid JSON.'), { status: 400 });
  }
}

export const cleanName = (s, max = 80) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max);

/** Normalises user-entered rooms (name, optional 3D marker position, optional video timestamp). */
export function cleanRooms(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 60).map((r, i) => ({
    id: cleanName(r?.id || `room-${i + 1}`, 40),
    name: cleanName(r?.name || `Room ${i + 1}`, 60),
    position: Array.isArray(r?.position) && r.position.length === 3 && r.position.every(Number.isFinite) ? r.position : null,
    videoStartSec: Number.isFinite(r?.videoStartSec) && r.videoStartSec >= 0 ? r.videoStartSec : null,
  }));
}
