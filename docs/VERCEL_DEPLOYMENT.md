# Vercel Deployment & Backend Compatibility Guide

## 1. What Works Out of the Box on Vercel

The **Saifee Park 3D Digital Twin** frontend (`dist/` built by `npm run build`) is a static Vite + React + Three.js SPA.
When deployed to Vercel using the included [`vercel.json`](../vercel.json):

- Exterior 3D map, OpenStreetMap GeoJSON (`public/references/export.geojson`), procedural buildings, trees, and street props all run 100% client-side.
- Building search, category filters, A\* road-network routing, Street Walk mode, and responsive mobile/tablet/desktop layouts work with zero backend.
- GPS camera navigation uses the Vercel Function at `/api/navigation/route`. Set `GRAPHHOPPER_API_KEY` in the Vercel project settings and redeploy; this route function needs no separate Render service.
- When no interior backend is reachable, `/api/health` returns `404` and the Interiors panel gracefully displays the offline notice without affecting the 3D map.

## 2. Why the Current Interior Backend Cannot Run Directly on Vercel Serverless

`server/index.mjs` is a stateful Node.js HTTP server designed for a persistent disk:

1. **No persistent filesystem**: Vercel Serverless Functions have a read-only bundle and an ephemeral `/tmp` directory (~500 MB) that is wiped on cold starts and not shared across instances. `data/interiors/` and `index.json` will not persist.
2. **4.5 MB request body limit**: Vercel Serverless Functions reject request bodies larger than 4.5 MB (`413 Payload Too Large`), which breaks `POST /api/uploads` for 3D `.glb`/`.usdz` scans and walkthrough `.mp4`/`.mov` videos.
3. **Blender USDZ conversion**: `server/lib/convert.mjs` invokes a local Blender binary (~300+ MB), which exceeds Vercel's 250 MB unzipped function limit and serverless execution timeouts.
4. **Video Range streaming**: Serving large MP4/MOV files with `206 Partial Content` through Serverless Functions hits payload and timeout limits; videos should be served directly from object storage / CDN.

## 3. Recommended Production Architectures

### Option A: Vercel Frontend + Persistent Node Backend (Simplest, Keeps All Features)
1. Deploy the frontend (`dist/`) to **Vercel**.
2. Deploy `server/index.mjs` to a persistent Node host with a mounted volume (e.g., **Railway**, **Render**, **Fly.io**, or a VPS), optionally with Blender installed for `.usdz` conversion.
3. Set `VITE_API_BASE_URL=https://your-api-host.example.com` in Vercel Project Environment Variables (consumed by `src/interior/api.ts` and GPS route navigation), and configure `CORS_ORIGINS` on the API host to include your exact Vercel origin.
4. Set `GRAPHHOPPER_API_KEY` only on the persistent Node backend. The `/api/navigation/route` endpoint uses it for pedestrian routes; without the key it reports routing as unavailable. The key is never sent to the browser.

If Vercel hosts the frontend and only GPS navigation needs an API, use the included Vercel Function instead of deploying a separate Node backend: set `GRAPHHOPPER_API_KEY` in Vercel, keep `VITE_API_BASE_URL` empty, and redeploy. A persistent Node host is still needed for the existing interior upload/storage API.

### Option B: Serverless-Native Storage + Database
If you want the backend to be fully serverless without a persistent Node server:
- **Object Storage (GLB & MP4/MOV with native HTTP Range)**: **Supabase Storage**, **Cloudflare R2**, or **Vercel Blob** using **direct-to-storage presigned uploads** from the browser (bypassing Vercel's 4.5 MB function limit).
- **Database (replacing `data/interiors/index.json`)**: **Supabase Postgres** or **Neon Postgres** (via Vercel Marketplace).
- **USDZ Conversion**: Offload `.usdz` -> `.glb` conversion to an external container/worker (e.g., Cloud Run / Railway) or require `.glb` / RoomPlan JSON uploads.
