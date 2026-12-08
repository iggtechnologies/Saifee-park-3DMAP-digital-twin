import { record, withServer } from './lib.mjs';
import vercelRoute from '../api/navigation/route.js';

const suite = 'navigation-api';
const previousKey = process.env.GRAPHHOPPER_API_KEY;
const originalFetch = globalThis.fetch;
process.env.GRAPHHOPPER_API_KEY = 'test-server-key';
let calls = [];
let providerStatus = 200;
globalThis.fetch = async (url, options) => {
  if (!String(url).startsWith('https://graphhopper.com/')) return originalFetch(url, options);
  calls.push(String(url));
  return new Response(JSON.stringify({ paths: [{ distance: 3210, points: { coordinates: [[72.8, 19.2], [72.9, 19.1]] }, instructions: [{ text: 'Turn left', street_name: 'Test Road', distance: 80 }] }] }), { status: providerStatus, headers: { 'content-type': 'application/json' } });
};

try {
  await withServer(async ({ base }) => {
    for (const [name, start] of [
      ['distant Kandivali start reaches provider', { latitude: 19.21, longitude: 72.85 }],
      ['distant Marol start reaches provider', { latitude: 19.11, longitude: 72.88 }],
    ]) {
      const response = await fetch(`${base}/api/navigation/route`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ start, destination: { latitude: 19.114, longitude: 72.876 } }) });
      const result = await response.json();
      record(suite, name, response.ok && Array.isArray(result.points) && result.points.length === 2 && result.totalDistanceMeters === 3210, `${response.status} ${JSON.stringify(result)}`);
    }
    record(suite, 'provider receives walking profile and key stays server-side', calls.every((url) => url.includes('profile=foot') && url.includes('key=test-server-key')));
    let functionStatus = 0;
    let functionBody;
    const functionResponse = {
      status(code) { functionStatus = code; return this; },
      setHeader() { return this; },
      json(value) { functionBody = value; return value; },
    };
    await vercelRoute({ method: 'POST', headers: { 'x-forwarded-for': 'vercel-test-client' }, body: { start: { latitude: 19.21, longitude: 72.85 }, destination: { latitude: 19.114, longitude: 72.876 } } }, functionResponse);
    record(suite, 'Vercel function serves the same protected walking-route API', functionStatus === 200 && functionBody.points.length === 2);
    providerStatus = 400;
    const unavailable = await fetch(`${base}/api/navigation/route`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ start: { latitude: 19.2, longitude: 72.85 }, destination: { latitude: 19.114, longitude: 72.876 } }) });
    record(suite, 'provider routing failure is returned as unavailable', unavailable.status === 422 && /could not calculate/.test((await unavailable.json()).error));
    providerStatus = 200;
    const invalid = await fetch(`${base}/api/navigation/route`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ start: { latitude: 190, longitude: 72 }, destination: { latitude: 19, longitude: 72 } }) });
    record(suite, 'invalid geographic coordinates are rejected', invalid.status === 400);
  });
  delete process.env.GRAPHHOPPER_API_KEY;
  await withServer(async ({ base }) => {
    const response = await fetch(`${base}/api/navigation/route`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ start: { latitude: 19, longitude: 72 }, destination: { latitude: 19.1, longitude: 72.1 } }) });
    record(suite, 'missing provider key reports routes unavailable', response.status === 503 && /not configured/.test((await response.json()).error));
  });
} finally {
  globalThis.fetch = originalFetch;
  if (previousKey === undefined) delete process.env.GRAPHHOPPER_API_KEY;
  else process.env.GRAPHHOPPER_API_KEY = previousKey;
}
