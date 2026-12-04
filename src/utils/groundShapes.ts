import * as THREE from 'three';
import { MeshAcc, type P2 } from './groundGeom';

/** Flat triangulated polygon at height y (ring may or may not repeat its first point). */
export function fillPoly(acc: MeshAcc, ring: P2[], y: number): void {
  const pts = ring.slice();
  const f = pts[0], l = pts[pts.length - 1];
  if (pts.length > 1 && f[0] === l[0] && f[1] === l[1]) pts.pop();
  if (pts.length < 3) return;
  const tris = THREE.ShapeUtils.triangulateShape(pts.map(([x, z]) => new THREE.Vector2(x, z)), []);
  const base = pts.map(([x, z]) => acc.vert(x, y, z));
  for (const [a, b, c] of tris) acc.tri(base[a], base[b], base[c]);
}

/** Vertical-sided prism along a->b with thickness t, from y0 to y0+h (open at the bottom). */
export function prism(acc: MeshAcc, ax: number, az: number, bx: number, bz: number, h: number, t: number, y0 = 0): void {
  const l = Math.hypot(bx - ax, bz - az);
  if (l < 0.01) return;
  const ux = (bx - ax) / l, uz = (bz - az) / l;
  const nx = -uz * (t / 2), nz = ux * (t / 2);
  const c: P2[] = [[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]];
  const top = c.map(([x, z]) => acc.vert(x, y0 + h, z));
  acc.quad(top[0], top[1], top[2], top[3], 0, 1, 0);
  for (let i = 0; i < 4; i++) {
    const a = c[i], b = c[(i + 1) % 4];
    const ex = b[0] - a[0], ez = b[1] - a[1];
    const el = Math.hypot(ex, ez) || 1;
    const fx = ez / el, fz = -ex / el;
    const q0 = acc.vert(a[0], y0, a[1], fx, 0, fz);
    const q1 = acc.vert(b[0], y0, b[1], fx, 0, fz);
    const q2 = acc.vert(b[0], y0 + h, b[1], fx, 0, fz);
    const q3 = acc.vert(a[0], y0 + h, a[1], fx, 0, fz);
    acc.quad(q0, q1, q2, q3, fx, 0, fz);
  }
}

/** Flat strip a->b of width w at height y. */
export function strip(acc: MeshAcc, ax: number, az: number, bx: number, bz: number, w: number, y: number): void {
  const l = Math.hypot(bx - ax, bz - az);
  if (l < 0.01) return;
  const nx = (-(bz - az) / l) * (w / 2), nz = ((bx - ax) / l) * (w / 2);
  const v0 = acc.vert(ax + nx, y, az + nz), v1 = acc.vert(bx + nx, y, bz + nz);
  const v2 = acc.vert(bx - nx, y, bz - nz), v3 = acc.vert(ax - nx, y, az - nz);
  acc.quad(v0, v1, v2, v3);
}


/** Closed vertical cylinder (side + lid), used for rooftop water tanks. */
export function cylinder(acc: MeshAcc, cx: number, cz: number, r: number, y0: number, h: number, seg = 10): void {
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    const x0 = cx + Math.cos(a0) * r, z0 = cz + Math.sin(a0) * r;
    const x1 = cx + Math.cos(a1) * r, z1 = cz + Math.sin(a1) * r;
    const n0x = Math.cos(a0), n0z = Math.sin(a0), n1x = Math.cos(a1), n1z = Math.sin(a1);
    const q0 = acc.vert(x0, y0, z0, n0x, 0, n0z), q1 = acc.vert(x1, y0, z1, n1x, 0, n1z);
    const q2 = acc.vert(x1, y0 + h, z1, n1x, 0, n1z), q3 = acc.vert(x0, y0 + h, z0, n0x, 0, n0z);
    acc.quad(q0, q1, q2, q3, (n0x + n1x) / 2, 0, (n0z + n1z) / 2);
    const c = acc.vert(cx, y0 + h, cz), t0 = acc.vert(x0, y0 + h, z0), t1 = acc.vert(x1, y0 + h, z1);
    acc.tri(c, t0, t1, 0, 1, 0);
  }
}

/** Vertical wall quad from (ax,az) to (bx,bz); uv u runs u0..u1, v runs v0..v1. Normal given by the caller. */
export function wallQuad(
  acc: MeshAcc, ax: number, az: number, bx: number, bz: number, y0: number, y1: number,
  u0: number, u1: number, v0: number, v1: number, nx: number, nz: number,
): void {
  const a = acc.vert(ax, y0, az, nx, 0, nz, u0, v0), b = acc.vert(bx, y0, bz, nx, 0, nz, u1, v0);
  const c = acc.vert(bx, y1, bz, nx, 0, nz, u1, v1), d = acc.vert(ax, y1, az, nx, 0, nz, u0, v1);
  acc.quad(a, b, c, d, nx, 0, nz);
}
