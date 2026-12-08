import type { RouteResult } from '../types/map';
import { lonLatToXZ } from './osmLoader';

export interface GeoPoint { latitude: number; longitude: number; }
const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

export async function requestWalkingRoute(start: GeoPoint, destination: GeoPoint, signal?: AbortSignal): Promise<RouteResult> {
  const response = await fetch(`${API_BASE}/api/navigation/route`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, signal,
    body: JSON.stringify({ start, destination }),
  });
  const data = await response.json().catch(() => ({})) as { error?: string; points?: [number, number][]; totalDistanceMeters?: number; steps?: RouteResult['steps'] };
  if (!response.ok) throw new Error(data.error || 'Walking route is unavailable.');
  if (!Array.isArray(data.points) || data.points.length < 2 || !Number.isFinite(data.totalDistanceMeters) || !data.points.every((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]))) {
    throw new Error('Walking route provider returned invalid route data.');
  }
  return {
    nodeIds: [],
    // Provider geometry is [longitude, latitude]; navigation math uses local [x, z] metres.
    points: data.points.map(([longitude, latitude]) => lonLatToXZ(longitude, latitude)),
    totalDistanceMeters: data.totalDistanceMeters!,
    steps: Array.isArray(data.steps) ? data.steps : [],
  };
}
