import * as THREE from 'three';

export type P2 = [number, number];

/** Minimal indexed-mesh accumulator. UVs are world-space metres by default (tiling textures). */
export class MeshAcc {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  idx: number[] = [];
  col: number[] = [];
  /** Triangle index at which each building starts (for picking merged meshes). */
  marks: { tri: number; id: string }[] = [];
  cur: [number, number, number] = [1, 1, 1];

  mark(id: string): void {
    this.marks.push({ tri: this.idx.length / 3, id });
  }

  /** Building id owning triangle `face` (binary search over marks). */
  idAt(face: number): string | null {
    let lo = 0, hi = this.marks.length - 1, ans = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (this.marks[mid].tri <= face) { ans = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return ans >= 0 ? this.marks[ans].id : null;
  }

  /** Sets the vertex colour applied to subsequently added vertices (linear 0..1). */
  setColor(r: number, g: number, b: number): void {
    this.cur = [r, g, b];
  }

  vert(x: number, y: number, z: number, nx = 0, ny = 1, nz = 0, u = x, v = z): number {
    this.pos.push(x, y, z);
    this.nor.push(nx, ny, nz);
    this.uv.push(u, v);
    this.col.push(this.cur[0], this.cur[1], this.cur[2]);
    return this.pos.length / 3 - 1;
  }

  /** Triangle wound so its geometric normal agrees with (nx,ny,nz). */
  tri(a: number, b: number, c: number, nx = 0, ny = 1, nz = 0): void {
    const p = this.pos;
    const ax = p[b * 3] - p[a * 3], ay = p[b * 3 + 1] - p[a * 3 + 1], az = p[b * 3 + 2] - p[a * 3 + 2];
    const bx = p[c * 3] - p[a * 3], by = p[c * 3 + 1] - p[a * 3 + 1], bz = p[c * 3 + 2] - p[a * 3 + 2];
    const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
    if (cx * nx + cy * ny + cz * nz >= 0) this.idx.push(a, b, c);
    else this.idx.push(a, c, b);
  }

  quad(a: number, b: number, c: number, d: number, nx = 0, ny = 1, nz = 0): void {
    this.tri(a, b, c, nx, ny, nz);
    this.tri(a, c, d, nx, ny, nz);
  }

  get empty(): boolean {
    return this.idx.length === 0;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(new THREE.Uint32BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

export function resample(pts: P2[], step: number): P2[] {
  const out: P2[] = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.ceil(len / step));
    for (let k = 1; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  return out;
}

/** Per-vertex unit offset direction (left of travel) of a polyline, with miter scale m (clamped). */
export function miterNormals(pts: P2[]): { nx: number; nz: number; m: number }[] {
  const res: { nx: number; nz: number; m: number }[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[Math.min(pts.length - 1, i + 1)];
    let d1x = p1[0] - p0[0], d1z = p1[1] - p0[1];
    let d2x = p2[0] - p1[0], d2z = p2[1] - p1[1];
    const l1 = Math.hypot(d1x, d1z), l2 = Math.hypot(d2x, d2z);
    if (l1 < 1e-6) { d1x = d2x; d1z = d2z; } else { d1x /= l1; d1z /= l1; }
    if (l2 < 1e-6) { d2x = d1x; d2z = d1z; } else { d2x /= l2; d2z /= l2; }
    let nx = -(d1z + d2z), nz = d1x + d2x;
    const nl = Math.hypot(nx, nz) || 1;
    nx /= nl; nz /= nl;
    const cosHalf = Math.max(0.55, nx * -d1z + nz * d1x);
    res.push({ nx, nz, m: 1 / cosHalf });
  }
  return res;
}

export function signedArea(pts: P2[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, z1] = pts[i];
    const [x2, z2] = pts[(i + 1) % pts.length];
    a += x1 * z2 - x2 * z1;
  }
  return a / 2;
}

export function pointInPoly(x: number, z: number, poly: P2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Outward offset of a closed ring (miter clamped). Returns a ring with consistent winding (positive signedArea). */
export function offsetRing(ring: P2[], d: number): P2[] {
  const pts = ring.slice();
  if (pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop();
  if (signedArea(pts) < 0) pts.reverse();
  const n = pts.length;
  const out: P2[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i + n - 1) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
    const e1x = p1[0] - p0[0], e1z = p1[1] - p0[1];
    const e2x = p2[0] - p1[0], e2z = p2[1] - p1[1];
    const l1 = Math.hypot(e1x, e1z) || 1, l2 = Math.hypot(e2x, e2z) || 1;
    // signedArea>0 in (x,z) => outward normal of an edge is (dz, -dx)
    const n1x = e1z / l1, n1z = -e1x / l1;
    const n2x = e2z / l2, n2z = -e2x / l2;
    let bx = n1x + n2x, bz = n1z + n2z;
    const bl = Math.hypot(bx, bz) || 1;
    bx /= bl; bz /= bl;
    const cosH = Math.max(0.62, bx * n1x + bz * n1z);
    out.push([p1[0] + (bx * d) / cosH, p1[1] + (bz * d) / cosH]);
  }
  return out;
}

export interface RoadSeg {
  ax: number; az: number; bx: number; bz: number; hw: number; road: number;
}

/** Uniform-grid spatial index over road segments. */
export class SegIndex {
  private cells = new Map<string, RoadSeg[]>();
  private cell: number;
  constructor(cell = 24) {
    this.cell = cell;
  }

  add(s: RoadSeg, reach: number): void {
    const x0 = Math.floor((Math.min(s.ax, s.bx) - reach) / this.cell);
    const x1 = Math.floor((Math.max(s.ax, s.bx) + reach) / this.cell);
    const z0 = Math.floor((Math.min(s.az, s.bz) - reach) / this.cell);
    const z1 = Math.floor((Math.max(s.az, s.bz) + reach) / this.cell);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
      const k = `${i},${j}`;
      const arr = this.cells.get(k);
      if (arr) arr.push(s); else this.cells.set(k, [s]);
    }
  }

  near(x: number, z: number): RoadSeg[] {
    return this.cells.get(`${Math.floor(x / this.cell)},${Math.floor(z / this.cell)}`) ?? [];
  }
}

export function distToSeg(px: number, pz: number, s: RoadSeg): number {
  const dx = s.bx - s.ax, dz = s.bz - s.az;
  const l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((px - s.ax) * dx + (pz - s.az) * dz) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (s.ax + dx * t), pz - (s.az + dz * t));
}

export function seededRand(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
