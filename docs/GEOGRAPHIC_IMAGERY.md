# Geographic & Satellite Imagery Architecture

## Multi-Level Geographic Zoom-Out
The application connects the local Three.js metric coordinate frame (`ORIGIN_LAT = 19.11413`, `ORIGIN_LON = 72.875916` at Saifee Masjid, Marol, Mumbai) to **MapLibre GL JS** (`src/components/geo/GeographicMapView.tsx`, lazy-loaded only when zooming out):

1. **Level 1 – Detailed 3D Digital Twin**: Three.js scene (`SaifeeParkScene`) with progressive LOD buildings, A\* routes, Street Walk, and interiors.
2. **Level 2 – Neighbourhood Satellite View (Marol & Andheri)**: Triggered automatically when zooming out past `350 m` (or via the `Andheri` level pill). The Three.js canvas pauses (`frameloop="demand"`) and fades out so there are no duplicate overlapping ground surfaces.
3. **Level 3 – Mumbai, India & 3D Earth Globe**: MapLibre GL JS `globe` projection (`zoom 1.0–12.9`) smoothly transitions from Mumbai to India and the full 3D Earth. Zooming back in past `zoom >= 16.6` near Saifee Park (or selecting a search result / clicking the Saifee Park pin) returns seamlessly to Level 1 at the matching `(x, z)` coordinate and heading.

## Satellite Imagery Sources, Licensing & API Keys
- **Base Satellite Layer**: Esri World Imagery (`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}`)
- **Place & Boundary Labels**: Esri World Boundaries and Places (`https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}`)
- **API Keys**: None required for development/prototyping.
- **Attribution**: Displayed via MapLibre's `AttributionControl` (`Tiles © Esri — Esri, Maxar, Earthstar Geographics, GIS User Community`).
- **Production / Commercial Note**: Esri ArcGIS Online basemaps are free for attributed non-commercial / evaluation use; high-volume or commercial production deployments on Vercel should review Esri's Master License Agreement or swap the tile URL in `GeographicMapView.tsx` to a licensed commercial provider (e.g., Mapbox, MapTiler, or Planet).
