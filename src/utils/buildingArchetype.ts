export type Archetype =
  | 'apartmentA'
  | 'apartmentB'
  | 'mixedUse'
  | 'commercial'
  | 'institutional'
  | 'lowrise';

export const ARCHETYPE_LABEL: Record<Archetype, string> = {
  apartmentA: 'Residential apartment block (balconied)',
  apartmentB: 'Residential apartment block (grilled windows)',
  mixedUse: 'Mixed-use block (shops below, flats above)',
  commercial: 'Commercial building',
  institutional: 'Institutional building',
  lowrise: 'Low-rise house / chawl',
};

export interface ArchInput {
  tag: string;
  name: string;
  levels: number;
  osmLevels: boolean;
  pois: string[];
  /** Footprint area in m2. */
  area: number;
  /** True when the footprint lies within ~14 m of a wide road (tertiary or bigger). */
  onMainRoad: boolean;
  hash: number;
}

/**
 * Conservative storey estimate used ONLY when OSM has no building:levels.
 * Pure heuristic from footprint area and OSM building tag - not a surveyed height.
 */
export function estimateLevels(area: number, tag: string, name: string, hash: number): number {
  if (tag === 'hospital' || /hospital/i.test(name)) return 5;
  if (tag === 'school' || /school|jamea|college/i.test(name)) return 3 + (hash % 2);
  if (tag === 'church' || tag === 'mosque') return 2;
  if (tag === 'supermarket' || tag === 'industrial' || tag === 'transportation') return 2;
  if (tag === 'apartments') {
    if (area < 150) return 3;
    if (area < 400) return 4 + (hash % 2);
    if (area < 1000) return 5 + (hash % 3);
    return 7 + (hash % 3);
  }
  if (area < 90) return 1;
  if (area < 200) return 2;
  if (area < 450) return 3 + (hash % 2);
  if (area < 1000) return 4 + (hash % 3);
  return 5 + (hash % 3);
}

const SHOP_AMENITY = /^(shop:|restaurant|cafe|bank|pub|fast_food|pharmacy|car_wash)/;

/** Rule-based archetype choice. Every result is an APPROXIMATION of the building's real appearance. */
export function classifyBuilding(a: ArchInput): Archetype {
  if (
    ['hospital', 'school', 'church', 'mosque', 'civic', 'university', 'kindergarten'].includes(a.tag) ||
    /school|hospital|jamea|college|church|institute|nursing/i.test(a.name)
  ) {
    return 'institutional';
  }
  const shops = a.pois.filter((p) => SHOP_AMENITY.test(p));
  if (['supermarket', 'retail', 'commercial', 'industrial', 'transportation'].includes(a.tag)) return 'commercial';
  if (shops.length > 0 && a.levels <= 4) return 'commercial';
  if (shops.length > 0) return 'mixedUse';
  if (a.levels <= 2 && a.area < 300) return 'lowrise';
  if (a.levels <= 5 && a.onMainRoad && a.area < 900) return 'mixedUse';
  return a.hash % 3 === 0 ? 'apartmentB' : 'apartmentA';
}

/** Exact wording shown in the info card so users can tell evidence from assumption. */
export function describeApproximation(arch: Archetype, levels: number, osmLevels: boolean): string {
  return (
    `${ARCHETYPE_LABEL[arch]} - APPROXIMATION. Footprint and position are from OpenStreetMap; ` +
    (osmLevels
      ? `${levels} storeys are from OSM.`
      : `${levels} storeys are an estimate from footprint size (no height data in OSM).`) +
    ' Facade design, colours, balconies and rooftop items are generic Mumbai-style assumptions, not a survey of this building.'
  );
}
