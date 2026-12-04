# Architecture

## Overview

```
Browser (React + react-three-fiber)            Node 22 server (server/index.mjs, no npm packages)
 ├─ Exterior canvas (always mounted)    <───>   ├─ serves dist/ (the built app) and /samples
 ├─ Interior library / upload dialog            ├─ /api/health, /api/interiors, /api/uploads
 └─ Interior viewer (lazy-loaded chunk)         ├─ validates + imports uploads
                                                └─ data/interiors/  (files + index.json)
```

`npm start` runs one process that serves both the app and the API, so a restart never loses data: everything lives in `DATA_DIR`.

## Exterior (`src/`)

- `utils/osmLoader.ts` reads `public/data/saifee_park_osm.geojson` and builds buildings, roads, landuse, landmarks and the road graph. It also classifies each landmark's routing status (`routable`, `area-label`, `no-road-link`) from the road graph's connected components.
- `components/world/*` draws the ground, roads, archetype buildings and trees. `DomLabel` is a small DOM label component used instead of drei's `<Html>`.
- `components/cameras/*` holds the aerial orbit controls and the first-person controller with polygon collision.
- `components/ui/*` holds search, directions, the info card, the minimap and the map controls.

## Interiors

### Frontend (`src/interior/`)

| File | Role |
|---|---|
| `api.ts`, `useInteriors.ts`, `types.ts` | API client (XHR upload with progress), list/health hook, shared types |
| `InteriorLibrary.tsx` | Panel listing imported interiors, "Add" and "Try a sample" |
| `UploadDialog.tsx` + `useUploadForm.ts`, `BuildingPicker.tsx`, `FileSlot.tsx`, `RoomEditor.tsx` | The upload form and its state |
| `InteriorViewer.tsx` + `ViewerSidebar.tsx`, `VideoPanel.tsx` | The viewer overlay, floor and room controls, video |
| `InteriorScene.tsx` | The 3D scene. It is **lazy-loaded**, so the interior code is only downloaded when a viewer opens |
| `loadSamples.ts` | Imports the bundled SAMPLE content through the normal upload path |

The viewer is an overlay with its own canvas. The exterior canvas stays mounted underneath, so closing the viewer returns to the same exterior view without reloading.

### Backend (`server/`)

- `upload.mjs`: streams an upload to a staging file (hard size limit), then validates by **content**: GLB structure (`glb.mjs`), RoomPlan JSON (`roomplan.mjs`), MP4/MOV codec and duration (`video.mjs`), USDZ (`convert.mjs`, via Blender). It returns warnings and errors, and a SHA-256 for duplicate detection.
- `importer.mjs`: turns validated uploads into an interior record. It is **all-or-nothing**: files are moved into the final folder and the index entry is written last, so a failure leaves nothing half-imported. Duplicate files for the same building and floor are refused.
- `lib/store.mjs`: the on-disk store. Index writes are atomic (temp file then rename). A corrupt index is moved aside (quarantined) rather than overwritten.
- `lib/http.mjs`: size limits, JSON reading, and HTTP Range support so video can seek.
- `lib/glbWriter.mjs`: writes GLB files, which converts RoomPlan JSON into a model and builds the sample content.

### Data layout

```
data/interiors/
  index.json                  list of interiors (atomic writes)
  <interior-id>/model.glb
  <interior-id>/walkthrough.mp4
```

## Tests

- `tests/test-*.mjs`: server and logic tests (no browser).
- `tests/e2e.py`, `tests/e2e_exterior.py`: headless Chrome against the production build, driven by `data-testid` attributes.

## Decisions

- **No new npm packages.** The server uses Node built-ins only to keep the handover small.
- **Blender is optional**, used only for USDZ. Everything else works without it.
- **No authentication.** The server binds to `127.0.0.1` by default. See the limitations in `docs/TEST_REPORT.md` before exposing it.
