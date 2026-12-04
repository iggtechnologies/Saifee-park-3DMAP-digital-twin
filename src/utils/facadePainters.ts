import { arch, makeCv, rect, rng, speckle, streaks, toTextures, type Cv, type FacadeTex } from './facadeDraw';

/** One tile = 2 bays (6.4 m) wide x 1 storey (3.2 m) tall, 512x256 px (80 px per metre). */
export function glass(cv: Cv, x: number, y: number, w: number, h: number, a = '#5d7790', b = '#2f4358'): void {
  const g = cv.c.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  cv.c.fillStyle = g;
  cv.c.fillRect(x, y, w, h);
  cv.h.fillStyle = 'rgb(18,18,18)';
  cv.h.fillRect(x, y, w, h);
  cv.r.fillStyle = 'rgb(50,50,50)';
  cv.r.fillRect(x, y, w, h);
  cv.c.fillStyle = 'rgba(255,255,255,0.13)';
  cv.c.beginPath();
  cv.c.moveTo(x + 4, y + h);
  cv.c.lineTo(x + w * 0.45, y);
  cv.c.lineTo(x + w * 0.62, y);
  cv.c.lineTo(x + w * 0.2, y + h);
  cv.c.fill();
}

export function win(cv: Cv, x: number, y: number, w: number, h: number, grille = false): void {
  rect(cv, x - 6, y - 6, w + 12, h + 12, '#c4beb1', 30, 215); // recess surround
  rect(cv, x, y, w, h, '#6f7478', 95, 120); // frame
  glass(cv, x + 7, y + 7, w - 14, h - 14);
  rect(cv, x + w / 2 - 3, y + 7, 6, h - 14, '#80858a', 115, 120); // mullion
  if (grille) {
    for (let i = 1; i < 7; i++) rect(cv, x + (i * w) / 7 - 1.5, y, 3, h, '#34383c', 150, 100);
    rect(cv, x, y + h / 2 - 1.5, w, 3, '#34383c', 150, 100);
  }
  rect(cv, x - 10, y + h + 6, w + 20, 9, '#e1dccf', 205, 200); // sill
  rect(cv, x - 14, y - 22, w + 28, 12, '#dad4c7', 228, 210); // chhajja (sunshade)
  cv.c.fillStyle = 'rgba(0,0,0,0.20)';
  cv.c.fillRect(x - 8, y - 10, w + 16, 5);
}

export function paintApartment(kind: 'A' | 'B', balcony: boolean): FacadeTex {
  const R = rng(kind === 'A' ? 31 : 47);
  const cv = makeCv(512, 256, kind === 'A' ? '#f3eee3' : '#eee7d8', 128, 205);
  speckle(cv, 2600, R, 0.1);
  for (let b = 0; b < 2; b++) {
    const bx = b * 256;
    if (balcony && b === 1) {
      rect(cv, bx + 52, 44, 152, 196, '#c2bcaf', 25, 215); // door recess
      rect(cv, bx + 60, 52, 136, 188, '#6f7478', 95, 120);
      glass(cv, bx + 68, 60, 120, 172, '#6a8399', '#33485c');
      rect(cv, bx + 125, 60, 6, 172, '#80858a', 115, 120);
    } else {
      win(cv, bx + 64, 78, 128, 108, kind === 'B');
    }
    if (kind === 'B' && ((balcony && b === 0) || (!balcony && b === 1))) {
      rect(cv, bx + 96, 200, 64, 32, '#d3d7d8', 175, 90); // split-AC outdoor unit
      for (let i = 0; i < 4; i++) rect(cv, bx + 102, 206 + i * 6, 52, 2, '#7d8286', 90, 120);
    }
  }
  rect(cv, 0, 238, 512, 18, '#d4cec1', 195, 205); // slab edge
  rect(cv, 0, 0, 512, 6, '#dcd6c9', 175, 205);
  streaks(cv, 20, R, 0.1, 0.55);
  return toTextures(cv, 3.4);
}

export function paintCommercial(): FacadeTex {
  const R = rng(61);
  const cv = makeCv(512, 256, '#e6e1d6', 128, 200);
  speckle(cv, 2400, R, 0.1);
  rect(cv, 0, 0, 512, 52, '#dbd5c8', 150, 205);
  glass(cv, 6, 62, 500, 142, '#4f7186', '#27384a');
  for (let i = 0; i <= 4; i++) rect(cv, i * 128 - 3, 62, 6, 142, '#9aa0a5', 125, 110);
  rect(cv, 0, 204, 512, 24, '#7b8186', 100, 150);
  rect(cv, 0, 232, 512, 24, '#cdc7ba', 205, 205);
  streaks(cv, 14, R, 0.09, 0.5);
  return toTextures(cv, 3);
}

export function paintInstitutional(): FacadeTex {
  const R = rng(73);
  const cv = makeCv(512, 256, '#f0e6c8', 128, 205);
  speckle(cv, 2600, R, 0.1);
  rect(cv, 0, 0, 512, 20, '#e4dabb', 215, 205);
  for (let b = 0; b < 2; b++) {
    const bx = b * 256;
    rect(cv, bx, 20, 16, 218, '#e8deBF', 195, 205); // pilaster
    arch(cv, bx + 60, 40, 136, 180, '#bdb398', 35, 210);
    arch(cv, bx + 72, 52, 112, 164, '#33475a', 14, 60);
    rect(cv, bx + 126, 120, 4, 96, '#80858a', 115, 120);
    rect(cv, bx + 52, 218, 152, 10, '#e8deBF', 215, 200);
  }
  rect(cv, 0, 238, 512, 18, '#d8ceb0', 195, 205);
  streaks(cv, 20, R, 0.1, 0.5);
  return toTextures(cv, 3.4);
}

export function paintLowrise(): FacadeTex {
  const R = rng(89);
  const cv = makeCv(512, 256, '#d9d0bd', 128, 225);
  speckle(cv, 4200, R, 0.18);
  for (let b = 0; b < 2; b++) win(cv, b * 256 + 78, 92, 100, 92, true);
  rect(cv, 0, 226, 512, 30, '#8d8575', 120, 235); // damp plinth
  streaks(cv, 46, R, 0.17, 0.35);
  return toTextures(cv, 3);
}

/** Ground-floor shopfront tile (6.4 m wide, one storey): shutters, glass bays and a fascia band. */
export function paintShopfront(): FacadeTex {
  const R = rng(97);
  const cv = makeCv(512, 256, '#cfc8ba', 128, 200);
  speckle(cv, 3000, R, 0.12);
  rect(cv, 0, 0, 512, 46, '#b9b2a4', 140, 205); // fascia band (sign colour comes from trim geometry)
  // left bay: roll-down shutter
  rect(cv, 14, 56, 226, 190, '#8d9296', 120, 130);
  for (let y = 60; y < 244; y += 8) rect(cv, 14, y, 226, 3, '#6c7175', 90, 150);
  rect(cv, 14, 56, 226, 6, '#5f6468', 80, 140);
  // right bay: glazed shop window with door
  rect(cv, 262, 56, 236, 190, '#55595d', 100, 120);
  glass(cv, 270, 64, 130, 176, '#7b97ad', '#3a5166');
  glass(cv, 408, 64, 82, 176, '#7b97ad', '#3a5166');
  rect(cv, 402, 64, 6, 176, '#2d3033', 90, 110);
  rect(cv, 0, 246, 512, 10, '#a8a194', 110, 220); // plinth
  streaks(cv, 14, R, 0.1, 0.4);
  return toTextures(cv, 3);
}
