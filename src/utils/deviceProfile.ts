export type QualityTier = 'low' | 'medium' | 'high';
export type QualityPreference = 'auto' | QualityTier;

export interface HardwareSpecs {
  cpuCores: number;
  ramGb: number | null;
  gpuRenderer: string;
  isSoftwareGpu: boolean;
  isLowEndGpu: boolean;
  isMobile: boolean;
  source: 'browser' | 'node-os+browser';
  platform?: string;
}

export interface QualitySettings {
  tier: QualityTier;
  dpr: [number, number];
  antialias: boolean;
  shadows: boolean;
  initialChunkRadius: number;
  minAerialRadius: number;
  maxAerialRadius: number;
  walkRadius: number;
  propDensity: number;
}

export const QUALITY_PRESETS: Record<QualityTier, QualitySettings> = {
  low: {
    tier: 'low',
    dpr: [1, 1.15],
    antialias: true,
    shadows: false,
    initialChunkRadius: 155,
    minAerialRadius: 125,
    maxAerialRadius: 240,
    walkRadius: 115,
    propDensity: 0.5,
  },
  medium: {
    tier: 'medium',
    dpr: [1, 1.15],
    antialias: true,
    shadows: true,
    initialChunkRadius: 195,
    minAerialRadius: 140,
    maxAerialRadius: 290,
    walkRadius: 130,
    propDensity: 0.75,
  },
  high: {
    tier: 'high',
    dpr: [1, 1.25],
    antialias: true,
    shadows: true,
    initialChunkRadius: 240,
    minAerialRadius: 165,
    maxAerialRadius: 360,
    walkRadius: 155,
    propDensity: 1.0,
  },
};

function probeGpuRenderer(): string {
  if (typeof document === 'undefined') return 'unknown';
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return 'none';
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '')
      : String(gl.getParameter(gl.RENDERER) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return renderer || 'unknown';
  } catch {
    return 'unknown';
  }
}

export function classifyHardware(specs: HardwareSpecs): QualityTier {
  if (specs.isSoftwareGpu) return 'low';
  if (specs.ramGb !== null && specs.ramGb <= 4) return 'low';
  if (specs.cpuCores <= 2) return 'low';
  if (specs.isMobile && specs.cpuCores <= 4) return 'low';

  if (
    specs.cpuCores >= 8 &&
    (specs.ramGb === null || specs.ramGb >= 8) &&
    !specs.isLowEndGpu &&
    !specs.isMobile
  ) {
    return 'high';
  }
  return 'medium';
}

export function detectBrowserSpecs(): HardwareSpecs {
  if (typeof navigator === 'undefined') {
    return {
      cpuCores: 4,
      ramGb: null,
      gpuRenderer: 'unknown',
      isSoftwareGpu: false,
      isLowEndGpu: false,
      isMobile: false,
      source: 'browser',
    };
  }
  const cpuCores = navigator.hardwareConcurrency || 4;
  const ramGb = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? null;
  const gpuRenderer = probeGpuRenderer();
  const isSoftwareGpu = /swiftshader|llvmpipe|software|microsoft basic render/i.test(gpuRenderer);
  const isLowEndGpu =
    isSoftwareGpu ||
    /intel.*(hd|uhd|celeron|pentium)|mali-4|mali-g5|adreno\s*[345]\d\d|powervr/i.test(gpuRenderer);
  const isMobile =
    typeof window !== 'undefined' &&
    (window.innerWidth < 768 || /android|iphone|ipad|ipod/i.test(navigator.userAgent));

  return {
    cpuCores,
    ramGb,
    gpuRenderer,
    isSoftwareGpu,
    isLowEndGpu,
    isMobile,
    source: 'browser',
  };
}

interface NodeSystemSpecs {
  platform: string;
  arch: string;
  cpuCount: number;
  cpuModel: string;
  totalMemGb: number;
  freeMemGb: number;
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

export async function fetchHostSpecs(baseSpecs: HardwareSpecs): Promise<HardwareSpecs | null> {
  try {
    const res = await fetch(`${API_BASE}/api/system-specs`);
    if (!res.ok) return null;
    const node = (await res.json()) as NodeSystemSpecs;
    if (!node || typeof node.cpuCount !== 'number') return null;
    return {
      ...baseSpecs,
      cpuCores: Math.min(baseSpecs.cpuCores, node.cpuCount) || node.cpuCount,
      ramGb: node.totalMemGb,
      platform: `${node.platform} (${node.arch})`,
      source: 'node-os+browser',
    };
  } catch {
    return null;
  }
}
