# Saifee Park 3D Digital Twin

An interactive 3D map of the Saifee Park neighbourhood (React, Three.js, Vite). It has two parts:

1. **Exterior map** (done): ground, roads and about 500 buildings built from OpenStreetMap, named landmarks, search and directions, an aerial camera and a first-person Street Walk.
2. **Interiors** (workflow done, real content pending): upload an iPhone LiDAR scan and a walkthrough video for a building floor, then view them in an interior viewer. The only step that still needs a person on site is **capturing the interiors**. See `docs/CAPTURE_GUIDE.md`.

> Interior features have been tested with synthetic **SAMPLE** files only, never with a real iPhone scan. See `docs/TEST_REPORT.md`.

## Requirements

- Node.js 22 or later. No extra npm packages are needed for the interior server.
- Optional: [Blender](https://www.blender.org) on the server computer, only to convert **USDZ** scans to GLB. GLB and RoomPlan JSON work without it.
- Optional, for the browser tests: Google Chrome, Python 3 and `selenium`.

## Install and run

```bash
npm install
npm run serve     # builds the app, then starts the server (use this the first time)
npm start         # starts the server on an existing build
```

Open <http://127.0.0.1:4173>. One Node process serves the 3D app and the upload API, so uploads are saved on disk and survive restarts.

For development, `npm run dev:full` runs the API (port 4173) and Vite (port 5173) together; open the Vite address. Plain `npm run dev` runs only the map. The Interiors panel then reports that the interior server is offline.

### Options (environment variables)

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `4173` | Port to listen on |
| `HOST` | `127.0.0.1` | Interface. Use `0.0.0.0` to allow other computers on your network. There is **no login**, so only do this on a trusted network. |
| `DATA_DIR` | `./data/interiors` | Where uploaded files and the index are stored. Back this folder up. |
| `BLENDER_PATH` | auto-detect | Full path to the Blender executable for USDZ conversion |

PowerShell example: `$env:PORT=8080; npm start`.

## Using the exterior map

- **Aerial 3D:** drag to rotate, scroll or the +/- buttons to zoom, right-drag to pan, compass to reset north.
- **Street Walk:** click the canvas to capture the mouse, WASD to move, Space to jump, Esc to release.
- In Street Walk, setting a valid source and destination hides the route planner and keeps the blue 3D route visible. Use **Route** to reopen the planner.
- Search for a place, click a building or a minimap pin for its card, and use **Directions** or **Walk Here**.
- Some places cannot be routed. Emerald and CGI sit on road fragments that are not connected to the rest of the network in the OSM data, and Fatemi Mohalla is an area label. The search panel groups these separately rather than drawing a wrong route.

## Mobile PWA and camera navigation

Deploy the production build on an HTTPS host (`npm run build`). On Android, open the site in Chrome and choose **Install app** from the browser menu or use the in-app install button when it appears. On iPhone or iPad, open the site in Safari, tap **Share**, then **Add to Home Screen**. The app shell, local map data, 3D model assets, and up to 300 recently used satellite tiles are cached for repeat visits; camera navigation and live satellite tiles still need their device permissions and network access.

Tap **AR Nav** beside **Street Walk**, choose a destination, and tap **Use GPS** to set your current phone location as the source. Then tap **Start AR Navigation**. GPS walking routes come from the configured server-side GraphHopper endpoint; Vercel deployments need `GRAPHHOPPER_API_KEY` set in the project environment. The destination list contains supported Saifee Park/Marol places; it does not include every building in Kandivali. Allow rear-camera access when prompted. The overlay shows GPS turn guidance but does not draw virtual buildings or claim the route is physically aligned to the road. A secure HTTPS origin is required. iOS compass access is optional and may require accepting the motion/orientation prompt; without a usable heading the app still shows route direction and GPS progress. Exit camera navigation to stop the camera and location tracking. If permission is refused, allow it in browser settings or continue with the normal route panel.

On touch devices, Street Walk uses the on-screen arrow pad to move and the swipe area to look around. Desktop Street Walk continues to use WASD and mouse pointer lock.

## Using interiors

1. Click the cube button at the top right (**Interiors**).
2. **Add interior scan / video**, choose a building, floor and files, then **Import**.
3. Buildings with an interior show an **Interior View** button on their card.
4. In the viewer: drag to orbit, scroll to zoom, switch floors, click a room to fly to it and jump the video to its timestamp, and press Esc or **Exterior** to leave.

To try the workflow without real scans, select a building and use **Try a sample interior**. Sample content is labelled SAMPLE everywhere.

### Supported files

| Type | Formats | Notes |
|---|---|---|
| 3D model | `.glb` | Checked for structure, bounds and size. Warns above 80 MB or if units look wrong. Limit 300 MB. |
| 3D model | `.usdz` | Needs Blender on the server. |
| 3D model | RoomPlan `.json` | Walls, doors, windows and objects become simple boxes. Based on Apple's documented format, not verified against a real device export. |
| Video | `.mp4`, `.mov` | H.264 plays everywhere. HEVC (iPhone default) may not play in some browsers, and the app warns you. Limit 2 GB. |

Files are validated by their **content**, not their extension. A file that fails is rejected with a reason. An import is all-or-nothing, and the same file for the same building and floor is refused as a duplicate.

## Tests

```bash
npm test                 # 3 server suites + routing: no browser needed
npm test -- --e2e        # also runs the headless-Chrome upload-to-viewer test (needs `npm run build`)
python tests/e2e_exterior.py   # exterior interaction test
```

## More

- `docs/CAPTURE_GUIDE.md`: how to capture and upload on site
- `docs/ARCHITECTURE.md`: how it is built
- `docs/TEST_REPORT.md`: what was verified and what was not
"# Saifee-Park-3DMap-IGG" 
"# Saifee-park-3DMAP-digital-twin" 
