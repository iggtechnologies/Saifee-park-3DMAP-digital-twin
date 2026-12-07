import type { Landmark, RoadEdge, RoadNode, ZoneLabel } from '../types/map';
import { PDF_DERIVED_MARKERS, PDF_FIT } from '../data/ezziMarkers';
import { pointInPoly } from './groundGeom';

// Origin anchored at Saifee Masjid, Marol, Mumbai (from references/export.geojson)
export const ORIGIN_LAT = 19.11413;
export const ORIGIN_LON = 72.875916;
const M_PER_LAT = 110690;
const M_PER_LON = 111320 * Math.cos((ORIGIN_LAT * Math.PI) / 180);

export function lonLatToXZ(lon: number, lat: number): [number, number] {
  return [(lon - ORIGIN_LON) * M_PER_LON, -(lat - ORIGIN_LAT) * M_PER_LAT];
}

export function xzToLonLat(x: number, z: number): [number, number] {
  return [ORIGIN_LON + x / M_PER_LON, ORIGIN_LAT - z / M_PER_LAT];
}

export const COLONY_MOHALLAS: ZoneLabel[] = [
  { id: 'burhani', name: 'Burhani Mohalla', position: [-78, 22, -135], color: '#f3e8ff', bgColor: '#7e22ce' },
  { id: 'zainee', name: 'Zainee Mohalla', position: [-68, 22, -26], color: '#e0f2fe', bgColor: '#0369a1' },
  { id: 'jamali', name: 'Jamali Mohalla', position: [22, 22, -68], color: '#f1f5f9', bgColor: '#475569' },
  { id: 'fatemi', name: 'Fatemi Mohalla', position: [-18, 22, 34], color: '#fef9c3', bgColor: '#ca8a04' },
  { id: 'saifee', name: 'Saifee Mohalla', position: [-96, 22, 48], color: '#dbeafe', bgColor: '#1d4ed8' },
  { id: 'badri', name: 'Badri Mohalla', position: [-135, 22, 74], color: '#dcfce7', bgColor: '#15803d' },
  { id: 'ezzi', name: 'Ezzi Mohalla', position: [118, 22, -10], color: '#fce7f3', bgColor: '#be185d' },
];

function findGatePosition(buildings: OsmBuilding[]): [number, number] {
  const mubarak = buildings.find((building) => /mubarak manzil/i.test(building.name));
  const duvairat = buildings.find((building) => /al duvairat/i.test(building.name));

  if (!mubarak || !duvairat) {
    return [50, 55];
  }

  const minX = Math.max(mubarak.minX, duvairat.minX);
  const maxX = Math.min(mubarak.maxX, duvairat.maxX);
  const x = minX <= maxX ? (minX + maxX) / 2 : (mubarak.center[0] + duvairat.center[0]) / 2;
  const gapStart = Math.min(mubarak.maxZ, duvairat.maxZ);
  const gapEnd = Math.max(mubarak.minZ, duvairat.minZ);
  const gapMidpoint =
    gapStart < gapEnd
      ? (gapStart + gapEnd) / 2
      : (mubarak.center[1] + duvairat.center[1]) / 2;

  // Keep the gate on the far side of the nearby road while remaining between both footprints.
  return [x, Math.min(gapMidpoint + 3.5, gapEnd - 3.5)];
}

export interface OsmBuilding {
  id: string;
  name: string;
  polygon: [number, number][]; // [x, z] in meters
  center: [number, number];
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  levels: number;
  color: string;
  isSaifeeMasjid: boolean;
  isLandmark: boolean;
  /** Raw OSM `building=*` value (yes, apartments, hospital, school, ...). */
  tag: string;
  /** True only when OSM supplies building:levels; otherwise levels is a conservative estimate. */
  osmLevels: boolean;
  /** Shop/amenity kinds of OSM POI points that fall inside this footprint. */
  pois: string[];
}

export interface OsmRoad {
  id: string;
  name: string;
  highway: string;
  width: number;
  points: [number, number][]; // [x, z] in meters
}

export interface OsmLanduse {
  kind: string; // e.g. residential, recreation_ground, park, playground, forest
  ring: [number, number][];
}

export interface OsmWorldData {
  buildings: OsmBuilding[];
  landuse: OsmLanduse[];
  roads: OsmRoad[];
  landmarks: Landmark[];
  roadNodes: RoadNode[];
  roadEdges: RoadEdge[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

const MUMBAI_WALL_PALETTE = [
  '#ffffff',
  '#faf6ee',
  '#f5f1e8',
  '#f2f5f7',
  '#fcf8f0',
  '#eef2f5',
  '#f7f2e7',
  '#f3efe6',
];

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function getRoadWidth(highway: string): number {
  switch (highway) {
    case 'primary':
    case 'trunk':
      return 12;
    case 'secondary':
      return 10;
    case 'tertiary':
      return 8.5;
    case 'residential':
    case 'unclassified':
      return 6.5;
    case 'service':
      return 4.5;
    case 'footway':
    case 'path':
    case 'pedestrian':
      return 2.6;
    default:
      return 6.0;
  }
}

interface RawGeoJSON {
  features?: {
    id?: string;
    properties?: Record<string, string | number | undefined>;
    geometry?: {
      type: string;
      coordinates: unknown;
    };
  }[];
}

let cachedWorldPromise: Promise<OsmWorldData> | null = null;

export function loadOsmWorld(): Promise<OsmWorldData> {
  if (cachedWorldPromise) return cachedWorldPromise;

  cachedWorldPromise = fetch('/data/saifee_park_osm.geojson')
    .then((res) => {
      if (!res.ok) throw new Error(`Failed to load OSM GeoJSON (${res.status})`);
      return res.json() as Promise<RawGeoJSON>;
    })
    .then((geojson) => parseOsmGeoJSON(geojson));

  return cachedWorldPromise;
}

function classifyOsmCategory(
  name: string,
  props: Record<string, string | number | undefined>,
): Landmark['category'] {
  if (/saifee masjid|masjid|mosque|church/i.test(name) || props.amenity === 'place_of_worship') {
    return 'religious';
  }
  if (
    props.healthcare ||
    props.amenity === 'hospital' ||
    props.amenity === 'clinic' ||
    props.amenity === 'pharmacy' ||
    props.amenity === 'blood_bank' ||
    /hospital|clinic|medical|chemist|nursing|maternity|laboratory|health/i.test(name)
  ) {
    return 'medical';
  }
  if (/jamea|school|college|preschool|tutorial/i.test(name) || props.amenity === 'kindergarten') {
    return 'education';
  }
  if (props.shop || props.amenity === 'bank' || props.amenity === 'cafe' || props.amenity === 'restaurant') {
    return 'commercial';
  }
  return 'residential';
}

function parseOsmGeoJSON(geojson: RawGeoJSON): OsmWorldData {
  const buildings: OsmBuilding[] = [];
  const roads: OsmRoad[] = [];
  const landuse: OsmLanduse[] = [];
  const landmarks: Landmark[] = [];
  const seenLandmarkNames = new Set<string>();
  const poiPoints: { x: number; z: number; kind: string }[] = [];

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  const updateBounds = (x: number, z: number) => {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  };

  const features = geojson.features ?? [];

  for (let idx = 0; idx < features.length; idx++) {
    const feat = features[idx];
    const props = feat.properties ?? {};
    const geom = feat.geometry;
    if (!geom) continue;

    const rawId = String(feat.id ?? props['@id'] ?? `osm-${idx}`);

    // 1. Buildings (Polygon or MultiPolygon)
    if (props.building && (geom.type === 'Polygon' || geom.type === 'MultiPolygon')) {
      const rings =
        geom.type === 'Polygon'
          ? (geom.coordinates as [number, number][][])
          : (geom.coordinates as [number, number][][][])[0];
      const outer = rings?.[0];
      if (!outer || outer.length < 3) continue;

      const pts = outer.map(([lon, lat]) => {
        const [x, z] = lonLatToXZ(lon, lat);
        updateBounds(x, z);
        return [x, z] as [number, number];
      });

      let bMinX = Infinity,
        bMaxX = -Infinity,
        bMinZ = Infinity,
        bMaxZ = -Infinity;
      for (const [x, z] of pts) {
        if (x < bMinX) bMinX = x;
        if (x > bMaxX) bMaxX = x;
        if (z < bMinZ) bMinZ = z;
        if (z > bMaxZ) bMaxZ = z;
      }

      const cx = (bMinX + bMaxX) / 2;
      const cz = (bMinZ + bMaxZ) / 2;
      const name = String(props.name ?? `Building ${buildings.length + 1}`);
      const h = hashString(rawId + name);
      const parsedLevels = Number(props['building:levels']);
      const levels = Number.isFinite(parsedLevels) && parsedLevels > 0 ? parsedLevels : 3 + (h % 4);
      const height = levels * 3.35;
      const isSaifeeMasjid = /saifee masjid/i.test(name);
      const isNamed = Boolean(props.name);

      buildings.push({
        id: rawId,
        name,
        polygon: pts,
        center: [cx, cz],
        minX: bMinX,
        maxX: bMaxX,
        minZ: bMinZ,
        maxZ: bMaxZ,
        height,
        levels,
        color: MUMBAI_WALL_PALETTE[h % MUMBAI_WALL_PALETTE.length],
        isSaifeeMasjid,
        isLandmark: isNamed,
        tag: String(props.building),
        osmLevels: Number.isFinite(parsedLevels) && parsedLevels > 0,
        pois: [],
      });

      if (isNamed && !seenLandmarkNames.has(name.toLowerCase())) {
        seenLandmarkNames.add(name.toLowerCase());
        const cat = classifyOsmCategory(name, props);
        landmarks.push({
          id: rawId,
          name,
          category: cat,
          zone: /zainee/i.test(name)
            ? 'zainee'
            : /jamali/i.test(name)
              ? 'jamali'
              : /mubarak/i.test(name)
                ? 'fatemi'
                : /jamea/i.test(name)
                  ? 'campus'
                  : 'ezzi',
          position: [cx, 0, cz],
          focusTarget: [cx, height * 0.45, cz],
          cameraOffset: isSaifeeMasjid ? [35, 28, 42] : [28, 24, 32],
          interactionRadius: isSaifeeMasjid ? 36 : 20,
          model: isSaifeeMasjid ? 'Hand-built Saifee Masjid model' : 'OSM Footprint Archetype Building',
          accuracy: isSaifeeMasjid ? 'approximate' : 'osm-derived',
          description: isSaifeeMasjid
            ? 'Saifee Masjid, Marol. Hand-built model on its OpenStreetMap location. It was modelled from earlier reference photographs that are not in this workspace, so it has NOT been checked against photographs in this version; detailing is approximate.'
            : `${name} — Real-world OpenStreetMap ${cat} building (${levels} storeys estimated) in Marol, Mumbai.`,
          sourceNote: 'Geographic footprint from OpenStreetMap (references/export.geojson).',
          nearestNodeId: '',
        });
      }
    }

    // 1a. Shop / amenity points (used to tag the building that contains them)
    if (geom.type === 'Point' && (props.shop || (props.amenity && props.amenity !== 'bus_stop'))) {
      const [lon, lat] = geom.coordinates as [number, number];
      const [px, pz] = lonLatToXZ(lon, lat);
      poiPoints.push({ x: px, z: pz, kind: String(props.shop ? 'shop:' + props.shop : props.amenity) });
    }

    // 1b. Landuse / leisure / natural areas (used only for ground colouring)
    if (!props.building && geom.type === 'Polygon' && (props.landuse || props.leisure || props.natural)) {
      const ring = (geom.coordinates as [number, number][][])[0];
      if (ring && ring.length >= 4) {
        landuse.push({
          kind: String(props.landuse ?? props.leisure ?? props.natural),
          ring: ring.map(([lon, lat]) => lonLatToXZ(lon, lat)),
        });
      }
    }

    // 2. Roads (LineString highways)
    if (props.highway && geom.type === 'LineString') {
      const coords = geom.coordinates as [number, number][];
      if (!coords || coords.length < 2) continue;
      const pts = coords.map(([lon, lat]) => {
        const [x, z] = lonLatToXZ(lon, lat);
        updateBounds(x, z);
        return [x, z] as [number, number];
      });
      const highway = String(props.highway);
      roads.push({
        id: rawId,
        name: String(props.name ?? `${highway} street`),
        highway,
        width: getRoadWidth(highway),
        points: pts,
      });
    }

    // 3. Point POIs (hospitals, clinics, pharmacies, shops, amenities)
    const amenity = String(props.amenity ?? '');
    const isHealthPoi = Boolean(props.healthcare) ||
      ['hospital', 'clinic', 'pharmacy', 'blood_bank'].includes(amenity) ||
      /hospital|clinic|medical|chemist|nursing|maternity|laboratory|health/i.test(String(props.name ?? ''));
    const isNamedPoint = geom.type === 'Point';
    const isNamedHealthArea =
      isHealthPoi && (geom.type === 'Polygon' || geom.type === 'MultiPolygon');
    if (
      props.name &&
      (isNamedPoint || isNamedHealthArea) &&
      !seenLandmarkNames.has(String(props.name).toLowerCase())
    ) {
      let x: number;
      let z: number;
      if (isNamedPoint) {
        const [lon, lat] = geom.coordinates as [number, number];
        [x, z] = lonLatToXZ(lon, lat);
      } else {
        const rings =
          geom.type === 'Polygon'
            ? (geom.coordinates as [number, number][][])
            : (geom.coordinates as [number, number][][][])[0];
        const outer = rings?.[0];
        if (!outer?.length) continue;
        const points = outer.map(([lon, lat]) => lonLatToXZ(lon, lat));
        const xs = points.map(([pointX]) => pointX);
        const zs = points.map(([, pointZ]) => pointZ);
        x = (Math.min(...xs) + Math.max(...xs)) / 2;
        z = (Math.min(...zs) + Math.max(...zs)) / 2;
      }
      updateBounds(x, z);
      const name = String(props.name);
      seenLandmarkNames.add(name.toLowerCase());
      const cat = classifyOsmCategory(name, props);
      landmarks.push({
        id: rawId,
        name,
        category: cat,
        zone: 'ezzi',
        position: [x, 0, z],
        focusTarget: [x, 4, z],
        cameraOffset: [24, 22, 26],
        interactionRadius: 16,
        model: 'OSM Point Landmark',
        accuracy: 'osm-derived',
        description: `${name} (${cat}) — OpenStreetMap point of interest in Marol, Mumbai.`,
        sourceNote: 'Exact coordinates from OpenStreetMap (references/export.geojson).',
        nearestNodeId: '',
      });
    }
  }

  for (const b of buildings) {
    for (const p of poiPoints) {
      if (p.x < b.minX || p.x > b.maxX || p.z < b.minZ || p.z > b.maxZ) continue;
      if (pointInPoly(p.x, p.z, b.polygon)) b.pois.push(p.kind);
    }
  }

  const [gateX, gateZ] = findGatePosition(buildings);

  // Place the entrance in the gap between the two mapped footprints, off the road centreline.
  landmarks.push({
    id: 'saifee-masjid-gate',
    name: 'Saifee Park / Masjid Gate',
    category: 'gate',
    zone: 'fatemi',
    position: [gateX, 0, gateZ],
    focusTarget: [gateX, 4, gateZ],
    walkPosition: [gateX, 0, gateZ - 2],
    walkHeadingDeg: 0,
    cameraOffset: [24, 16, 26],
    interactionRadius: 18,
    model: 'Saifee Park / Masjid Gate',
    accuracy: 'pdf-derived',
    description:
      'Main entrance gate positioned between Mubarak Manzil and Al Duvairat leading into Saifee Masjid & Fatemi Mohalla.',
    sourceNote: 'Relative position between Mubarak and Al Duvairat from ColonyMAP.pdf.',
    nearestNodeId: '',
  });

  // Add the 7 Mohallas from ColonyMAP.pdf explicitly as Mohallas (never as buildings)
  for (const m of COLONY_MOHALLAS) {
    landmarks.push({
      id: `mohalla-${m.id}`,
      name: m.name,
      category: 'mohalla',
      zone: m.id,
      position: [m.position[0], 0, m.position[2]],
      focusTarget: [m.position[0], 6, m.position[2]],
      cameraOffset: [45, 42, 48],
      interactionRadius: 28,
      model: 'ColonyMAP.pdf Mohalla Sector',
      accuracy: 'pdf-derived',
      description: `${m.name} — Residential/community Mohalla sector shown on ANJUMAN E EZZI – MAROL – MAP 1.`,
      sourceNote: 'Mohalla sector label from ColonyMAP.pdf.',
      nearestNodeId: '',
    });
  }

  // Named ColonyMAP.pdf places with no OSM feature. Positions come from a PDF->OSM similarity fit
  // (claude-tools/fit_ezzi_markers.py) and are EXTRAPOLATED beyond the control buildings: APPROXIMATE.
  for (const pl of PDF_DERIVED_MARKERS) {
    if (seenLandmarkNames.has(pl.name.toLowerCase())) continue;
    landmarks.push({
      id: pl.id,
      name: pl.name,
      category: pl.category,
      zone: pl.zone,
      position: pl.position,
      focusTarget: [pl.position[0], 5, pl.position[2]],
      cameraOffset: [24, 20, 26],
      interactionRadius: 18,
      model: 'ColonyMAP.pdf Reference Marker (approximate)',
      accuracy: 'approximate',
      description: `${pl.desc} Position is approximate.`,
      sourceNote: `APPROXIMATE: label position fitted from ColonyMAP.pdf to OSM (fit RMS ${PDF_FIT.rmsResidualM} m inside the control area; this marker is ~${pl.extrapolationM} m from the fit centre, so the real error is larger and unmeasured).`,
      nearestNodeId: '',
    });
  }

  // Build connected road graph from OSM road segments (quantizing endpoints to 1.5m grid)
  const nodeMap = new Map<string, RoadNode>();
  const roadEdges: RoadEdge[] = [];

  const getOrCreateNode = (x: number, z: number): string => {
    const qx = Math.round(x / 1.5) * 1.5;
    const qz = Math.round(z / 1.5) * 1.5;
    const key = `n_${qx.toFixed(1)}_${qz.toFixed(1)}`;
    if (!nodeMap.has(key)) {
      nodeMap.set(key, { id: key, position: [x, z] });
    }
    return key;
  };

  for (const road of roads) {
    if (road.highway === 'footway' || road.highway === 'steps') continue;
    for (let i = 0; i < road.points.length - 1; i++) {
      const a = road.points[i];
      const b = road.points[i + 1];
      const fromId = getOrCreateNode(a[0], a[1]);
      const toId = getOrCreateNode(b[0], b[1]);
      if (fromId === toId) continue;
      roadEdges.push({
        id: `${road.id}_${i}`,
        from: fromId,
        to: toId,
        name: road.name,
        width: road.width,
        isInternal: road.highway === 'residential' || road.highway === 'service',
        hasSidewalk: true,
      });
    }
  }

  const roadNodes = Array.from(nodeMap.values());

  // Connected components of the road graph: only the largest one is a usable walking network.
  const adj = new Map<string, string[]>();
  for (const n of roadNodes) adj.set(n.id, []);
  for (const e of roadEdges) {
    adj.get(e.from)?.push(e.to);
    adj.get(e.to)?.push(e.from);
  }
  const compOf = new Map<string, number>();
  const compSize: number[] = [];
  for (const n of roadNodes) {
    if (compOf.has(n.id)) continue;
    const id = compSize.length;
    let size = 0;
    const stack = [n.id];
    compOf.set(n.id, id);
    while (stack.length) {
      const cur = stack.pop() as string;
      size++;
      for (const nb of adj.get(cur) ?? []) {
        if (!compOf.has(nb)) {
          compOf.set(nb, id);
          stack.push(nb);
        }
      }
    }
    compSize.push(size);
  }
  const mainComp = compSize.indexOf(Math.max(...compSize));

  // Assign nearest road node to every landmark
  for (const lm of landmarks) {
    let bestId = roadNodes[0]?.id ?? '';
    let bestD = Infinity;
    for (const rn of roadNodes) {
      const d = Math.hypot(rn.position[0] - lm.position[0], rn.position[1] - lm.position[2]);
      if (d < bestD) {
        bestD = d;
        bestId = rn.id;
      }
    }
    lm.nearestNodeId = bestId;
    lm.roadDistance = Math.round(bestD);
    lm.routing =
      lm.category === 'mohalla' || lm.category === 'area'
        ? 'area-label'
        : compOf.get(bestId) === mainComp
          ? 'routable'
          : 'no-road-link';
  }

  if (!Number.isFinite(minX)) {
    minX = -500;
    maxX = 500;
    minZ = -500;
    maxZ = 500;
  }

  return {
    buildings,
    landuse,
    roads,
    landmarks,
    roadNodes,
    roadEdges,
    bounds: { minX, maxX, minZ, maxZ },
  };
}
