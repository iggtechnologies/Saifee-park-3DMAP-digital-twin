export type AccuracyLevel =
  | 'pdf-derived'
  | 'streetview-informed'
  | 'osm-derived'
  | 'approximate'
  | 'placeholder';

export type LandmarkCategory =
  | 'religious'
  | 'gate'
  | 'education'
  | 'commercial'
  | 'residential'
  | 'mohalla'
  | 'medical'
  | 'area'
  | 'road-exit';

export type ZoneId =
  | 'burhani'
  | 'zainee'
  | 'badri'
  | 'saifee'
  | 'fatemi'
  | 'jamali'
  | 'ezzi'
  | 'campus';

export type CameraMode = 'aerial' | 'first-person';

export interface BuildingFootprint {
  id: string;
  name: string;
  zone: ZoneId;
  category: LandmarkCategory;
  /** Center position in world meters [x, y, z] where -z = North, +x = East */
  position: [number, number, number];
  /** [width, height, depth] in meters */
  size: [number, number, number];
  /** Y-axis rotation in radians */
  rotationY: number;
  floors: number;
  wallColor: string;
  trimColor: string;
  roofColor: string;
  hasBalconies?: boolean;
  hasShopfront?: boolean;
  shopSignColor?: string;
  accuracy: AccuracyLevel;
  description: string;
}

/** Whether a landmark is a physical place a walker can be routed to. */
export type RoutingStatus = 'routable' | 'area-label' | 'no-road-link';

export interface Landmark {
  id: string;
  name: string;
  category: LandmarkCategory;
  zone: ZoneId;
  position: [number, number, number];
  /** Camera look-at target when focused in aerial mode */
  focusTarget: [number, number, number];
  /** Offset from focusTarget for aerial camera */
  cameraOffset: [number, number, number];
  /** Radius in meters for proximity interaction in first-person mode */
  interactionRadius: number;
  /** Model identifier (procedural or GLB asset reference) */
  model: string;
  accuracy: AccuracyLevel;
  description: string;
  sourceNote: string;
  /** Nearest road graph node ID for routing */
  nearestNodeId: string;
  /** area-label: a district/open-area label (not a destination); no-road-link: the road fragment near it is not connected to the main network in the OSM extract. */
  routing?: RoutingStatus;
  /** Straight-line distance in metres from the landmark to its nearest road node. */
  roadDistance?: number;
  /** Safe first-person position facing this landmark, when it has a walk-up entrance */
  walkPosition?: [number, number, number];
  /** Camera yaw for the matching walk position (0 = north) */
  walkHeadingDeg?: number;
}

export interface RoadNode {
  id: string;
  position: [number, number]; // [x, z]
  label?: string;
}

export interface RoadEdge {
  id: string;
  from: string;
  to: string;
  name: string;
  width: number;
  isInternal: boolean;
  hasSidewalk: boolean;
}

export interface ZoneLabel {
  id: ZoneId;
  name: string;
  position: [number, number, number];
  color: string;
  bgColor: string;
}

export interface LayerVisibility {
  ground: boolean;
  satellite: boolean;
  buildings: boolean;
  roads: boolean;
  landmarks: boolean;
  trees: boolean;
  streetFurniture: boolean;
  routes: boolean;
  areaLabels: boolean;
}

export interface RouteResult {
  nodeIds: string[];
  points: [number, number][];
  totalDistanceMeters: number;
  steps: {
    instruction: string;
    streetName: string;
    distanceMeters: number;
    position: [number, number];
  }[];
}
