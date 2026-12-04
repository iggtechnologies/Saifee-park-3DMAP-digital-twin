import * as THREE from 'three';

/** Three parallel canvases: colour, height (for the normal map) and roughness. */
export interface Cv {
  c: CanvasRenderingContext2D;
  h: CanvasRenderingContext2D;
  r: CanvasRenderingContext2D;
  w: number;
  hgt: number;
}

export function rng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function ctx2(w: number, h: number): CanvasRenderingContext2D {
  const cn = document.createElement('canvas');
  cn.width = w;
  cn.height = h;
  return cn.getContext('2d', { willReadFrequently: true })!;
}

const grey = (v: number) => `rgb(${v},${v},${v})`;

export function makeCv(w: number, hgt: number, base: string, baseH: number, baseR: number): Cv {
  const cv: Cv = { c: ctx2(w, hgt), h: ctx2(w, hgt), r: ctx2(w, hgt), w, hgt };
  rect(cv, 0, 0, w, hgt, base, baseH, baseR);
  return cv;
}

export function rect(cv: Cv, x: number, y: number, w: number, h: number, col: string, ht: number, rg: number): void {
  cv.c.fillStyle = col;
  cv.c.fillRect(x, y, w, h);
  cv.h.fillStyle = grey(ht);
  cv.h.fillRect(x, y, w, h);
  cv.r.fillStyle = grey(rg);
  cv.r.fillRect(x, y, w, h);
}

/** Round-headed opening: rectangle plus a half circle on top. */
export function arch(cv: Cv, x: number, y: number, w: number, h: number, col: string, ht: number, rg: number): void {
  rect(cv, x, y + w / 2, w, h - w / 2, col, ht, rg);
  const draw = (ctx: CanvasRenderingContext2D, style: string) => {
    ctx.fillStyle = style;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
    ctx.fill();
  };
  draw(cv.c, col);
  draw(cv.h, grey(ht));
  draw(cv.r, grey(rg));
}

/** Fine plaster / grit speckle on the colour canvas only. */
export function speckle(cv: Cv, n: number, R: () => number, a: number): void {
  for (let i = 0; i < n; i++) {
    const v = R() < 0.5 ? 0 : 255;
    cv.c.fillStyle = `rgba(${v},${v},${v},${a * R()})`;
    cv.c.fillRect(R() * cv.w, R() * cv.hgt, 1 + R() * 2, 1 + R() * 2);
  }
}

/** Monsoon water streaks running down from sills and parapets. */
export function streaks(cv: Cv, n: number, R: () => number, a: number, y0 = 0.7): void {
  for (let i = 0; i < n; i++) {
    const x = R() * cv.w;
    const y = cv.hgt * (y0 + R() * 0.2);
    cv.c.fillStyle = `rgba(70,60,45,${a * (0.4 + R() * 0.6)})`;
    cv.c.fillRect(x, y, 1 + R() * 3, cv.hgt - y);
  }
}

function toNormal(src: CanvasRenderingContext2D, w: number, h: number, strength: number): THREE.CanvasTexture {
  const d = src.getImageData(0, 0, w, h).data;
  const out = ctx2(w, h);
  const img = out.createImageData(w, h);
  const H = (x: number, y: number) => d[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = -(H(x + 1, y) - H(x - 1, y)) * strength;
      const ny = (H(x, y + 1) - H(x, y - 1)) * strength;
      const l = Math.hypot(nx, ny, 1);
      const o = (y * w + x) * 4;
      img.data[o] = ((nx / l) * 0.5 + 0.5) * 255;
      img.data[o + 1] = ((ny / l) * 0.5 + 0.5) * 255;
      img.data[o + 2] = ((1 / l) * 0.5 + 0.5) * 255;
      img.data[o + 3] = 255;
    }
  }
  out.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(out.canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export interface FacadeTex {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export function toTextures(cv: Cv, normalStrength: number): FacadeTex {
  const map = new THREE.CanvasTexture(cv.c.canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const rough = new THREE.CanvasTexture(cv.r.canvas);
  rough.wrapS = rough.wrapT = THREE.RepeatWrapping;
  const normalMap = toNormal(cv.h, cv.w, cv.hgt, normalStrength);
  normalMap.anisotropy = 8;
  return { map, normalMap, roughnessMap: rough };
}
