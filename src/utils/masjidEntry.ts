import type { OsmBuilding } from './osmLoader';
import { pointInPoly } from './groundGeom';

export function findSaifeeMasjidBuilding(buildings: OsmBuilding[]): OsmBuilding | undefined {
  return buildings.find((building) => building.isSaifeeMasjid);
}

export function isInsideSaifeeMasjid(
  x: number,
  z: number,
  building: OsmBuilding | undefined,
): boolean {
  return Boolean(building && pointInPoly(x, z, building.polygon));
}

export function crossedIntoSaifeeMasjid(
  previous: [number, number],
  current: [number, number],
  building: OsmBuilding | undefined,
): boolean {
  return (
    !isInsideSaifeeMasjid(previous[0], previous[1], building) &&
    isInsideSaifeeMasjid(current[0], current[1], building)
  );
}
