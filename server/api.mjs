// Interior API router. Plain Node http; no framework.
//
//   GET    /api/health
//   GET    /api/interiors[?building=<osmId>]        metadata list
//   GET    /api/interiors/:id
//   GET    /api/interiors/:id/files/:name           asset download (HTTP Range supported for video)
//   POST   /api/uploads?kind=model|video&name=...   raw body; returns uploadId + validation report
//   POST   /api/interiors                           JSON import of validated uploads
//   PATCH  /api/interiors/:id                       JSON { rooms?, floorLabel? }
//   DELETE /api/interiors/:id

import { statSync } from 'node:fs';
import os from 'node:os';
import { extname } from 'node:path';
import { usdzSupport } from './lib/convert.mjs';
import { MIME, cleanName, cleanRooms, fail, readJson, send } from './lib/http.mjs';
import { handleUpload } from './upload.mjs';
import { handleImport } from './importer.mjs';

function serveFile(store, req, res, id, name) {
  const p = store.assetPath(id, name);
  if (!p) return fail(res, 404, 'File not found.');
  const size = statSync(p).size;
  const type = MIME[extname(name).toLowerCase()] ?? 'application/octet-stream';
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  if (range && (range[1] || range[2])) {
    const start = range[1] ? parseInt(range[1], 10) : size - parseInt(range[2], 10);
    const end = range[1] && range[2] ? parseInt(range[2], 10) : size - 1;
    if (start >= size || start < 0 || end >= size || start > end) {
      res.writeHead(416, { 'content-range': `bytes */${size}` });
      return res.end();
    }
    res.writeHead(206, { 'content-type': type, 'accept-ranges': 'bytes', 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': end - start + 1, 'cache-control': 'no-cache' });
    return store.readStream(p, { start, end }).pipe(res);
  }
  res.writeHead(200, { 'content-type': type, 'accept-ranges': 'bytes', 'content-length': size, 'cache-control': 'no-cache' });
  return store.readStream(p).pipe(res);
}

async function patchInterior(store, req, res, id) {
  const rec = store.get(id);
  if (!rec) return fail(res, 404, 'Interior not found.');
  const body = await readJson(req);
  if (Array.isArray(body.rooms)) rec.rooms = cleanRooms(body.rooms);
  if (typeof body.floorLabel === 'string') rec.floorLabel = cleanName(body.floorLabel, 40) || rec.floorLabel;
  store.put(rec);
  return send(res, 200, rec);
}

/** Returns an async handler: resolves true when the request was an /api request and has been answered. */
export function createApi(store) {
  const routeRequests = new Map();
  return async function api(req, res, url) {
    if (!url.pathname.startsWith('/api/')) return false;
    try {
      const parts = url.pathname.split('/').filter(Boolean);
      const m = req.method;
      const [, resource, id, sub, file] = parts;
      if (resource === 'navigation' && id === 'route' && m === 'POST') {
        const now = Date.now();
        const client = req.socket?.remoteAddress ?? 'unknown';
        const currentWindow = routeRequests.get(client);
        if (currentWindow && now - currentWindow.startedAt < 60_000 && currentWindow.count >= 30) {
          res.setHeader('retry-after', '60');
          fail(res, 429, 'Too many route requests. Wait a minute and try again.');
          return true;
        }
        routeRequests.set(client, currentWindow && now - currentWindow.startedAt < 60_000
          ? { startedAt: currentWindow.startedAt, count: currentWindow.count + 1 }
          : { startedAt: now, count: 1 });
        const key = process.env.GRAPHHOPPER_API_KEY;
        if (!key) { fail(res, 503, 'External walking routes are not configured on this server.'); return true; }
        const body = await readJson(req);
        const validPoint = (p) => p && Number.isFinite(p.latitude) && Number.isFinite(p.longitude) && Math.abs(p.latitude) <= 85 && Math.abs(p.longitude) <= 180;
        if (!validPoint(body.start) || !validPoint(body.destination)) { fail(res, 400, 'A valid start and destination are required.'); return true; }
        const endpoint = new URL('https://graphhopper.com/api/1/route');
        endpoint.searchParams.set('profile', 'foot');
        endpoint.searchParams.set('points_encoded', 'false');
        endpoint.searchParams.set('instructions', 'true');
        endpoint.searchParams.set('locale', 'en');
        endpoint.searchParams.set('key', key);
        endpoint.searchParams.append('point', `${body.start.latitude},${body.start.longitude}`);
        endpoint.searchParams.append('point', `${body.destination.latitude},${body.destination.longitude}`);
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 15000);
        let upstream;
        try { upstream = await fetch(endpoint, { signal: controller.signal }); }
        finally { clearTimeout(timeout); }
        if (!upstream.ok) { fail(res, upstream.status === 400 ? 422 : 502, 'The walking route provider could not calculate a route.'); return true; }
        const payload = await upstream.json();
        const path = payload.paths?.[0];
        const coordinates = path?.points?.coordinates;
        if (!Array.isArray(coordinates) || coordinates.length < 2 || !Number.isFinite(path.distance) || path.distance < 0) { fail(res, 502, 'The walking route provider returned no usable route.'); return true; }
        const points = coordinates.map((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) ? [p[0], p[1]] : null);
        if (points.some((p) => !p)) { fail(res, 502, 'The walking route provider returned invalid route geometry.'); return true; }
        const steps = (path.instructions ?? []).map((step) => ({
          instruction: typeof step.text === 'string' ? step.text : 'Continue',
          streetName: typeof step.street_name === 'string' ? step.street_name : '',
          distanceMeters: Number.isFinite(step.distance) && step.distance >= 0 ? step.distance : 0,
        }));
        send(res, 200, { points, totalDistanceMeters: path.distance, steps });
        return true;
      } else if (resource === 'health' && m === 'GET') {
        send(res, 200, { ok: true, version: 1, usdz: usdzSupport(), interiors: store.list().length });
      } else if (resource === 'system-specs' && m === 'GET') {
        const cpus = os.cpus();
        send(res, 200, {
          platform: os.platform(),
          arch: os.arch(),
          cpuCount: cpus.length,
          cpuModel: cpus[0]?.model?.trim() || 'Unknown CPU',
          totalMemGb: Number((os.totalmem() / 1024 ** 3).toFixed(1)),
          freeMemGb: Number((os.freemem() / 1024 ** 3).toFixed(1)),
        });
      } else if (resource === 'uploads' && m === 'POST') {
        await handleUpload(store, req, res, url);
      } else if (resource === 'interiors' && !id && m === 'GET') {
        const b = url.searchParams.get('building');
        send(res, 200, { interiors: b ? store.forBuilding(b) : store.list() });
      } else if (resource === 'interiors' && !id && m === 'POST') {
        await handleImport(store, req, res);
      } else if (resource === 'interiors' && id && !sub && m === 'GET') {
        const rec = store.get(id);
        if (rec) send(res, 200, rec); else fail(res, 404, 'Interior not found.');
      } else if (resource === 'interiors' && id && !sub && m === 'PATCH') {
        await patchInterior(store, req, res, id);
      } else if (resource === 'interiors' && id && !sub && m === 'DELETE') {
        if (store.remove(id)) send(res, 200, { ok: true }); else fail(res, 404, 'Interior not found.');
      } else if (resource === 'interiors' && id && sub === 'files' && file && m === 'GET') {
        serveFile(store, req, res, id, file);
      } else {
        fail(res, 404, 'Unknown API route.');
      }
    } catch (e) {
      if (!res.headersSent) fail(res, e.status ?? 500, e.message || 'Server error.');
    }
    return true;
  };
}
