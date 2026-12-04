import { MeshAcc, miterNormals, resample, type P2 } from './groundGeom';
import { inBuilding, isDrivable, isFootway, onOtherRoad, sidewalkWidth, Y, type GroundCtx } from './groundCtx';

export interface RoadGeoms {
  asphalt: MeshAcc;
  marking: MeshAcc;
  walk: MeshAcc;
  path: MeshAcc;
}

/** Flat ribbon between offsets a..b (metres, left-positive) of a resampled centreline at height y. */
function ribbon(acc: MeshAcc, pts: P2[], nrm: ReturnType<typeof miterNormals>, a: number, b: number, y: number, skip?: (i: number) => boolean) {
  for (let i = 0; i < pts.length - 1; i++) {
    if (skip && skip(i)) continue;
    const n0 = nrm[i], n1 = nrm[i + 1];
    const v0 = acc.vert(pts[i][0] + n0.nx * a * n0.m, y, pts[i][1] + n0.nz * a * n0.m);
    const v1 = acc.vert(pts[i][0] + n0.nx * b * n0.m, y, pts[i][1] + n0.nz * b * n0.m);
    const v2 = acc.vert(pts[i + 1][0] + n1.nx * b * n1.m, y, pts[i + 1][1] + n1.nz * b * n1.m);
    const v3 = acc.vert(pts[i + 1][0] + n1.nx * a * n1.m, y, pts[i + 1][1] + n1.nz * a * n1.m);
    acc.quad(v0, v1, v2, v3);
  }
}

/** Kerbed footpath on one side (side=+1 left, -1 right): raised top plus the vertical kerb face. */
function footpath(acc: MeshAcc, pts: P2[], nrm: ReturnType<typeof miterNormals>, hw: number, sw: number, side: 1 | -1, skip: (i: number) => boolean) {
  const yTop = Y.walk;
  const yBot = Y.asphalt;
  for (let i = 0; i < pts.length - 1; i++) {
    if (skip(i)) continue;
    const n0 = nrm[i], n1 = nrm[i + 1];
    const o = (n: typeof n0, p: P2, d: number, y: number) => acc.vert(p[0] + n.nx * d * side * n.m, y, p[1] + n.nz * d * side * n.m);
    const t0 = o(n0, pts[i], hw + 0.05, yTop), t1 = o(n0, pts[i], hw + sw, yTop);
    const t2 = o(n1, pts[i + 1], hw + sw, yTop), t3 = o(n1, pts[i + 1], hw + 0.05, yTop);
    acc.quad(t0, t1, t2, t3);
    // kerb face, normal pointing toward the carriageway
    const fx = -n0.nx * side, fz = -n0.nz * side;
    const k0 = acc.vert(pts[i][0] + n0.nx * hw * side * n0.m, yBot, pts[i][1] + n0.nz * hw * side * n0.m, fx, 0, fz);
    const k1 = acc.vert(pts[i][0] + n0.nx * (hw + 0.05) * side * n0.m, yTop, pts[i][1] + n0.nz * (hw + 0.05) * side * n0.m, fx, 0, fz);
    const k2 = acc.vert(pts[i + 1][0] + n1.nx * (hw + 0.05) * side * n1.m, yTop, pts[i + 1][1] + n1.nz * (hw + 0.05) * side * n1.m, fx, 0, fz);
    const k3 = acc.vert(pts[i + 1][0] + n1.nx * hw * side * n1.m, yBot, pts[i + 1][1] + n1.nz * hw * side * n1.m, fx, 0, fz);
    acc.quad(k0, k1, k2, k3, fx, 0, fz);
  }
}

export function buildRoads(ctx: GroundCtx): RoadGeoms {
  const g: RoadGeoms = { asphalt: new MeshAcc(), marking: new MeshAcc(), walk: new MeshAcc(), path: new MeshAcc() };

  for (const r of ctx.roads) {
    const pts = resample(r.pts, 5);
    if (pts.length < 2) continue;
    const nrm = miterNormals(pts);

    if (isFootway(r.highway)) {
      ribbon(g.path, pts, nrm, -r.hw, r.hw, Y.path);
      continue;
    }
    if (!isDrivable(r.highway)) continue;

    ribbon(g.asphalt, pts, nrm, -r.hw, r.hw, Y.asphalt);

    // Centre line on wide two-way roads (dashed); skipped on one-way service/residential lanes.
    if (r.hw >= 4.2) {
      for (let i = 0; i < pts.length - 1; i += 2) {
        ribbon(g.marking, pts.slice(i, i + 2), nrm.slice(i, i + 2), -0.07, 0.07, Y.marking);
      }
    }

    const sw = sidewalkWidth(r.highway, r.hw);
    if (sw > 0) {
      for (const side of [1, -1] as const) {
        const skip = (i: number) => {
          const mx = (pts[i][0] + pts[i + 1][0]) / 2 + nrm[i].nx * side * (r.hw + sw / 2);
          const mz = (pts[i][1] + pts[i + 1][1]) / 2 + nrm[i].nz * side * (r.hw + sw / 2);
          return inBuilding(ctx, mx, mz) || onOtherRoad(ctx, mx, mz, r.idx, 0.4);
        };
        footpath(g.walk, pts, nrm, r.hw, sw, side, skip);
      }
    }
  }
  return g;
}
