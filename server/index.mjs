// Saifee Park digital twin: production server. Serves the built app (dist/) and the interior API.
//
//   npm start                       -> http://localhost:4173
//   PORT=8080 npm start             -> custom port
//   HOST=0.0.0.0 npm start          -> reachable from other devices on the LAN (no authentication: only do this on a trusted network)
//   DATA_DIR=D:\interiors npm start -> store interiors elsewhere (default: ./data/interiors)
//
// No third-party packages, no external services, no API keys.

import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Store } from './lib/store.mjs';
import { createApi } from './api.mjs';
import { send } from './lib/http.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// Local secrets live in the ignored server/.env file. Production hosts should set env vars directly.
try { process.loadEnvFile(join(ROOT, 'server', '.env')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const DIST = join(ROOT, 'dist');
const DATA_DIR = resolve(process.env.DATA_DIR || join(ROOT, 'data', 'interiors'));
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || '127.0.0.1';

//Decides which type of file is being sent//
const STATIC_MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.geojson': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain',
};

export function startServer({ port = PORT, host = HOST, dataDir = DATA_DIR, dist = DIST } = {}) {
  const store = new Store(dataDir);
  const api = createApi(store);
  const allowedOrigins = (process.env.CORS_ORIGINS || '').split(',').map((origin) => origin.trim()).filter(Boolean);
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const origin = req.headers.origin;
    if (origin && allowedOrigins.includes(origin)) {
      res.setHeader('access-control-allow-origin', origin);
      res.setHeader('vary', 'Origin');
      res.setHeader('access-control-allow-methods', 'GET, POST, PATCH, DELETE, OPTIONS');
      res.setHeader('access-control-allow-headers', 'content-type, range');
    }
    if (req.method === 'OPTIONS' && url.pathname.startsWith('/api/')) {
      if (origin && !allowedOrigins.includes(origin)) return send(res, 403, { error: 'Origin is not allowed.' });
      res.writeHead(204);
      return res.end();
    }
    if (await api(req, res, url)) return;
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'Method not allowed.' });
    if (!existsSync(dist)) {
      res.writeHead(503, { 'content-type': 'text/plain' });
      return res.end('The app has not been built yet. Run: npm run build');
    }
    let rel;
    try { rel = decodeURIComponent(url.pathname); } catch { return send(res, 400, { error: 'Bad path.' }); }
    let file = normalize(join(dist, rel));
    if (!file.startsWith(dist)) return send(res, 403, { error: 'Forbidden.' }); // path traversal guard
    if (!existsSync(file) || statSync(file).isDirectory()) file = join(dist, 'index.html'); // SPA fallback
    const type = STATIC_MIME[extname(file).toLowerCase()] ?? 'application/octet-stream';
    const hashed = /[\\/]assets[\\/]/.test(file);
    res.writeHead(200, { 'content-type': type, 'cache-control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache', 'x-content-type-options': 'nosniff' });
    if (req.method === 'HEAD') return res.end();
    createReadStream(file).pipe(res);
  });
  return new Promise((ok, bad) => {
    server.once('error', bad);
    server.listen(port, host, () => ok({ server, store, port: server.address().port, host, dataDir }));
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  startServer().then(({ port, host, dataDir }) => {
    console.log(`Saifee Park digital twin running at http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`);
    console.log(`Interior data folder: ${dataDir}`);
    if (host === '0.0.0.0') console.log('WARNING: listening on all network interfaces without authentication.');
  }).catch((e) => {
    console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is already in use. Set another with PORT=xxxx.` : e.message);
    process.exit(1);
  });
}
