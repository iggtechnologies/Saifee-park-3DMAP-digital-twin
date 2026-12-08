# GPS Navigation Fix Report

## Root causes found

- GPS camera navigation selected the nearest node in the Saifee Park OSM road graph. Coordinates outside that extract were therefore routed against an unrelated local graph, so distant routes could fail or start from a misleading node.
- Progress selected the nearest route vertex on every GPS update. Loops, dense geometry, and parallel segments could move the selected vertex backward or sideways.
- Remaining distance was rebuilt from the selected vertex and then increased by a straight-line landmark-to-road offset. This mixed route and straight-line measurements, allowing distance to rise and disagree with route progress.
- Turn guidance used the vertex after the nearest vertex and local geometry. A noisy vertex change could change the announced maneuver.
- The existing Vercel deployment is static-only and has no route API. No routing provider or protected API key was configured.

## Files changed

- `server/api.mjs`: protected GraphHopper route proxy with coordinate validation and explicit unavailable/error responses.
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

`npm run build` passed (TypeScript and production bundle). `npm test` passed: 64 checks, including mocked provider requests from Kandivali and Marol, provider failure and missing-key behavior, coordinate validation/order, segment progress, turn geometry, GPS noise, and arrival. The build reports the existing large Three.js chunk warning. No live GraphHopper request was made because this workspace has no configured provider key. The browser end-to-end suite could not start because Selenium reported `NoSuchDriverException`; no mobile device, camera, GPS walk, or AR field validation was performed.

## Remaining limitations

- Configure `GRAPHHOPPER_API_KEY` on the Node server. Set `CORS_ORIGINS` to the exact frontend origin and `VITE_API_BASE_URL` to the backend URL for separate hosting. Vercel's included configuration only serves the static frontend and does not supply this API route.
- The existing standard 3D route planner and Street Walk continue to use the local park graph and simulation. Long-range GPS routing is currently integrated into camera navigation only.
- Rerouting replaces the route with the provider response. The app has no separate persistent backend route-session state.
- GPS filtering and progress logic need testing with real walking traces, including parallel streets and weak satellite reception.

## Real-world tests still required

- Walk routes from Kandivali and Marol Naka Metro Station to supported Saifee Park destinations with the configured backend.
- Compare route geometry and distance with observed walkable paths; test route deviation and recovery.
- Check camera, location permission, accuracy changes, temporary GPS loss, compass behavior, and exit cleanup on iOS and Android.
- Confirm destination arrival at several GPS accuracy levels and verify against physical entrances.
