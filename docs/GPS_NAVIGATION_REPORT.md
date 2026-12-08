# GPS Navigation Fix Report

## Root causes found

- GPS camera navigation selected the nearest node 
in the Saifee Park OSM road graph. Coordinates outside that extract were therefore routed against an unrelated local graph, so distant routes could fail or start from a misleading node.
- Progress selected the nearest route vertex on every GPS update. Loops, dense geometry, and parallel segments could move the selected vertex backward or sideways.
- Remaining distance was rebuilt from the selected vertex and then increased by a straight-line landmark-to-road offset. This mixed route and straight-line measurements, allowing distance to rise and disagree with route progress.
- Turn guidance used the vertex after the nearest vertex and local geometry. A noisy vertex change could change the announced maneuver.
- The existing Vercel deployment is static-only and has no route API. No routing provider or protected API key was configured.
- After the initial Node proxy was added, the Vercel deployment still had no function at `/api/navigation/route`, so the Vercel-hosted app could not reach that proxy.

## Files changed

- `server/api.mjs`: protected GraphHopper route proxy with coordinate validation and explicit unavailable/error responses.
- `api/navigation/route.js`: matching Vercel serverless endpoint so the current Vercel deployment can use its server-side `GRAPHHOPPER_API_KEY` without a separate Render service.
- `server/index.mjs`: exact-origin CORS allowlist for separate frontend/backend hosting.
- `src/utils/routeProvider.ts`: client for the server route endpoint.
- `src/utils/osmLoader.ts`: conversion between the local scene coordinates and geographic coordinates.
- `src/utils/navigation.ts`: route-segment progress matching, route-based distance, geometry-based turns, and accuracy-aware arrival check.
- `src/components/ui/CameraNavigation.tsx`: use external pedestrian routes for GPS camera navigation, filter poor GPS fixes, match against the route, and request a new route after sustained deviation.
- `tests/test-routing.mjs`: navigation math checks.
- `tests/test-navigation-api.mjs` and `tests/run-all.mjs`: server proxy checks using mocked provider responses.

## Provider selected

GraphHopper pedestrian Directions API. Its routing endpoint accepts a pedestrian profile and can return unencoded coordinate pairs. The API key remains server-side. See [GraphHopper Routing API](https://docs.graphhopper.com/openapi/routing).

## Local and hosted configuration

- For local development, `server/.env` is loaded by the Node API and ignored by Git. `npm run dev:full` uses the existing Vite `/api` proxy, so leave `VITE_API_BASE_URL` empty. `CORS_ORIGINS=http://localhost:5173` is included for local access.
- `VITE_API_BASE_URL` is the public base URL of the backend, such as `https://your-api-host.example.com`. Find it in the domain/networking page of the service hosting `server/index.mjs`. It is public configuration and must never contain an API key.
- `CORS_ORIGINS` is the exact website origin shown in the browser address bar, such as `https://your-project.vercel.app` (scheme and hostname, with an optional port; no path or trailing slash). Add each deployed frontend/custom domain origin to the backend host's environment settings.
- For same-origin production hosting, keep `VITE_API_BASE_URL` empty and no cross-origin allowlist entry is needed. For a separate Vercel frontend and Node backend, set both values in their respective hosting dashboards; Vite's value is applied when rebuilding the frontend.

## Tests performed

`npm run build` passed (TypeScript and production bundle). `npm test` passed: 65 checks, including the Vercel function, mocked provider requests from Kandivali and Marol, provider failure and missing-key behavior, coordinate validation/order, segment progress, turn geometry, GPS noise, and arrival. The build reports the existing large Three.js chunk warning. Selenium browser suites passed: `python tests/e2e.py` (23/23) and `python tests/e2e_exterior.py` (16/16), including phone/tablet layout and no severe browser console errors. One screenshot capture timed out under software rendering; its related UI assertions still passed.

The deployed Vercel endpoint was checked live. GET returned the expected `405` (POST only); the deployed frontend bundle contains the route API call, AR navigation, GPS loss handling, arrival state, and progress UI. Five real GraphHopper route requests returned routes to the Saifee Masjid target: Kandivali center 15.1 km, Kandivali railway station 13.9 km, Kandivali West Metro 16.1 km, Akurli Metro 12.5 km, and 72 Corp in Saki Naka 2.3 km. A Selenium WebDriver browser smoke test simulated the 72 Corp GPS point (±15 m), clicked Use GPS, selected Saifee Masjid, and reached active AR guidance; it showed 2,285 m remaining and a next turn in 444 m. The 72 Corp start used published RERA coordinates; Kandivali points used published area/station coordinates. These were remote route calculations, not physical GPS traces or field-verified walking routes.

The user later reported an on-site mobile navigation test and estimated the route, distance, and guidance were “about 98%” accurate in that session. This is a subjective, single-session report: no GPS trace or independent route/distance measurement was captured, so it is not a measured accuracy rate or a guarantee for other trips/devices.

## Remaining limitations

- The current Vercel deployment has the `/api/navigation/route` function and its server-side key configured; live route and AR smoke requests succeeded. For future Vercel deployments, keep the key in Vercel Environment Variables, leave `VITE_API_BASE_URL` empty, and redeploy. For a separate Node backend, configure the key there and set `VITE_API_BASE_URL`/`CORS_ORIGINS` as described above.
- The existing standard 3D route planner and Street Walk continue to use the local park graph and simulation. Long-range GPS routing is currently integrated into camera navigation only.
- The 3D twin/search catalogue covers Saifee Park and nearby Marol, not Kandivali buildings. GPS starts in Kandivali can route to supported Saifee Park destinations, but the app cannot currently list/select every building in Kandivali as a destination.
- Rerouting replaces the route with the provider response. The app has no separate persistent backend route-session state.
- GPS filtering and progress logic still need repeatable testing against recorded walking traces, including parallel streets and weak satellite reception.

## Real-world tests still required

- Walk routes from Kandivali and Marol Naka Metro Station to supported Saifee Park destinations with the configured backend.
- Compare route geometry and distance with observed walkable paths; test route deviation and recovery.
- Repeat camera, location permission, accuracy, temporary GPS loss, compass, and exit-cleanup checks across iOS and Android.
- Confirm destination arrival at several GPS accuracy levels and verify against physical entrances.
