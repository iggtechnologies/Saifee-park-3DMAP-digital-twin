import type { Landmark, RouteResult } from '../types/map';
import { lonLatToXZ } from './osmLoader';
import { requestWalkingRoute, type GeoPoint } from './routeProvider';
import { findNearestNodeId, getNodeById } from './routing';

export type MedicalCategory = 'hospital' | 'clinic';

export interface MedicalFacility {
  id: string;
  osmId: number;
  osmType: 'node' | 'way' | 'relation';
  category: MedicalCategory;
  name: string;
  latitude: number;
  longitude: number;
  contact: string;
  address: string;
}

export interface ReachableFacilityResult {
  facility: MedicalFacility;
  route: RouteResult;
  estimatedMinutes: number;
  testedCount: number;
}

interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string | undefined>;
}

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

const CACHE_TTL_MS = 5 * 60 * 1000;
const facilityCache = new Map<string, { timestamp: number; items: MedicalFacility[] }>();

function haversineMeters(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const R = 6371000;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLon = ((bLon - aLon) * Math.PI) / 180;
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLon / 2);
  const h =
    s1 * s1 +
    Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * s2 * s2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function formatAddress(tags: Record<string, string | undefined>): string {
  if (tags['addr:full']) return tags['addr:full'].trim();
  const parts = [
    tags['addr:housenumber'],
    tags['addr:street'],
    tags['addr:suburb'] || tags['addr:neighbourhood'],
    tags['addr:city'],
  ]
    .map((v) => v?.trim())
    .filter(Boolean);
  return parts.join(', ');
}

function parseOverpassElement(el: OverpassElement, category: MedicalCategory): MedicalFacility | null {
  const lat = el.type === 'node' ? el.lat : el.center?.lat;
  const lon = el.type === 'node' ? el.lon : el.center?.lon;
  if (typeof lat !== 'number' || typeof lon !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return null;
  }
  const tags = el.tags ?? {};
  const rawName = tags.name || tags['name:en'] || '';
  const name = rawName.trim() || (category === 'hospital' ? 'Unnamed Hospital' : 'Unnamed Clinic');
  const rawPhone = tags.phone || tags['contact:phone'] || tags['contact:mobile'] || '';
  const contact = rawPhone.trim() || 'Contact unavailable';
  const address = formatAddress(tags);

  return {
    id: `osm-${el.type}-${el.id}`,
    osmId: el.id,
    osmType: el.type,
    category,
    name,
    latitude: lat,
    longitude: lon,
    contact,
    address,
  };
}

function buildOverpassQuery(lat: number, lon: number, category: MedicalCategory, radiusMeters: number): string {
  const tag = category === 'hospital' ? 'hospital' : 'clinic';
  return `[out:json][timeout:12];(nwr["amenity"="${tag}"](around:${radiusMeters},${lat},${lon});nwr["healthcare"="${tag}"](around:${radiusMeters},${lat},${lon}););out center tags;`;
}

/**
 * Retrieves nearby hospitals or clinics from OpenStreetMap Overpass API within 5 km.
 * Results are cached per ~100m grid cell for 5 minutes to avoid repeated API requests.
 */
export async function fetchNearbyMedicalFacilities(
  lat: number,
  lon: number,
  category: MedicalCategory,
  radiusMeters = 5000,
  signal?: AbortSignal,
): Promise<MedicalFacility[]> {
  const cacheKey = `${category}:${lat.toFixed(3)}:${lon.toFixed(3)}:${radiusMeters}`;
  const cached = facilityCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.items;
  }

  const query = buildOverpassQuery(lat, lon, category, radiusMeters);
  let lastError: Error | null = null;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    const controller = new AbortController();
    const onAbort = () => controller.abort();
    signal?.addEventListener('abort', onAbort, { once: true });
    const timer = setTimeout(() => controller.abort(), 12000);

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'content-type': 'application/x-www-form-urlencoded;charset=UTF-8',
          accept: 'application/json',
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`Overpass API returned ${res.status}`);
      }
      const rawText = await res.text();
      if (!rawText.trim().startsWith('{')) {
        throw new Error('Overpass API returned non-JSON response (XML/busy).');
      }
      const data = JSON.parse(rawText) as { elements?: OverpassElement[]; remark?: string };
      if (!Array.isArray(data.elements)) {
        throw new Error(data.remark || 'Overpass API returned no elements.');
      }
      const elements = data.elements;
      const dedup = new Map<string, MedicalFacility>();
      for (const el of elements) {
        const parsed = parseOverpassElement(el, category);
        if (parsed && !dedup.has(parsed.id)) {
          dedup.set(parsed.id, parsed);
        }
      }
      const sorted = Array.from(dedup.values()).sort(
        (a, b) =>
          haversineMeters(lat, lon, a.latitude, a.longitude) -
          haversineMeters(lat, lon, b.latitude, b.longitude),
      );
      facilityCache.set(cacheKey, { timestamp: Date.now(), items: sorted });
      return sorted;
    } catch (err) {
      if (signal?.aborted) throw err;
      lastError = err instanceof Error ? err : new Error('Failed to query Overpass API.');
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }
  }

  throw new Error(
    lastError?.message.includes('non-JSON') || lastError?.message.includes('XML')
      ? 'OpenStreetMap Overpass service is temporarily busy. Please try again in a few seconds.'
      : lastError?.message || 'Unable to reach OpenStreetMap Overpass API.',
  );
}

/**
 * Evaluates walking routes via GraphHopper for the closest candidates and selects
 * the nearest reachable facility by actual walking-route distance.
 */
export async function findNearestReachableFacility(
  start: GeoPoint,
  candidates: MedicalFacility[],
  signal?: AbortSignal,
): Promise<ReachableFacilityResult> {
  if (candidates.length === 0) {
    throw new Error('No nearby facilities found within 5 km on OpenStreetMap.');
  }

  // Test up to 6 closest candidates by walking route to respect GraphHopper rate limits.
  const pool = candidates.slice(0, 6);
  let best: ReachableFacilityResult | null = null;
  let lastRouteError: Error | null = null;

  for (let i = 0; i < pool.length; i++) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    const candidate = pool[i];
    try {
      const route = await requestWalkingRoute(
        start,
        { latitude: candidate.latitude, longitude: candidate.longitude },
        signal,
      );
      if (!best || route.totalDistanceMeters < best.route.totalDistanceMeters) {
        best = {
          facility: candidate,
          route,
          estimatedMinutes: Math.max(1, Math.round(route.totalDistanceMeters / 80)),
          testedCount: i + 1,
        };
      }
    } catch (err) {
      if (signal?.aborted) throw err;
      lastRouteError = err instanceof Error ? err : new Error('Walking route unavailable.');
    }
  }

  if (!best) {
    throw lastRouteError ?? new Error('No reachable walking route found to nearby facilities.');
  }
  return best;
}

/**
 * Adapts a MedicalFacility into a Landmark compatible with CameraNavigation and the 3D map.
 * Only attaches a local road node if the facility is within 60 m of the mapped local road graph.
 */
export function facilityToLandmark(facility: MedicalFacility): Landmark {
  const [x, z] = lonLatToXZ(facility.longitude, facility.latitude);
  const nearestId = findNearestNodeId(x, z);
  const nearestNode = nearestId ? getNodeById(nearestId) : undefined;
  const distToLocalRoad = nearestNode
    ? Math.hypot(nearestNode.position[0] - x, nearestNode.position[1] - z)
    : Infinity;
  const withinLocalGraph = distToLocalRoad <= 60;

  return {
    id: facility.id,
    name: facility.name,
    category: 'medical',
    zone: 'campus',
    position: [x, 0, z],
    focusTarget: [x, 4, z],
    cameraOffset: [22, 24, 26],
    interactionRadius: 15,
    model: 'medical-osm',
    accuracy: 'osm-derived',
    description: `${facility.category === 'hospital' ? 'Hospital' : 'Clinic'} · Contact: ${facility.contact}${facility.address ? ` · ${facility.address}` : ''}`,
    sourceNote: 'OpenStreetMap Overpass API (community-maintained; not a verified emergency contact).',
    nearestNodeId: withinLocalGraph ? nearestId : '',
    routing: withinLocalGraph ? 'routable' : 'no-road-link',
  };
}
