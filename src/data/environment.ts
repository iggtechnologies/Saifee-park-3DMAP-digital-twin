export interface TreePlacement {
  position: [number, number, number];
  scale: number;
  variant: 'rain-tree' | 'palm' | 'gulmohar';
}

export interface ParkedCarPlacement {
  position: [number, number, number];
  rotationY: number;
  color: string;
}

export interface StreetLightPlacement {
  position: [number, number, number];
  rotationY: number;
}

export interface BenchPlacement {
  position: [number, number, number];
  rotationY: number;
}

/**
 * Environmental props placed along the GLB roadsides (5x meter scale).
 */
export const TREES: TreePlacement[] = [
  // Around Saifee Masjid courtyard ([-35, 0, 34.6])
  { position: [-54, 0, 28], scale: 1.25, variant: 'rain-tree' },
  { position: [-16, 0, 28], scale: 1.2, variant: 'rain-tree' },
  { position: [-52, 0, 44], scale: 1.15, variant: 'palm' },
  { position: [-18, 0, 44], scale: 1.15, variant: 'palm' },

  // Along Saifee Park Gate & Central Spine
  { position: [18, 0, 80], scale: 1.2, variant: 'rain-tree' },
  { position: [42, 0, 80], scale: 1.15, variant: 'rain-tree' },
  { position: [38, 0, 102], scale: 1.25, variant: 'rain-tree' },
  { position: [20, 0, 16], scale: 1.2, variant: 'rain-tree' },
  { position: [34, 0, -42], scale: 1.2, variant: 'gulmohar' },

  // Zainee / Burhani / Campus
  { position: [-138, 0, -6], scale: 1.2, variant: 'rain-tree' },
  { position: [-96, 0, -4], scale: 1.2, variant: 'rain-tree' },
  { position: [-68, 0, -54], scale: 1.25, variant: 'rain-tree' },
  { position: [-96, 0, -86], scale: 1.15, variant: 'palm' },
  { position: [-64, 0, -86], scale: 1.15, variant: 'palm' },
  { position: [-80, 0, -126], scale: 1.3, variant: 'rain-tree' },

  // Fatemi / Saifee / Badri
  { position: [-78, 0, 72], scale: 1.2, variant: 'rain-tree' },
  { position: [-40, 0, 76], scale: 1.25, variant: 'rain-tree' },
  { position: [-122, 0, 58], scale: 1.2, variant: 'gulmohar' },
  { position: [-176, 0, 80], scale: 1.2, variant: 'rain-tree' },

  // Ezzi East
  { position: [70, 0, -68], scale: 1.2, variant: 'rain-tree' },
  { position: [130, 0, -104], scale: 1.25, variant: 'rain-tree' },
  { position: [182, 0, -78], scale: 1.2, variant: 'rain-tree' },
  { position: [176, 0, 18], scale: 1.25, variant: 'gulmohar' },
  { position: [165, 0, 118], scale: 1.25, variant: 'rain-tree' },
  { position: [68, 0, 122], scale: 1.2, variant: 'rain-tree' },
];

export const PARKED_CARS: ParkedCarPlacement[] = [
  { position: [-16, 0, 52], rotationY: 0.15, color: '#b91c1c' },
  { position: [-10, 0, 52], rotationY: 0.15, color: '#cbd5e1' },
  { position: [21, 0, 42], rotationY: 0.05, color: '#1e293b' },
  { position: [21, 0, 22], rotationY: 0.05, color: '#dc2626' },
  { position: [108, 0, -22], rotationY: 1.55, color: '#0284c7' },
  { position: [122, 0, -32], rotationY: 1.55, color: '#f8fafc' },
  { position: [74, 0, 18], rotationY: 0.2, color: '#334155' },
  { position: [-72, 0, 58], rotationY: 1.4, color: '#b91c1c' },
];

export const STREET_LIGHTS: StreetLightPlacement[] = [
  { position: [36, 0, 88], rotationY: -Math.PI / 2 },
  { position: [20, 0, 62], rotationY: 0 },
  { position: [20, 0, 12], rotationY: 0 },
  { position: [30, 0, -32], rotationY: 0 },
  { position: [-35, 0, 54], rotationY: Math.PI },
  { position: [-80, 0, 64], rotationY: Math.PI },
  { position: [-110, 0, 68], rotationY: 0 },
  { position: [-55, 0, -56], rotationY: 0 },
  { position: [110, 0, -22], rotationY: 0 },
  { position: [188, 0, -25], rotationY: -Math.PI / 2 },
  { position: [90, 0, 142], rotationY: Math.PI },
];

export const BENCHES: BenchPlacement[] = [
  { position: [-22, 0, 48], rotationY: Math.PI / 2 },
  { position: [-48, 0, 48], rotationY: -Math.PI / 2 },
  { position: [20, 0, 82], rotationY: 0.2 },
  { position: [-80, 0, -90], rotationY: 0 },
];
