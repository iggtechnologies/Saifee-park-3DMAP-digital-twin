import * as THREE from 'three';

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function seededNoise(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export interface PBRTextureSet {
  plasterMap: THREE.CanvasTexture;
  plasterRoughness: THREE.CanvasTexture;
  asphaltMap: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  concreteMap: THREE.CanvasTexture;
  foliageMap: THREE.CanvasTexture;
  facadeMap: THREE.CanvasTexture;
  facadeRoughness: THREE.CanvasTexture;
}

let cachedSet: PBRTextureSet | null = null;

/**
 * Generates lightweight, repeatable procedural PBR textures using HTML5 Canvas
 * so buildings, concrete, asphalt, and foliage have natural surface variation
 * instead of flat plastic colors.
 */
export function getPBRTextures(): PBRTextureSet {
  if (cachedSet) return cachedSet;

  // 1. Weathered Mumbai Plaster (subtle monsoon/stucco variation)
  const [pCan, pCtx] = makeCanvas(256, 256);
  const [prCan, prCtx] = makeCanvas(256, 256);
  const rand1 = seededNoise(101);
  pCtx.fillStyle = '#ede8de';
  pCtx.fillRect(0, 0, 256, 256);
  prCtx.fillStyle = '#d4d4d4';
  prCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 2400; i++) {
    const x = rand1() * 256;
    const y = rand1() * 256;
    const r = 1 + rand1() * 4;
    const v = Math.floor(215 + rand1() * 35);
    pCtx.fillStyle = `rgba(${v}, ${v - 4}, ${v - 10}, 0.16)`;
    pCtx.fillRect(x, y, r, r);

    const rv = Math.floor(175 + rand1() * 70);
    prCtx.fillStyle = `rgba(${rv}, ${rv}, ${rv}, 0.25)`;
    prCtx.fillRect(x, y, r, r);
  }
  // Subtle horizontal weathering streaks
  for (let i = 0; i < 40; i++) {
    const y = rand1() * 256;
    pCtx.fillStyle = 'rgba(120, 110, 95, 0.04)';
    pCtx.fillRect(0, y, 256, 1 + rand1() * 3);
  }

  const plasterMap = new THREE.CanvasTexture(pCan);
  plasterMap.wrapS = plasterMap.wrapT = THREE.RepeatWrapping;
  plasterMap.repeat.set(2, 2);
  plasterMap.colorSpace = THREE.SRGBColorSpace;

  const plasterRoughness = new THREE.CanvasTexture(prCan);
  plasterRoughness.wrapS = plasterRoughness.wrapT = THREE.RepeatWrapping;
  plasterRoughness.repeat.set(2, 2);

  // 2. Asphalt Road Surface (aggregate grain + tire-wear variation)
  const [aCan, aCtx] = makeCanvas(256, 256);
  const [arCan, arCtx] = makeCanvas(256, 256);
  const rand2 = seededNoise(202);
  aCtx.fillStyle = '#363b42';
  aCtx.fillRect(0, 0, 256, 256);
  arCtx.fillStyle = '#dedede';
  arCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 4500; i++) {
    const x = rand2() * 256;
    const y = rand2() * 256;
    const g = Math.floor(40 + rand2() * 38);
    aCtx.fillStyle = `rgba(${g}, ${g + 2}, ${g + 5}, 0.35)`;
    aCtx.fillRect(x, y, 1.5, 1.5);

    const rg = Math.floor(180 + rand2() * 70);
    arCtx.fillStyle = `rgba(${rg}, ${rg}, ${rg}, 0.3)`;
    arCtx.fillRect(x, y, 2, 2);
  }

  const asphaltMap = new THREE.CanvasTexture(aCan);
  asphaltMap.wrapS = asphaltMap.wrapT = THREE.RepeatWrapping;
  asphaltMap.repeat.set(8, 8);
  asphaltMap.colorSpace = THREE.SRGBColorSpace;

  const asphaltRoughness = new THREE.CanvasTexture(arCan);
  asphaltRoughness.wrapS = asphaltRoughness.wrapT = THREE.RepeatWrapping;
  asphaltRoughness.repeat.set(8, 8);

  // 3. Concrete / Sidewalk Texture
  const [cCan, cCtx] = makeCanvas(256, 256);
  const rand3 = seededNoise(303);
  cCtx.fillStyle = '#b9b5ad';
  cCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2000; i++) {
    const x = rand3() * 256;
    const y = rand3() * 256;
    const v = Math.floor(160 + rand3() * 45);
    cCtx.fillStyle = `rgba(${v}, ${v - 2}, ${v - 6}, 0.2)`;
    cCtx.fillRect(x, y, 2, 2);
  }
  const concreteMap = new THREE.CanvasTexture(cCan);
  concreteMap.wrapS = concreteMap.wrapT = THREE.RepeatWrapping;
  concreteMap.repeat.set(4, 4);
  concreteMap.colorSpace = THREE.SRGBColorSpace;

  // 4. Organic Foliage Texture (dappled leaf clusters)
  const [fCan, fCtx] = makeCanvas(128, 128);
  const rand4 = seededNoise(404);
  fCtx.fillStyle = '#2f4b26';
  fCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    const x = rand4() * 128;
    const y = rand4() * 128;
    const r = 1.5 + rand4() * 3.5;
    const g = Math.floor(65 + rand4() * 55);
    fCtx.fillStyle = `rgba(${Math.floor(g * 0.58)}, ${g}, ${Math.floor(g * 0.42)}, 0.45)`;
    fCtx.beginPath();
    fCtx.arc(x, y, r, 0, Math.PI * 2);
    fCtx.fill();
  }
  const foliageMap = new THREE.CanvasTexture(fCan);
  foliageMap.wrapS = foliageMap.wrapT = THREE.RepeatWrapping;
  foliageMap.colorSpace = THREE.SRGBColorSpace;

  // 5. Meter-Scaled Mumbai Apartment Facade (1 tile = 12m wide x 3.35m floor height)
  const [facCan, facCtx] = makeCanvas(512, 256);
  const [facRCan, facRCtx] = makeCanvas(512, 256);
  const rand5 = seededNoise(505);

  facCtx.fillStyle = '#faf7f1';
  facCtx.fillRect(0, 0, 512, 256);
  facRCtx.fillStyle = '#d0d0d0';
  facRCtx.fillRect(0, 0, 512, 256);

  // Subtle light plaster grain
  for (let i = 0; i < 2400; i++) {
    const x = rand5() * 512;
    const y = rand5() * 256;
    const v = Math.floor(236 + rand5() * 19);
    facCtx.fillStyle = `rgba(${v}, ${v - 2}, ${v - 5}, 0.16)`;
    facCtx.fillRect(x, y, 2, 2);
  }

  // Crisp light concrete floor slab band
  facCtx.fillStyle = '#e3ded4';
  facCtx.fillRect(0, 0, 512, 16);
  facCtx.fillStyle = 'rgba(0,0,0,0.07)';
  facCtx.fillRect(0, 16, 512, 4);

  // 4 window bays across 12m (each bay = 128px = 3.0m)
  for (let b = 0; b < 4; b++) {
    const bx = b * 128 + 26;
    const by = 52;
    const bw = 76;
    const bh = 118;

    // Concrete chhajja sunshade + subtle shadow
    facCtx.fillStyle = '#ded8ce';
    facCtx.fillRect(bx - 8, by - 12, bw + 16, 10);
    facCtx.fillStyle = 'rgba(0,0,0,0.14)';
    facCtx.fillRect(bx - 6, by - 2, bw + 12, 6);

    // Outer window frame
    facCtx.fillStyle = '#71717a';
    facCtx.fillRect(bx, by, bw, bh);

    // Sky-reflective blue-slate glass pane
    facCtx.fillStyle = '#334e6e';
    facCtx.fillRect(bx + 6, by + 6, bw - 12, bh - 12);
    facRCtx.fillStyle = '#1f1f1f'; // Low roughness for realistic window specular glow
    facRCtx.fillRect(bx + 6, by + 6, bw - 12, bh - 12);

    // Window mullion & sill
    facCtx.fillStyle = '#a1a1aa';
    facCtx.fillRect(bx + bw / 2 - 2, by + 6, 4, bh - 12);
    facCtx.fillStyle = '#e2dcd2';
    facCtx.fillRect(bx - 4, by + bh, bw + 8, 8);

    // Balcony railing hint on bay 1 & 3
    if (b === 1 || b === 3) {
      facCtx.fillStyle = 'rgba(110, 130, 155, 0.38)';
      facCtx.fillRect(bx - 6, by + bh + 8, bw + 12, 42);
      facCtx.fillStyle = '#d4cec4';
      facCtx.fillRect(bx - 6, by + bh + 44, bw + 12, 10);
    }
  }

  const facadeMap = new THREE.CanvasTexture(facCan);
  facadeMap.wrapS = facadeMap.wrapT = THREE.RepeatWrapping;
  facadeMap.repeat.set(1 / 12, 1 / 3.35);
  facadeMap.colorSpace = THREE.SRGBColorSpace;
  facadeMap.anisotropy = 4;

  const facadeRoughness = new THREE.CanvasTexture(facRCan);
  facadeRoughness.wrapS = facadeRoughness.wrapT = THREE.RepeatWrapping;
  facadeRoughness.repeat.set(1 / 12, 1 / 3.35);

  cachedSet = {
    plasterMap,
    plasterRoughness,
    asphaltMap,
    asphaltRoughness,
    concreteMap,
    foliageMap,
    facadeMap,
    facadeRoughness,
  };
  return cachedSet;
}
