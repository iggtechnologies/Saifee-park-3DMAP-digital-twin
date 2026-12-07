# Saifee Park 3D Digital Twin — Codebase Study Notes

This guide explains what the project does, how its parts connect, which files matter most, and how to answer common technical questions. It is based on the code currently in this repository.

## 1. Project in one minute

This is a browser-based 3D map of the Saifee Park neighbourhood in Marol, Mumbai. It combines an interactive exterior map with an optional interior-scan library.

- The **exterior** shows roads, building footprints, trees, landmarks and labels. Users can explore from above or walk through the scene, select places, search and request walking directions.
- The **interior workflow** lets a user associate a 3D scan and/or walkthrough video with a building and floor. The server checks the uploaded file, stores it on disk and makes it available in a 3D viewer.
- Geographic features are mainly loaded from a bundled **OpenStreetMap GeoJSON** file. Many building shapes and heights are visual approximations, and the interface includes accuracy/source notes to communicate that.
- The project does not require a hosted database or third-party backend service. Its interior API is a small Node.js server and its index/files are stored on disk.

## 2. Tech stack

| Area | Technology | Purpose |
|---|---|---|
| Language | TypeScript, TSX | Typed app logic and React UI |
| UI | React 19, React DOM | Components, state, dialogs and panels |
| 3D graphics | Three.js | 3D objects, materials, cameras, geometry and rendering |
| React/Three bridge | `@react-three/fiber` | Describes a Three.js scene with React components |
| 3D helpers | `@react-three/drei` | GLB loading, camera controls, pointer lock and other helpers |
| Build/dev server | Vite 8, React Vite plugin | Local development and production bundling |
| CSS | Plain CSS plus Tailwind CSS 4 / Vite plugin | Global styles and utility classes |
| Icons | `lucide-react` | Interface icons |
| Interior backend | Node.js 22+ built-in HTTP, filesystem, streams and crypto APIs | Serves the app and handles/validates/stores interior uploads |
| Main map data | OpenStreetMap GeoJSON, bundled locally | Building outlines, roads, land use and points of interest |
| Extra map references | ColonyMAP PDF, street-view image, derived GeoJSON/markers | Help reconstruct and compare the neighbourhood |
| 3D assets | GLB/glTF and Blender `.blend` files | Bundled neighborhood model, sample interior models and source scenes |
| Optional conversion | Blender executable | Converts USDZ uploads to GLB; not needed for GLB or RoomPlan JSON |
| Browser tests | Selenium + Python + Chrome (optional) | Drives end-to-end interaction tests |

The exact JavaScript package versions are recorded in `package.json` and pinned/locked by `package-lock.json`. The backend intentionally uses Node built-ins and has no Express or database dependency.

## 3. How to start and build it

- `npm install` installs the JavaScript packages.
- `npm run dev` starts only Vite. The exterior app works, but the interior API is unavailable unless a separate API is running.
- `npm run dev:full` starts the Node API and Vite together. Vite proxies `/api` requests to port 4173.
- `npm run build` runs the TypeScript project build and then Vite's production build, writing the browser app to `dist/`.
- `npm run serve` builds first and then starts the production server.
- `npm start` starts the production server using the existing `dist/` build.
- `npm test` runs the Node validation/import/persistence/routing suites. `npm test -- --e2e` also runs the browser upload/viewer flow; `python tests/e2e_exterior.py` exercises the exterior.

In production one Node process serves both the built web app and `/api`. `PORT`, `HOST`, `DATA_DIR` and `BLENDER_PATH` can change the port, bind address, data folder and Blender executable. The default host is `127.0.0.1`.

## 4. Big-picture architecture

```text
Browser
  React App (src/App.tsx)
    ├─ exterior UI ── SaifeeParkScene ── React Three Fiber / Three.js
    │                                  ├─ OSM GeoJSON → parsed world → 3D geometry
    │                                  ├─ road graph → A* route → route drawing
    │                                  └─ camera controls / collision / selection
    └─ interiors UI ── API client ───────┐
                                         │ HTTP /api
Node server (server/index.mjs) ◄─────────┘
  ├─ upload stream → staging file → content validation
  ├─ import → final interior folder + index.json
  ├─ metadata, update/delete and streamed model/video routes
  └─ static built app from dist/
```

### Exterior startup path

1. `src/main.tsx` mounts `App` into the root HTML element.
2. `App` calls `loadOsmWorld()` on startup.
3. `src/utils/osmLoader.ts` fetches `/data/saifee_park_osm.geojson`, converts longitude/latitude into local X/Z metres, parses features and creates the road graph and landmarks.
4. `App` installs that graph for routing, sets building colliders, and passes the loaded world and UI state into `SaifeeParkScene`.
5. `SaifeeParkScene` creates the Three.js canvas, lighting, scene objects and both camera controllers. The map UI stays in React DOM around the canvas.
6. Selecting, searching, walking or routing changes state in `App`; props carry the relevant changes to the scene and controls.

If the GeoJSON cannot load, `App` marks OSM as failed and the scene can use `SaifeeParkGLB` as a fallback scene. The file is at `public/models/Saifee_Park_Blockout_v2.glb`.

### Interior upload path

1. The UI collects building, floor, room names/timestamps and optional model/video files.
2. `src/interior/api.ts` sends each file to `POST /api/uploads`. It uses `XMLHttpRequest` because it can report upload progress.
3. `server/upload.mjs` streams bytes into a staging area with a size limit, detects the file from its contents, then calls the relevant validator.
4. After upload, the UI submits upload IDs and metadata to `POST /api/interiors`.
5. `server/importer.mjs` checks metadata and validation state, materializes any converted model, prevents duplicate files for the same building/floor, moves files into a final folder and records the interior.
6. `server/lib/store.mjs` persists the index using a temporary file and rename. The model/video URLs are served by the API; videos support HTTP Range requests so browsers can seek.
7. `InteriorViewer` opens over the exterior. Its 3D scene is lazy-loaded and the exterior remains mounted beneath it.

## 5. Important files and why they matter

### Start here

| File | Why it matters |
|---|---|
| `README.md` | User-facing overview, install/run instructions, feature guide and supported upload formats. |
| `docs/ARCHITECTURE.md` | Short architecture description and important design decisions. |
| `docs/CAPTURE_GUIDE.md` | How to capture and upload a real interior scan/video. It clearly says real iPhone scans have not yet been verified in this workflow. |
| `package.json` | Dependencies and commands (`dev`, `build`, `start`, `test`). |
| `index.html` | Browser document shell containing the app root. |
| `vite.config.ts` | Vite plugins and `/api` development proxy configuration. |
| `tsconfig*.json` | TypeScript compiler settings for the app and build tooling. |
| `eslint.config.js` | Lint rules. |

### The 3 most important files to remember

| File | Why it matters |
|---|---|
| `src/App.tsx` | Main coordinator: loads map data, holds important app state, connects the UI and scene, and decides what happens when a user selects, walks to or routes to a place. |
| `src/utils/osmLoader.ts` | Turns the raw OSM GeoJSON into the buildings, road lines, landmarks and graph used by the app. This is where real-world map data first becomes usable project data. |
| `src/utils/roadBuilder.ts` | Turns road center lines and widths into visible 3D road surfaces, footpaths and markings. Read this with `UrbanGround.tsx` when explaining how roads are drawn. |

Other source files are organized by role: `src/components/` renders the 3D scene and controls; `src/interior/` is the scan/video interface; `server/` is the upload API and storage; `src/data/` contains fallback/hand-entered map data; `public/` contains files served to the browser; `tests/` checks behavior; `tools/`, `claude-tools/` and `references/` support development and map research.

### Static assets, references and tools

| Path | Role |
|---|---|
| `public/data/saifee_park_osm.geojson` | Main locally served geographic dataset used by the exterior renderer. |
| `public/models/Saifee_Park_Blockout_v2.glb` | Public copy of the GLB fallback model. |
| `public/samples/` | Sample GLBs/video/manifest for trying the interior workflow. |
| `references/` | Source ColonyMAP PDF, street-view image, exported GeoJSON and derived/rendered analysis evidence. |
| `map_analysis.md` | Human-readable reconstruction report; it distinguishes observations from estimates and describes uncertainty in the schematic map. |
| Root `.blend` and `.glb` files | Blender source/blockout scenes and exported models. `.blend1` files are Blender backups. |
| `tools/` | Development/sample helpers, including `dev-full.mjs`, sample generation and test-video fixture generation. |
| `claude-tools/` | Research, map-analysis, model-inspection and browser-probing scripts. These are auxiliary workflows, not needed to run the main web app. `analyse_maps.py` reads the supplied PDF/image and writes `map_analysis.md`; it expects Python packages and a local API key/config that are not part of the npm app. |
| `tests/` | Node tests, fixtures, and Selenium/Python end-to-end tests. |
| `screenshots/`, `*.txt` at root | Development/test evidence and captured outputs, not runtime dependencies. |
| `data/interiors/` | Runtime upload store, created/used by the server and ignored by Git. It contains private/user-uploaded files and an index. |
| `dist/`, `node_modules/` | Generated build/dependency folders; not source files. |

## 6. Important functions and concepts to explain

### `loadOsmWorld()` and `parseOsmGeoJSON()` — `src/utils/osmLoader.ts`

`loadOsmWorld()` fetches the bundled GeoJSON once and caches the promise so repeated callers do not re-parse the entire map. `parseOsmGeoJSON()` turns raw features into app-shaped data: building footprints, roads, land-use rings, landmarks, bounds and a road graph. Longitude/latitude are projected into a local flat metre-like X/Z coordinate system around Saifee Masjid. This is a small-area approximation, not a globe-scale GIS projection.

### How roads are made, in theory

Think of each OSM road as a **line down its middle**, plus a road type and width. The line is called a centerline. It describes where the road goes; it is not yet a road-shaped 3D object.

1. **Read the map:** `osmLoader.ts` reads each road's points and tags (such as `residential`, `service` or `footway`) from GeoJSON. It converts GPS-style longitude/latitude to the scene's local X/Z coordinates and assigns a width based on the road type.
2. **Prepare the lines:** `UrbanGround.tsx` calls `makeCtx()` from `groundCtx.ts`. That prepares road points and nearby-building checks. `buildRoads()` in `roadBuilder.ts` samples long/bendy lines at regular intervals and calculates a sideways direction (a normal) at each point.
3. **Give the line width:** At each sampled point, the builder moves half the road width to each side of the centerline. It joins these left/right edges into flat four-corner sections (quads). Many quads joined together form a continuous ribbon, like extruding a flat strip along the road path.
4. **Make separate surfaces:** Drivable roads become asphalt ribbons. Wider roads may get dashed center markings. Suitable roads get raised sidewalk ribbons on both sides; footways become narrower path ribbons. Sidewalk sections are skipped if they would overlap a building or another road.
5. **Draw them:** `UrbanGround.tsx` turns the collected vertices into Three.js meshes, applies asphalt/concrete materials and places the road surfaces just above the ground. Their small height offsets help prevent flickering where surfaces overlap.

In short: **OSM centerline + width → local points → offset edges → joined mesh strips → Three.js materials.** This is procedural geometry: the project builds the road shapes from map data when the scene is prepared instead of storing every road as a separate hand-modeled object.

### `setActiveRoadGraph()`, `findNearestNodeId()` and `findShortestRoute()` — `src/utils/routing.ts`

`setActiveRoadGraph()` creates a lookup table and adjacency list from road nodes/edges. `findNearestNodeId()` connects a place/player position to its closest road node. `findShortestRoute()` uses the A* search algorithm: it tracks known travel distance (`gScore`) plus straight-line estimated remaining distance (`fScore`), then reconstructs the route and turn instructions. A route can fail when road data is disconnected or the destination is an area label rather than a routable point.

### `App()` — `src/App.tsx`

`App` is the coordinator, not the detailed renderer. It stores the selected place, visible layers, camera mode, player position, route endpoints and interior panel/view state. It loads OSM data, derives the active route, and provides event handlers such as `focusPlace`, `handleWalkHere`, `handleNavigateHere` and `openInterior`. Render-heavy details live in child components.

### `SaifeeParkScene()` — `src/components/world/SaifeeParkScene.tsx`

Creates the WebGL canvas and shared lighting/environment. It selects OSM scene rendering when parsed OSM data is available, or the bundled GLB fallback when loading fails. It attaches aerial and first-person camera controllers and wraps the 3D scene in an error boundary.

### `FirstPersonController()` — `src/components/cameras/FirstPersonController.tsx`

Uses pointer lock to capture mouse look. Keyboard input changes the player velocity, a frame loop updates position smoothly, gravity/jump update height, and `resolvePlayerCollision()` prevents walking through buildings. It reports player movement to the app for the minimap and checks nearby landmarks for interaction.

### `handleUpload()` / `handleImport()` — server upload workflow

The upload route validates a temporary file before it is eligible for import. The import route checks metadata and upload IDs again, creates the final files and persists the record. This separation is useful: a file can be uploaded and reviewed before the user commits it to a building/floor. The import logic aims to keep the index and file set consistent if something fails.

### GLB, RoomPlan and video validators

- `validateGlb()` (`server/lib/glb.mjs`) checks that the binary follows the GLB container structure and that its JSON/binary sections and model contents are plausible.
- `convertRoomPlan()` (`server/lib/roomplan.mjs`) translates room dimensions and transforms into simple geometry. It produces an approximate box model, not a photoreal scan.
- `inspectVideo()` (`server/lib/video.mjs`) reads MP4/MOV structure to inspect codec and duration without loading a full video into memory.
- `convertUsdToGlb()` (`server/lib/convert.mjs`) invokes Blender only for formats that need conversion.

## 7. Data accuracy and limitations

- The OSM extract provides useful real-world locations and outlines, but tags can be missing or imperfect.
- A footprint/name sourced from OSM does not mean a rendered building facade or height is surveyed. Some levels are inferred; many building appearances are procedurally generated archetypes.
- The ColonyMAP source is a schematic community map and not a land survey. `map_analysis.md` explicitly separates observed details from estimates.
- `src/data/ezziMarkers.ts` contains PDF-derived marker positions/alignment, not a replacement for surveyed coordinates.
- Some destinations cannot be routed because their nearby road fragments are disconnected in the supplied graph, or because the item is an area label rather than a point destination.
- The interior capture guide says real iPhone/RoomPlan scans have not been tested with this workflow. Synthetic sample files verify the software path only.
- RoomPlan JSON is rendered as simplified boxes. USDZ conversion depends on Blender being installed and discoverable.
- The default API has no sign-in. Binding it to `0.0.0.0` exposes it to the local network, so it should only be used on a trusted network.

One documentation issue in this checkout: `README.md` links to `docs/TEST_REPORT.md`, but that file is not present in `docs/` in this repository version. Treat the README's detailed test-report link as stale until the file is restored or the link is updated.

## 8. Common questions and short answers

**What does the project do?**  
It is an interactive 3D neighborhood map with a first-person walk mode, search/directions, and a workflow for attaching interior scans/videos to buildings.

**What is the frontend?**  
React and TypeScript, with Three.js rendered through React Three Fiber. Vite serves it during development and builds static files for production.

**What is the backend?**  
A lightweight Node.js HTTP server using built-in modules. It serves the built frontend and provides upload, interior metadata and file endpoints.

**Where does map data come from?**  
Primarily from the local `public/data/saifee_park_osm.geojson` file, plus hand-entered fallback landmarks/road data and PDF-derived references.

**How does directions work?**  
Places are associated with road graph nodes, and A* searches the graph for the lowest-distance route. The app then derives route lines and turn descriptions.

**Where are uploaded scans saved?**  
Under `data/interiors/` by default, with metadata in an index JSON. `DATA_DIR` changes the storage folder.

**Why is upload progress available?**  
The frontend uses `XMLHttpRequest`, whose upload events report bytes sent. A plain `fetch()` upload does not provide the same widely supported progress callback.

**Why can the app work without a database?**  
Interior records and files are small enough for this project's handoff workflow to persist in the filesystem. The JSON index is updated atomically. This is not a multi-user database service.

**What file types can be uploaded?**  
GLB, USDZ (with Blender), RoomPlan JSON for a simplified model, and MP4/MOV video. Validation inspects file contents; extensions alone are not trusted.

**What is the biggest technical risk/unknown?**  
The map's visual accuracy is bounded by source data and approximations, and real on-site iPhone scans have not yet been verified end to end. The API also has no authentication.

## 9. A good reading order

1. `README.md` — what a user can do and how to run it.
2. `docs/ARCHITECTURE.md` — component and data-flow map.
3. `package.json`, `src/main.tsx`, `src/App.tsx` — stack and app coordination.
4. `src/utils/osmLoader.ts`, `src/utils/roadBuilder.ts`, `src/components/world/UrbanGround.tsx` — map-to-road rendering path.
5. `src/utils/routing.ts`, `src/types/map.ts` — route logic and shared data shapes.
6. `src/interior/api.ts`, `useUploadForm.ts`, then `server/index.mjs`, `api.mjs`, `upload.mjs`, `importer.mjs`, `server/lib/*` — interior data path.
7. `tests/test-*.mjs` and `tests/e2e*.py` — what behaviors the automated checks cover.
8. `claude-tools/` and `references/` — research/reconstruction workflow and its evidence.

