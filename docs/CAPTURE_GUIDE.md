# Interior capture guide (iPhone)

This is the only step that has to happen on site. Everything after it (upload, import, viewing) is done in the app.

> **Status:** The upload and viewer workflow has been tested with synthetic SAMPLE files only. It has **not** been tested with a real iPhone scan. See `docs/TEST_REPORT.md`, "Open items".

## 1. What you need

| Item | Requirement |
|---|---|
| Device for 3D scanning | An iPhone or iPad Pro with a **LiDAR scanner**. For iPhone this means the Pro models from iPhone 12 Pro onwards. Standard iPhones have no LiDAR and cannot do a RoomPlan scan. |
| iOS | iOS 16 or later for RoomPlan. Merging several rooms into one structure needs iOS 17 or later. |
| Capture app | RoomPlan is an Apple **SDK** (an API for developers), not an app you download from Apple. Scanning needs an app that is built on it. Pick one that can export **USDZ** (preferred) or **GLB**. This project does not endorse a specific app, so check the export options before you go on site. |
| Video | Any iPhone camera works. |
| Light | Switch on all lights. LiDAR works in dim rooms but the video does not. |

Check Apple's current device list before buying or borrowing a device: <https://developer.apple.com/augmented-reality/roomplan/>.

## 2. Capture recommendations

**3D scan (per floor, or per room if the app only does one room at a time)**
1. Open doors and move any loose clutter. Close curtains over large windows because glass and mirrors confuse LiDAR.
2. Walk slowly. Keep the phone at chest height and sweep each wall, then the ceiling and the floor.
3. Finish with a loop back to your starting point. Wait until the app says it is done.
4. Do one scan per floor. Keep file size sensible (under about 100 MB). Very large scans load slowly in browsers. The importer warns you about big files.

**Walkthrough video**
1. Record **landscape**, 1080p, 30 fps.
2. Walk the same route as the scan. Say or note the room names so you can enter timestamps later.
3. Keep it to a few minutes per floor.
4. **Format:** iPhones record HEVC (H.265) by default. Many browsers cannot play it. Before you upload, either:
   - set *Settings, Camera, Formats* to **Most Compatible** before recording (this records H.264), or
   - export the video as H.264 MP4 with any video tool.

   The importer tells you which codec it found and warns you if it is not widely playable.

## 3. Export

| What you have | What to export | Notes |
|---|---|---|
| RoomPlan-based app | **USDZ** | Converted to GLB on the server. This needs Blender installed on the server computer (`BLENDER_PATH`). Without Blender, USDZ uploads are refused with a clear message. |
| App that can export glTF | **GLB** | Works with no extra tools. This is the most reliable path. |
| RoomPlan `CapturedRoom` JSON | **JSON** | Walls, doors and windows are drawn as simple boxes. The parser follows Apple's documented structure but has **not been checked against a real device export**. |
| Video | **MP4 (H.264)** or MOV | |

## 4. Upload

1. Start the app with `npm start` and open the address it prints. The 3D map opens.
2. Click the cube button (**Interiors**) at the top right, then **Add interior scan / video**.
3. Choose the building. Select it on the map first and it is pre-filled.
4. Enter the **floor number** (0 = ground, 1 = first floor, -1 = basement) and an optional label.
5. Choose the **3D scan** file and the **video** file. Each is checked as it uploads, and you see the triangle count, codec and duration, plus any warnings. A file that fails is rejected with a reason.
6. Optionally add **rooms**. Give each a name and the time it starts in the video (`m:ss`).
7. Press **Import**. The interior viewer opens. Check it against the real place.

If you upload the same file again for the same building and floor, the app flags it as a duplicate and refuses it.

## 5. Information to write down on site

For each floor: building name, floor number and label, the room names and the video time where each starts, and the date. Note anything missing, for example rooms you could not enter.

## 6. If something goes wrong

| Message | What to do |
|---|---|
| "The interior server is not running" | Start the app with `npm start`. |
| USDZ rejected, Blender missing | Install Blender and set `BLENDER_PATH`, or export GLB. |
| "This browser cannot play the video" | Re-export as H.264 MP4. |
| Model looks wrong or empty | Check the triangle count shown after upload. Re-scan, or export again from the capture app. |
