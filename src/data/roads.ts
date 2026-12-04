import type { RoadEdge, RoadNode } from '../types/map';

/**
 * Road network aligned 1:1 with Saifee_Park_Blockout_v2.glb (scaled 5x to meters).
 * Intersections INT_I1..INT_I10 match the exact GLB intersection node positions.
 */
export const ROAD_NODES: RoadNode[] = [
  // Exact GLB Intersections (INT_I1 .. INT_I10)
  { id: 'INT_I1', position: [-10.0, -65.5], label: 'Hasanat × Central Spine' },
  { id: 'INT_I2', position: [50.0, -46.2], label: 'Shiv Sena X Lane × Spine' },
  { id: 'INT_I3', position: [25.0, -30.8], label: 'Shiv Sena Gali × Spine' },
  { id: 'INT_I4', position: [25.0, 84.7], label: 'Saifee Park Gate Junction' },
  { id: 'INT_I5', position: [195.0, -138.6], label: 'Towards Marol Maroshi Road' },
  { id: 'INT_I6', position: [0.0, 146.3], label: 'Towards St. John' },
  { id: 'INT_I7', position: [165.0, 154.0], label: 'Towards Jalaram' },
  { id: 'INT_I8', position: [-55.0, -61.6], label: 'Burhani Corner' },
  { id: 'INT_I9', position: [-150.0, 7.7], label: 'Towards Marol Pipeline Road' },
  { id: 'INT_I10', position: [-110.0, 73.2], label: 'Saifee / SW Branch' },

  // External / Perimeter Waypoints matching GLB road_surface_*
  { id: 'exit-shivaji', position: [-65.0, -145.0], label: 'Towards Shivaji Nagar' },
  { id: 'road-burhani-mid', position: [-110.0, -70.0] },
  { id: 'road-zainee-mid', position: [-95.0, -30.0] },
  { id: 'road-masjid-east', position: [15.0, 48.0] },
  { id: 'road-masjid-north', position: [-35.0, 50.0] },
  { id: 'road-masjid-west', position: [-75.0, 62.0] },
  { id: 'road-badri-sw', position: [-155.0, 125.0] },
  { id: 'road-gate-loop-e', position: [55.0, 88.5] },
  { id: 'road-ezzi-n-mid', position: [120.0, -120.0] },
  { id: 'road-ezzi-e-mid', position: [195.0, -25.0] },
  { id: 'road-ezzi-se', position: [185.0, 95.0] },
  { id: 'road-ezzi-s-mid', position: [85.0, 148.0] },
  { id: 'road-ezzi-bakery', position: [140.0, -26.9] },
  { id: 'road-ezzi-tailor', position: [85.0, -26.9] },
  { id: 'road-ezzi-mufaddal', position: [85.0, 11.5] },
  { id: 'road-ezzi-bazaar1', position: [90.0, 77.0] },
  { id: 'road-ezzi-bazaar2', position: [125.0, 96.3] },
];

export const ROAD_EDGES: RoadEdge[] = [
  // Burhani -> Shivaji Nagar
  { id: 'e-1', from: 'exit-shivaji', to: 'road-burhani-mid', name: 'Shivaji Nagar Road', width: 8, isInternal: false, hasSidewalk: true },
  { id: 'e-2', from: 'road-burhani-mid', to: 'INT_I8', name: 'Burhani Corner Road', width: 8, isInternal: true, hasSidewalk: true },

  // Hasanat High School Diagonal (Pipeline -> Zainee -> I8 -> I1 -> I2 -> Ezzi North -> Marol Maroshi)
  { id: 'e-3', from: 'INT_I9', to: 'road-zainee-mid', name: 'Marol Pipeline Road', width: 9, isInternal: false, hasSidewalk: true },
  { id: 'e-4', from: 'road-zainee-mid', to: 'INT_I8', name: 'Zainee-Burhani Road', width: 8, isInternal: true, hasSidewalk: true },
  { id: 'e-5', from: 'INT_I8', to: 'INT_I1', name: 'Hasanat High School Road', width: 8, isInternal: true, hasSidewalk: true },
  { id: 'e-6', from: 'INT_I1', to: 'INT_I2', name: 'Hasanat High School Road', width: 8, isInternal: true, hasSidewalk: true },
  { id: 'e-7', from: 'INT_I2', to: 'road-ezzi-n-mid', name: 'Shiv Sena X Lane', width: 8, isInternal: true, hasSidewalk: true },
  { id: 'e-8', from: 'road-ezzi-n-mid', to: 'INT_I5', name: 'Marol Maroshi Approach', width: 9, isInternal: false, hasSidewalk: true },

  // Central N-S Spine (I1 -> I3 -> Gate -> St. John)
  { id: 'e-9', from: 'INT_I1', to: 'INT_I3', name: 'Central Spine Road', width: 8, isInternal: false, hasSidewalk: true },
  { id: 'e-10', from: 'INT_I3', to: 'INT_I2', name: 'Shiv Sena Gali', width: 7, isInternal: true, hasSidewalk: true },
  { id: 'e-11', from: 'INT_I3', to: 'road-masjid-east', name: 'Central Spine Road', width: 8, isInternal: false, hasSidewalk: true },
  { id: 'e-12', from: 'road-masjid-east', to: 'INT_I4', name: 'Saifee Park Gate Road', width: 8, isInternal: false, hasSidewalk: true },
  { id: 'e-13', from: 'INT_I4', to: 'INT_I6', name: 'Towards St. John', width: 9, isInternal: false, hasSidewalk: true },

  // Saifee Masjid & Fatemi Road + SW Branch
  { id: 'e-14', from: 'INT_I4', to: 'road-masjid-north', name: 'Saifee Masjid Road', width: 7, isInternal: true, hasSidewalk: true },
  { id: 'e-15', from: 'road-masjid-north', to: 'road-masjid-west', name: 'Saifee Masjid Road', width: 7, isInternal: true, hasSidewalk: true },
  { id: 'e-16', from: 'road-masjid-west', to: 'INT_I10', name: 'Fatemi-Saifee Road', width: 7, isInternal: true, hasSidewalk: true },
  { id: 'e-17', from: 'INT_I10', to: 'road-badri-sw', name: 'Southwest Branch Road', width: 7, isInternal: true, hasSidewalk: true },
  { id: 'e-18', from: 'INT_I10', to: 'INT_I9', name: 'Zainee-Saifee Connector', width: 7, isInternal: true, hasSidewalk: true },

  // Saifee Park Gate Loop
  { id: 'e-19', from: 'INT_I4', to: 'road-gate-loop-e', name: 'Saifee Park Gate Loop', width: 7, isInternal: true, hasSidewalk: true },

  // Ezzi Outer Ring (I5 -> East -> I7 -> South -> I6)
  { id: 'e-20', from: 'INT_I5', to: 'road-ezzi-e-mid', name: 'Ezzi East Ring Road', width: 9, isInternal: false, hasSidewalk: true },
  { id: 'e-21', from: 'road-ezzi-e-mid', to: 'road-ezzi-se', name: 'Ezzi East Ring Road', width: 9, isInternal: false, hasSidewalk: true },
  { id: 'e-22', from: 'road-ezzi-se', to: 'INT_I7', name: 'Towards Jalaram', width: 9, isInternal: false, hasSidewalk: true },
  { id: 'e-23', from: 'INT_I7', to: 'road-ezzi-s-mid', name: 'Ezzi South Ring Road', width: 9, isInternal: false, hasSidewalk: true },
  { id: 'e-24', from: 'road-ezzi-s-mid', to: 'INT_I6', name: 'Ezzi South Ring Road', width: 9, isInternal: false, hasSidewalk: true },

  // Ezzi Commercial & Bazaar Internal Connectors
  { id: 'e-25', from: 'INT_I2', to: 'road-ezzi-tailor', name: 'Decent Tailor Lane', width: 7, isInternal: true, hasSidewalk: true },
  { id: 'e-26', from: 'road-ezzi-tailor', to: 'road-ezzi-bakery', name: 'Kohinoor Bakery Lane', width: 7, isInternal: true, hasSidewalk: true },
  { id: 'e-27', from: 'road-ezzi-bakery', to: 'road-ezzi-e-mid', name: 'Bakery-Ezzi Connector', width: 7, isInternal: true, hasSidewalk: true },
  { id: 'e-28', from: 'road-ezzi-tailor', to: 'road-ezzi-mufaddal', name: 'Jamali Commercial Lane', width: 7, isInternal: true, hasSidewalk: true },
  { id: 'e-29', from: 'road-ezzi-mufaddal', to: 'road-gate-loop-e', name: 'Opp. Al Mufaddal Lane', width: 7, isInternal: true, hasSidewalk: true },
  { id: 'e-30', from: 'road-gate-loop-e', to: 'road-ezzi-bazaar1', name: 'Bazaar Area 1', width: 7, isInternal: true, hasSidewalk: true },
  { id: 'e-31', from: 'road-ezzi-bazaar1', to: 'road-ezzi-bazaar2', name: 'Bazaar Area 2', width: 7, isInternal: true, hasSidewalk: true },
  { id: 'e-32', from: 'road-ezzi-bazaar2', to: 'road-ezzi-se', name: 'Bazaar-Ezzi Ring', width: 7, isInternal: true, hasSidewalk: true },
];
