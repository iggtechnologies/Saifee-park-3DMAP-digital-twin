import { ROAD_EDGES, ROAD_NODES } from '../data/roads';
import type { RoadEdge, RoadNode, RouteResult } from '../types/map';

interface Neighbor {
  nodeId: string;
  edge: RoadEdge;
  distance: number;
}

let activeNodes: RoadNode[] = ROAD_NODES;
let nodeMap = new Map<string, RoadNode>();
let adjacency = new Map<string, Neighbor[]>();

function dist2D(a: [number, number], b: [number, number]): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

export function setActiveRoadGraph(nodes: RoadNode[], edges: RoadEdge[]): void {
  activeNodes = nodes;
  nodeMap = new Map(nodes.map((n) => [n.id, n]));
  adjacency = new Map();
  for (const n of nodes) {
    adjacency.set(n.id, []);
  }
  for (const edge of edges) {
    const fromNode = nodeMap.get(edge.from);
    const toNode = nodeMap.get(edge.to);
    if (!fromNode || !toNode) continue;
    const d = dist2D(fromNode.position, toNode.position);
    adjacency.get(edge.from)?.push({ nodeId: edge.to, edge, distance: d });
    adjacency.get(edge.to)?.push({ nodeId: edge.from, edge, distance: d });
  }
}

// Initialize with fallback graph
setActiveRoadGraph(ROAD_NODES, ROAD_EDGES);

export function getNodeById(id: string): RoadNode | undefined {
  return nodeMap.get(id);
}

export function findNearestNodeId(x: number, z: number): string {
  let bestId = activeNodes[0]?.id ?? '';
  let bestDist = Infinity;
  for (const node of activeNodes) {
    const d = dist2D([x, z], node.position);
    if (d < bestDist) {
      bestDist = d;
      bestId = node.id;
    }
  }
  return bestId;
}

function getTurnDirection(
  prev: [number, number],
  curr: [number, number],
  next: [number, number],
): string {
  const v1x = curr[0] - prev[0];
  const v1z = curr[1] - prev[1];
  const v2x = next[0] - curr[0];
  const v2z = next[1] - curr[1];
  const len1 = Math.hypot(v1x, v1z);
  const len2 = Math.hypot(v2x, v2z);
  if (len1 < 0.01 || len2 < 0.01) return 'Continue';
  const cross = (v1x * v2z - v1z * v2x) / (len1 * len2);
  const dot = (v1x * v2x + v1z * v2z) / (len1 * len2);
  if (dot > 0.85) return 'Continue straight';
  if (cross > 0.25) return 'Turn right';
  if (cross < -0.25) return 'Turn left';
  return 'Continue';
}

/**
 * Computes shortest walkable route using A* over the active road graph.
 */
export function findShortestRoute(startNodeId: string, endNodeId: string): RouteResult | null {
  if (!startNodeId || !endNodeId) return null;
  if (startNodeId === endNodeId) {
    const n = nodeMap.get(startNodeId);
    if (!n) return null;
    return {
      nodeIds: [startNodeId],
      points: [n.position],
      totalDistanceMeters: 0,
      steps: [],
    };
  }

  const endNode = nodeMap.get(endNodeId);
  const startNode = nodeMap.get(startNodeId);
  if (!startNode || !endNode) return null;

  const openSet = new Set<string>([startNodeId]);
  const cameFrom = new Map<string, { prevId: string; edge: RoadEdge }>();
  const gScore = new Map<string, number>([[startNodeId, 0]]);
  const fScore = new Map<string, number>([
    [startNodeId, dist2D(startNode.position, endNode.position)],
  ]);

  while (openSet.size > 0) {
    let current = '';
    let lowestF = Infinity;
    for (const id of openSet) {
      const f = fScore.get(id) ?? Infinity;
      if (f < lowestF) {
        lowestF = f;
        current = id;
      }
    }

    if (current === endNodeId) {
      const nodeIds: string[] = [current];
      const edgesUsed: RoadEdge[] = [];
      let curr = current;
      while (cameFrom.has(curr)) {
        const prev = cameFrom.get(curr)!;
        edgesUsed.unshift(prev.edge);
        curr = prev.prevId;
        nodeIds.unshift(curr);
      }

      const points = nodeIds.map((id) => nodeMap.get(id)!.position);
      let totalDistanceMeters = 0;
      const steps: RouteResult['steps'] = [];

      for (let i = 0; i < edgesUsed.length; i++) {
        const pA = points[i];
        const pB = points[i + 1];
        const segDist = dist2D(pA, pB);
        totalDistanceMeters += segDist;

        const dir =
          i === 0
            ? 'Head along'
            : `${getTurnDirection(points[i - 1], pA, pB)} onto`;

        const lastStep = steps[steps.length - 1];
        if (lastStep && lastStep.streetName === edgesUsed[i].name && dir.startsWith('Continue')) {
          lastStep.distanceMeters += segDist;
        } else {
          steps.push({
            instruction: `${dir} ${edgesUsed[i].name}`,
            streetName: edgesUsed[i].name,
            distanceMeters: segDist,
            position: pA,
          });
        }
      }

      return {
        nodeIds,
        points,
        totalDistanceMeters: Math.round(totalDistanceMeters),
        steps,
      };
    }

    openSet.delete(current);
    const neighbors = adjacency.get(current) ?? [];
    for (const neighbor of neighbors) {
      const tentativeG = (gScore.get(current) ?? Infinity) + neighbor.distance;
      if (tentativeG < (gScore.get(neighbor.nodeId) ?? Infinity)) {
        cameFrom.set(neighbor.nodeId, { prevId: current, edge: neighbor.edge });
        gScore.set(neighbor.nodeId, tentativeG);
        const nPos = nodeMap.get(neighbor.nodeId)!.position;
        fScore.set(neighbor.nodeId, tentativeG + dist2D(nPos, endNode.position));
        openSet.add(neighbor.nodeId);
      }
    }
  }

  return null;
}
