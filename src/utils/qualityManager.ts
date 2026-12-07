import type { LodRadii } from '../components/world/ArchetypeBuildings';

export type QualityProfile = 'low' | 'balanced' | 'high';
export type QualityMode = 'auto' | QualityProfile;

export interface QualitySettings {
  profile: QualityProfile;
  dpr: [number, number];
  shadows: boolean;
  lodRadii: LodRadii;
  treeDensity: number;
  furnitureDensity: number;
}

export const QUALITY_PRESETS: Record<QualityProfile, QualitySettings> = {
  low: {
    profile: 'low',
    dpr: [1, 1],
    shadows: false,
    lodRadii: { high: 110, medium: 210, max: 340 },
    treeDensity: 0.45,
    furnitureDensity: 0.4,
  },
  balanced: {
    profile: 'balanced',
    dpr: [1, 1.25],
    shadows: true,
    lodRadii: { high: 170, medium: 310, max: 500 },
    treeDensity: 0.8,
    furnitureDensity: 0.8,
  },
  high: {
    profile: 'high',
    dpr: [1, 1.5],
    shadows: true,
    lodRadii: { high: 240, medium: 420, max: 700 },
    treeDensity: 1.0,
    furnitureDensity: 1.0,
  },
};

/**
 * Detects a sensible initial rendering profile from available browser capabilities
 * without assuming exact CPU/GPU models or exposing raw hardware strings.
 */
export function detectInitialQualityProfile(): QualityProfile {
  if (typeof window === 'undefined') return 'balanced';

  const cores = navigator.hardwareConcurrency ?? 4;
  const memory = (navigator as { deviceMemory?: number }).deviceMemory;
  const isSmallScreen = window.innerWidth < 768;

  let maxTex = 4096;
  let isSoftwareRenderer = false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (gl) {
      maxTex = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 4096;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      if (ext) {
        const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
        if (/swiftshader|llvmpipe|software|microsoft basic/i.test(renderer)) {
          isSoftwareRenderer = true;
        }
      }
    }
  } catch {
    /* ignore WebGL probe errors */
  }

  if (isSoftwareRenderer || maxTex < 4096 || (memory !== undefined && memory <= 2) || cores <= 2) {
    return 'low';
  }
  if (isSmallScreen || (memory !== undefined && memory <= 4) || cores <= 4) {
    return 'balanced';
  }
  if (cores >= 8 && (memory === undefined || memory >= 8) && maxTex >= 8192) {
    return 'high';
  }
  return 'balanced';
}

/** Spatially uniform deterministic subsampling so density reduction never clips one side of the map. */
export function subsampleByDensity<T>(items: T[], density: number): T[] {
  if (density >= 0.99 || items.length === 0) return items;
  if (density <= 0) return [];
  const target = Math.max(1, Math.round(items.length * density));
  const step = items.length / target;
  const out: T[] = [];
  for (let i = 0; i < target; i++) {
    out.push(items[Math.min(items.length - 1, Math.floor(i * step))]);
  }
  return out;
}
