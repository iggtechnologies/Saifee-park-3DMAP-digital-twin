import type { BuildingFootprint, ZoneLabel } from '../types/map';

export const ZONE_LABELS: ZoneLabel[] = [
  { id: 'burhani', name: 'BURHANI MOHALLA', position: [-125, 20, -90], color: '#f3e8ff', bgColor: '#7e22ce' },
  { id: 'campus', name: 'AL JAMEA TUS SAIFIYAH', position: [-80, 26, -104], color: '#fef3c7', bgColor: '#92400e' },
  { id: 'zainee', name: 'ZAINEE MOHALLA', position: [-100, 20, -15], color: '#e0f2fe', bgColor: '#0369a1' },
  { id: 'fatemi', name: 'FATEMI MOHALLA', position: [-45, 20, 58], color: '#fef9c3', bgColor: '#ca8a04' },
  { id: 'badri', name: 'BADRI MOHALLA', position: [-185, 20, 92], color: '#dcfce7', bgColor: '#15803d' },
  { id: 'saifee', name: 'SAIFEE MOHALLA', position: [-128, 20, 72], color: '#dbeafe', bgColor: '#1d4ed8' },
  { id: 'jamali', name: 'JAMALI MOHALLA', position: [-5, 20, -25], color: '#f1f5f9', bgColor: '#475569' },
  { id: 'ezzi', name: 'EZZI MOHALLA', position: [145, 20, 20], color: '#fce7f3', bgColor: '#be185d' },
];

/**
 * Building metadata mapped 1:1 to GLB node names in Saifee_Park_Blockout_v2.glb (scaled 5x).
 * Exact GLB node names are used as `id` so clicking/selecting either the GLB mesh or search result syncs seamlessly.
 */
export const BUILDINGS: BuildingFootprint[] = [
  // === BURHANI ===
  { id: 'BURHANI_Maimoon', name: 'Maimoon', zone: 'burhani', category: 'residential', position: [-95, 0, -111.6], size: [16, 11, 9], rotationY: 0, floors: 4, wallColor: '#ebe4d8', trimColor: '#8b5cf6', roofColor: '#94a3b8', hasBalconies: true, accuracy: 'pdf-derived', description: 'Residential block at the northern end of the Burhani sector.' },
  { id: 'BURHANI_Gabajiwala', name: 'Gabajiwala', zone: 'burhani', category: 'residential', position: [-110, 0, -96.3], size: [15, 11, 8.5], rotationY: 0, floors: 4, wallColor: '#e6ded1', trimColor: '#7c3aed', roofColor: '#94a3b8', hasBalconies: true, accuracy: 'pdf-derived', description: 'Residential block in Burhani sector.' },
  { id: 'BURHANI_New_Taheri', name: 'New Taheri', zone: 'burhani', category: 'residential', position: [-135, 0, -88.5], size: [16, 11, 9], rotationY: 0, floors: 4, wallColor: '#f2eadf', trimColor: '#a78bfa', roofColor: '#cbd5e1', hasBalconies: true, accuracy: 'pdf-derived', description: 'Residential building in Burhani sector.' },
  { id: 'BURHANI_New_Jamali', name: 'New Jamali', zone: 'burhani', category: 'residential', position: [-150, 0, -73.2], size: [15, 11, 8.5], rotationY: 0, floors: 4, wallColor: '#efe7da', trimColor: '#8b5cf6', roofColor: '#94a3b8', hasBalconies: true, accuracy: 'pdf-derived', description: 'Western residential block in Burhani sector.' },
  { id: 'BURHANI_Hatimi', name: 'Hatimi', zone: 'burhani', category: 'residential', position: [-120, 0, -50.1], size: [15, 11, 8.5], rotationY: 0, floors: 4, wallColor: '#e9e0d2', trimColor: '#7c3aed', roofColor: '#cbd5e1', hasBalconies: true, accuracy: 'pdf-derived', description: 'Residential building in Burhani sector.' },
  { id: 'BURHANI_Burhani', name: 'Burhani', zone: 'burhani', category: 'residential', position: [-100, 0, -46.2], size: [15, 11, 8.5], rotationY: 0, floors: 4, wallColor: '#f3ece2', trimColor: '#6d28d9', roofColor: '#94a3b8', hasBalconies: true, accuracy: 'pdf-derived', description: 'Core residential building of the Burhani zone.' },
  { id: 'BURHANI_Mufaddal', name: 'Mufaddal', zone: 'burhani', category: 'residential', position: [-75, 0, -42.4], size: [15, 11, 8.5], rotationY: 0, floors: 4, wallColor: '#e5ddd0', trimColor: '#8b5cf6', roofColor: '#94a3b8', hasBalconies: true, accuracy: 'pdf-derived', description: 'Residential building near Burhani Corner.' },
  { id: 'BURHANI_Nafees', name: 'Nafees', zone: 'burhani', category: 'residential', position: [-55, 0, -34.6], size: [15, 11, 8.5], rotationY: 0, floors: 4, wallColor: '#efe6d8', trimColor: '#7c3aed', roofColor: '#cbd5e1', hasBalconies: true, accuracy: 'pdf-derived', description: 'Southern residential block of Burhani sector.' },

  // === ZAINEE ===
  { id: 'ZAINEE_Qutbi', name: 'Qutbi', zone: 'zainee', category: 'residential', position: [-110, 0, -38.5], size: [13.5, 11, 8.5], rotationY: 0, floors: 4, wallColor: '#ebe3d5', trimColor: '#0284c7', roofColor: '#94a3b8', hasBalconies: true, accuracy: 'pdf-derived', description: 'Northern residential block of Zainee sector.' },
  { id: 'ZAINEE_Shamik', name: 'Shamik', zone: 'zainee', category: 'residential', position: [-85, 0, -15.4], size: [14, 11, 8.5], rotationY: 0, floors: 4, wallColor: '#e3e8ec', trimColor: '#0369a1', roofColor: '#cbd5e1', hasBalconies: true, accuracy: 'pdf-derived', description: 'Residential block in Zainee sector.' },
  { id: 'ZAINEE_Al_Burhan', name: 'Al Burhan', zone: 'zainee', category: 'residential', position: [-60, 0, -19.2], size: [17.5, 11, 10], rotationY: 0, floors: 4, wallColor: '#eef2f5', trimColor: '#0284c7', roofColor: '#94a3b8', hasBalconies: true, accuracy: 'pdf-derived', description: 'Residential building in Zainee sector.' },
  { id: 'ZAINEE_Zainee', name: 'Zainee', zone: 'zainee', category: 'residential', position: [-125, 0, 7.7], size: [20, 11, 11], rotationY: 0, floors: 4, wallColor: '#e8eef2', trimColor: '#0284c7', roofColor: '#94a3b8', hasBalconies: true, accuracy: 'pdf-derived', description: 'Largest residential block in the Zainee sector near Marol Pipeline Road.' },

  // === JAMALI ===
  { id: 'JAMALI_Old_Jamali', name: 'Old Jamali', zone: 'jamali', category: 'residential', position: [-40, 0, -42.4], size: [16, 11, 9], rotationY: 0, floors: 4, wallColor: '#e5e0d5', trimColor: '#475569', roofColor: '#94a3b8', hasBalconies: true, accuracy: 'pdf-derived', description: 'Historic residential building in the central Jamali cluster.' },
  { id: 'JAMALI_Fatema', name: 'Fatema', zone: 'jamali', category: 'residential', position: [-35, 0, -11.5], size: [15, 11, 9], rotationY: 0, floors: 4, wallColor: '#f1ece1', trimColor: '#64748b', roofColor: '#cbd5e1', hasBalconies: true, accuracy: 'pdf-derived', description: 'Residential building north of Saifee Masjid.' },
  { id: 'JAMALI_Rafea', name: 'Rafea', zone: 'jamali', category: 'residential', position: [-10, 0, -7.7], size: [15, 11, 9], rotationY: 0, floors: 4, wallColor: '#eae4d7', trimColor: '#64748b', roofColor: '#94a3b8', hasBalconies: true, accuracy: 'pdf-derived', description: 'Residential building between Fatema and Central Spine.' },
  { id: 'JAMALI_Safavi', name: 'Safavi', zone: 'jamali', category: 'residential', position: [25, 0, -61.6], size: [16, 11, 9], rotationY: 0, floors: 4, wallColor: '#e7dfd3', trimColor: '#64748b', roofColor: '#94a3b8', hasBalconies: true, accuracy: 'pdf-derived', description: 'Upper grey block north of Shiv Sena Gali.' },
  { id: 'JAMALI_Tashyeed', name: 'Tashyeed', zone: 'jamali', category: 'residential', position: [40, 0, -15.4], size: [16, 11, 9], rotationY: 0, floors: 4, wallColor: '#eee6da', trimColor: '#475569', roofColor: '#cbd5e1', hasBalconies: true, accuracy: 'pdf-derived', description: 'Residential block south of Shiv Sena Gali.' },

  // === FATEMI (Proxy volumes from GLB) ===
  { id: 'FATEMI_Mubarak_PROXY', name: 'Mubarak', zone: 'fatemi', category: 'residential', position: [5, 0, 34.6], size: [17, 11, 10], rotationY: 0, floors: 4, wallColor: '#f6edd6', trimColor: '#ca8a04', roofColor: '#cbd5e1', hasBalconies: true, accuracy: 'approximate', description: 'Residential block east of Saifee Masjid and north of Saifee Park Gate (proxy volume).' },
  { id: 'FATEMI_Ghurfat_PROXY', name: 'Ghurfat', zone: 'fatemi', category: 'residential', position: [-95, 0, 53.9], size: [20, 11, 9], rotationY: 0, floors: 4, wallColor: '#f5ecd7', trimColor: '#d97706', roofColor: '#94a3b8', hasBalconies: true, accuracy: 'approximate', description: 'Residential strip segment in Fatemi sector (proxy volume).' },
  { id: 'FATEMI_Maskan_PROXY', name: 'Maskan', zone: 'fatemi', category: 'residential', position: [-60, 0, 57.8], size: [20, 11, 9], rotationY: 0, floors: 4, wallColor: '#f3e9d2', trimColor: '#ca8a04', roofColor: '#cbd5e1', hasBalconies: true, accuracy: 'approximate', description: 'Central Fatemi residential strip segment (proxy volume).' },
  { id: 'FATEMI_Shikkat_PROXY', name: 'Shikkat', zone: 'fatemi', category: 'residential', position: [-25, 0, 65.5], size: [20, 11, 9], rotationY: 0, floors: 4, wallColor: '#f7efd9', trimColor: '#d97706', roofColor: '#94a3b8', hasBalconies: true, accuracy: 'approximate', description: 'Fatemi residential strip segment (proxy volume).' },
  { id: 'FATEMI_Al_Duvairat_PROXY', name: 'Al Duvairat', zone: 'fatemi', category: 'residential', position: [5, 0, 65.5], size: [17, 11, 9], rotationY: 0, floors: 4, wallColor: '#f0e6ce', trimColor: '#b45309', roofColor: '#94a3b8', hasBalconies: true, accuracy: 'approximate', description: 'Easternmost Fatemi segment adjacent to Saifee Park Gate (proxy volume).' },

  // === SAIFEE ===
  { id: 'SAIFEE_Yamani', name: 'Yamani', zone: 'saifee', category: 'residential', position: [-135, 0, 38.5], size: [16, 11, 9], rotationY: 0, floors: 4, wallColor: '#e5edf5', trimColor: '#2563eb', roofColor: '#94a3b8', hasBalconies: true, accuracy: 'pdf-derived', description: 'Northern residential block in the Saifee sector.' },
  { id: 'SAIFEE_Mohammedi', name: 'Mohammedi', zone: 'saifee', category: 'residential', position: [-110, 0, 73.2], size: [16, 11, 9], rotationY: 0, floors: 4, wallColor: '#e9f0f7', trimColor: '#1d4ed8', roofColor: '#cbd5e1', hasBalconies: true, accuracy: 'pdf-derived', description: 'Residential block in Saifee sector at the SW branch junction.' },
  { id: 'SAIFEE_Al_Taheri', name: 'Al Taheri', zone: 'saifee', category: 'residential', position: [-135, 0, 100.1], size: [16, 11, 9], rotationY: 0, floors: 4, wallColor: '#e2ebf3', trimColor: '#2563eb', roofColor: '#94a3b8', hasBalconies: true, accuracy: 'pdf-derived', description: 'Southern residential block in Saifee sector.' },

  // === BADRI ===
  { id: 'BADRI_Fakhri', name: 'Fakhri', zone: 'badri', category: 'residential', position: [-190, 0, 65.5], size: [15, 11, 8.5], rotationY: 0, floors: 4, wallColor: '#e2ece1', trimColor: '#15803d', roofColor: '#cbd5e1', hasBalconies: true, accuracy: 'pdf-derived', description: 'Residential block in Badri sector.' },
  { id: 'BADRI_Saifee', name: 'Saifee (Badri)', zone: 'badri', category: 'residential', position: [-200, 0, 92.4], size: [15, 11, 8.5], rotationY: 0, floors: 4, wallColor: '#e7efe6', trimColor: '#16a34a', roofColor: '#94a3b8', hasBalconies: true, accuracy: 'pdf-derived', description: 'Western residential block in Badri sector.' },
  { id: 'BADRI_Burj_Burhan', name: 'Burj Burhan', zone: 'badri', category: 'residential', position: [-165, 0, 115.5], size: [15, 11, 8.5], rotationY: 0, floors: 4, wallColor: '#eaf2e9', trimColor: '#16a34a', roofColor: '#94a3b8', hasBalconies: true, accuracy: 'pdf-derived', description: 'Southern residential block in Badri sector.' },
];
