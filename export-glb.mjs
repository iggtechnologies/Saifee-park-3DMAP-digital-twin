#!/usr/bin/env node
/**
 * export-glb.mjs
 * ---------------------------------------------------------------------------
 * Rebuilds the 17 LiDAR scan meshes of the "Madresa Hamidiya 3D floor and
 * sharaf planner" exactly the way buildReal() / realMatrix() in index.html does,
 * then exports them (geometry + UVs + textures + placement) as ONE binary .glb
 * with the JPEG textures embedded, and finally re-loads the GLB to verify it.
 *
 * What is reused from the original files (nothing is guessed):
 *   geo.js      window.__SCANGEO = { o, s, p:[{v,i,t}...], b:<base64> }
 *               b = for every part p, in order (little-endian, uint16):
 *                     position  v*3   (quantised)
 *                     uv        v*2   (normalised: value/65535)
 *                     index     i     (+1 uint16 of padding when i is odd)
 *   index.html  REAL_LIFT, RFT, RAL{ax,az,tx,tz}, TUNE0 defaults are READ from
 *               the file; the decode lines and the matrix formula are checked
 *               to still be present, otherwise the script stops instead of
 *               silently exporting something different.
 *
 * Original files are only ever READ.
 *
 * Usage:  node export-glb.mjs [options]       (see --help)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Buffer, resolveObjectURL } from 'node:buffer';

import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));

// ---------------------------------------------------------------------------
// 0. Command line
// ---------------------------------------------------------------------------
const HELP = `
Usage: node export-glb.mjs [options]

  --tex 1k|2k          texture set to embed (scan/tN_1k.jpg or tN_2k.jpg)   [1k]
  --units feet|meters  feet  = identical to the planner's model coordinates [feet]
                       meters = same placement scaled by 1/RFT (glTF's native unit)
  --bake               apply the placement matrix to the vertices (root node
                       becomes identity). Default keeps it as the root node's
                       transform, exactly like the page's realGroup.
  --tune '{"up":0,"ew":0,"ns":0,"turn":0,"bright":1}'
                       the planner's fine-tune sliders (defaults come from TUNE0
                       in index.html). 'cut' is only a view clip and is ignored.
  --out <file>         output file                       [output/madresa_scan.glb]
  --scan-dir <dir>     folder with geo.js and the textures                 [scan]
  --index <file>       the planner page the constants are read from  [index.html]
  --no-validate        export only
  --validate-only [f]  only validate an existing GLB (default: --out)
  -h, --help
`;

function die(msg) { console.error('\n[ERROR] ' + msg + '\n'); process.exit(1); }

const opt = { tex: '1k', units: 'feet', bake: false, tune: {}, out: 'output/madresa_scan.glb',
  scanDir: 'scan', index: 'index.html', validate: true, validateOnly: false, validateFile: null };
{
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) {
    const need = () => (i + 1 < a.length ? a[++i] : die(`${a[i]} needs a value`));
    switch (a[i]) {
      case '--tex': opt.tex = need(); break;
      case '--units': opt.units = need(); break;
      case '--bake': opt.bake = true; break;
      case '--tune': try { opt.tune = JSON.parse(need()); } catch (e) { die('--tune must be valid JSON: ' + e.message); } break;
      case '--out': opt.out = need(); break;
      case '--scan-dir': opt.scanDir = need(); break;
      case '--index': opt.index = need(); break;
      case '--no-validate': opt.validate = false; break;
      case '--validate-only': opt.validateOnly = true;
        if (i + 1 < a.length && !a[i + 1].startsWith('--')) opt.validateFile = a[++i]; break;
      case '-h': case '--help': console.log(HELP); process.exit(0); break;
      default: die(`Unknown option ${a[i]}\n${HELP}`);
    }
  }
  if (!['1k', '2k'].includes(opt.tex)) die('--tex must be 1k or 2k');
  if (!['feet', 'meters'].includes(opt.units)) die('--units must be feet or meters');
}
const resolve = (p) => path.resolve(HERE, p);

// ---------------------------------------------------------------------------
// 1. Read the placement constants from the page and make sure the page still
//    contains the exact decoding / matrix code this script reproduces.
// ---------------------------------------------------------------------------
const squash = (s) => s.replace(/\s+/g, '');

function readPageConstants(htmlPath) {
  if (!fs.existsSync(htmlPath)) die(`index.html not found at ${htmlPath} (use --index)`);
  const html = fs.readFileSync(htmlPath, 'utf8');
  const flat = squash(html);

  const guards = [
    // buildReal(): binary layout
    "geo.setAttribute('position',newTHREE.BufferAttribute(newUint16Array(bytes.buffer,o,p.v*3),3));o+=p.v*6;",
    "geo.setAttribute('uv',newTHREE.BufferAttribute(newUint16Array(bytes.buffer,o,p.v*2),2,true));o+=p.v*4;",
    'geo.setIndex(newTHREE.BufferAttribute(newUint16Array(bytes.buffer,o,p.i),1));o+=p.i*2+((p.i&1)?2:0);',
    // textures
    "loader.load('scan/t'+p.t+'_'+tag+'.jpg');t.flipY=false;",
    // realMatrix()
    'k=RFT*D.s',
    'm.set(-k,0,0,-(D.o[0]+RAL.ax)*RFT+RAL.tx,0,k,0,(D.o[1]+1.6)*RFT+REAL_LIFT+tune.up,0,0,-k,-(D.o[2]+RAL.az)*RFT+RAL.tz,0,0,0,1);',
    'm.premultiply(newTHREE.Matrix4().makeTranslation(-33,0,-30)).premultiply(newTHREE.Matrix4().makeRotationY(tune.turn*Math.PI/180)).premultiply(newTHREE.Matrix4().makeTranslation(33+tune.ew,0,30+tune.ns));',
    'realMats.forEach(mt=>mt.color.setScalar(tune.bright))',
  ];
  const missing = guards.filter((g) => !flat.includes(squash(g)));
  if (missing.length) {
    die('index.html no longer contains the code this script reproduces. Missing:\n  - ' +
      missing.join('\n  - ') + '\nUpdate export-glb.mjs to match the new buildReal()/realMatrix().');
  }

  const c = html.match(/const\s+REAL_LIFT\s*=\s*([-\d.]+)\s*,\s*RFT\s*=\s*([-\d.]+)\s*,\s*RAL\s*=\s*\{\s*ax\s*:\s*([-\d.]+)\s*,\s*az\s*:\s*([-\d.]+)\s*,\s*tx\s*:\s*([-\d.]+)\s*,\s*tz\s*:\s*([-\d.]+)\s*\}/);
  if (!c) die('Could not find "const REAL_LIFT=..., RFT=..., RAL={...}" in index.html');
  const t = html.match(/const\s+TUNE0\s*=\s*\{([^}]*)\}/);
  if (!t) die('Could not find "const TUNE0={...}" in index.html');
  const TUNE0 = {};
  for (const kv of t[1].split(',')) {
    const [k, v] = kv.split(':').map((s) => s.trim());
    if (k) TUNE0[k] = Number(v);
  }
  for (const k of ['up', 'ew', 'ns', 'turn', 'bright']) {
    if (!Number.isFinite(TUNE0[k])) die(`TUNE0.${k} not found/numeric in index.html`);
  }
  return {
    REAL_LIFT: +c[1], RFT: +c[2], RAL: { ax: +c[3], az: +c[4], tx: +c[5], tz: +c[6] }, TUNE0,
  };
}

// ---------------------------------------------------------------------------
// 2. Decode geo.js  (same layout/order as buildReal())
// ---------------------------------------------------------------------------
function readScanGeo(geoPath) {
  if (!fs.existsSync(geoPath)) die(`geo.js not found at ${geoPath} (use --scan-dir)`);
  const src = fs.readFileSync(geoPath, 'utf8');
  const PREFIX = 'window.__SCANGEO=';
  if (!src.startsWith(PREFIX)) die('geo.js does not start with "window.__SCANGEO="');
  let json = src.slice(PREFIX.length).trimEnd();
  if (json.endsWith(';')) json = json.slice(0, -1);
  let D;
  try { D = JSON.parse(json); } catch (e) { die('geo.js payload is not plain JSON: ' + e.message); }
  if (!Array.isArray(D.o) || D.o.length !== 3 || !Number.isFinite(D.s) || !Array.isArray(D.p) || typeof D.b !== 'string') {
    die('geo.js is missing o[3], s, p[] or b');
  }
  return D;
}

function decodeParts(D) {
  const raw = Buffer.from(D.b, 'base64');                 // == atob() in the page
  if (raw.toString('base64').replace(/=+$/, '') !== D.b.replace(/=+$/, '')) die('geo.js "b" is not clean base64');
  const bytes = new Uint8Array(raw.length); bytes.set(raw); // own, aligned ArrayBuffer
  const dv = new DataView(bytes.buffer);
  let o = 0;
  const u16 = (count) => {                                // little-endian uint16 (what the page reads on x86/ARM)
    if (o + count * 2 > bytes.length) die('geo.js binary block is shorter than the part table says');
    const a = new Uint16Array(count);
    for (let i = 0; i < count; i++) a[i] = dv.getUint16(o + i * 2, true);
    o += count * 2;
    return a;
  };
  const parts = D.p.map((p, n) => {
    const pos = u16(p.v * 3);
    const uv = u16(p.v * 2);
    const idx = u16(p.i);
    if (p.i & 1) o += 2;                                  // padding, as in buildReal()
    // sanity checks on the decoded data (nothing is assumed)
    if (p.i % 3 !== 0) die(`part ${n}: index count ${p.i} is not a multiple of 3`);
    let maxIdx = 0; for (let i = 0; i < idx.length; i++) if (idx[i] > maxIdx) maxIdx = idx[i];
    if (maxIdx >= p.v) die(`part ${n}: index ${maxIdx} out of range (v=${p.v})`);
    return { n, t: p.t, v: p.v, i: p.i, pos, uv, idx };
  });
  if (o !== bytes.length) {
    die(`geo.js binary block is ${bytes.length} bytes but the part table consumes ${o} - the layout differs from buildReal()`);
  }
  return parts;
}

// ---------------------------------------------------------------------------
// 3. JPEG helpers (read size without decoding; textures are embedded untouched)
// ---------------------------------------------------------------------------
function jpegSize(buf) {
  if (buf[0] !== 0xff || buf[1] !== 0xd8) throw new Error('not a JPEG');
  let p = 2;
  while (p + 9 < buf.length) {
    if (buf[p] !== 0xff) { p++; continue; }
    const m = buf[p + 1];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      return { height: buf.readUInt16BE(p + 5), width: buf.readUInt16BE(p + 7) };
    }
    if (m === 0xd8 || (m >= 0xd0 && m <= 0xd7) || m === 0x01 || m === 0xff) { p += (m === 0xff ? 1 : 2); continue; }
    p += 2 + buf.readUInt16BE(p + 2);
  }
  throw new Error('JPEG size marker not found');
}

// glTF pads every bufferView to 4 bytes, so an embedded JPEG is the original bytes followed by 0-3 zero bytes.
function sameJpeg(embedded, original) {
  const e = Buffer.from(embedded.buffer, embedded.byteOffset, embedded.byteLength);
  if (e.length < original.length || e.length - original.length > 3) return false;
  if (!e.subarray(0, original.length).equals(original)) return false;
  return e.subarray(original.length).every((b) => b === 0);
}

// ---------------------------------------------------------------------------
// 4. Node shims so Three's stock GLTFExporter can run without a browser.
//    The canvas is a pass-through: it hands the ORIGINAL JPEG bytes back, so the
//    embedded textures are byte-identical to the files in scan/ (no re-encode).
// ---------------------------------------------------------------------------
class NodeFileReader {
  readAsArrayBuffer(blob) { blob.arrayBuffer().then((ab) => { this.result = ab; this.onloadend && this.onloadend({ target: this }); }); }
  readAsDataURL(blob) {
    blob.arrayBuffer().then((ab) => {
      this.result = `data:${blob.type || 'application/octet-stream'};base64,${Buffer.from(ab).toString('base64')}`;
      this.onloadend && this.onloadend({ target: this });
    });
  }
}
class PassthroughCanvas {
  constructor() { this.width = 0; this.height = 0; this._src = null; this._flipped = false; }
  getContext() {
    return {
      translate: () => {}, scale: (x, y) => { if (y < 0) this._flipped = true; },
      drawImage: (img) => { this._src = img; },
      putImageData: () => { throw new Error('unexpected raw-pixel texture'); },
    };
  }
  toBlob(cb, mime) {
    const img = this._src;
    if (!img || !img.__jpeg) throw new Error('canvas has no JPEG source');
    if (mime !== 'image/jpeg') throw new Error('refusing to re-encode as ' + mime);
    if (this._flipped || this.width !== img.width || this.height !== img.height) throw new Error('refusing to resize/flip (would re-encode)');
    cb(new Blob([img.__jpeg], { type: 'image/jpeg' }));
  }
}
function installExporterShims() {
  globalThis.FileReader = NodeFileReader;
  globalThis.document = { createElement: (tag) => { if (tag === 'canvas') return new PassthroughCanvas(); throw new Error('no DOM: ' + tag); } };
}
function removeExporterShims() { delete globalThis.document; }

// ---------------------------------------------------------------------------
// 5. Placement matrix - literally realMatrix() from the page (tune defaults),
//    optionally followed by a feet->metres scale.
// ---------------------------------------------------------------------------
function placementMatrix(C, D, tune, units) {
  const k = C.RFT * D.s;
  const m = new THREE.Matrix4();
  m.set(-k, 0, 0, -(D.o[0] + C.RAL.ax) * C.RFT + C.RAL.tx,
        0, k, 0, (D.o[1] + 1.6) * C.RFT + C.REAL_LIFT + tune.up,
        0, 0, -k, -(D.o[2] + C.RAL.az) * C.RFT + C.RAL.tz,
        0, 0, 0, 1);
  m.premultiply(new THREE.Matrix4().makeTranslation(-33, 0, -30))
   .premultiply(new THREE.Matrix4().makeRotationY(tune.turn * Math.PI / 180))
   .premultiply(new THREE.Matrix4().makeTranslation(33 + tune.ew, 0, 30 + tune.ns));
  if (units === 'meters') m.premultiply(new THREE.Matrix4().makeScale(1 / C.RFT, 1 / C.RFT, 1 / C.RFT));
  return m;
}

function resolveTune(C) {
  const tune = Object.assign({}, C.TUNE0);
  for (const [k, v] of Object.entries(opt.tune)) {
    if (!['up', 'ew', 'ns', 'turn', 'bright', 'cut'].includes(k)) die(`--tune: unknown key "${k}"`);
    if (typeof v !== 'number' || !Number.isFinite(v)) die(`--tune: "${k}" must be a number`);
    tune[k] = v;
  }
  return tune;
}

// ---------------------------------------------------------------------------
// 6. Build the Three.js scene (same as buildReal) and export
// ---------------------------------------------------------------------------
async function buildAndExport() {
  const C = readPageConstants(resolve(opt.index));
  const tune = resolveTune(C);
  const scanDir = resolve(opt.scanDir);
  const D = readScanGeo(path.join(scanDir, 'geo.js'));
  const parts = decodeParts(D);

  console.log(`geo.js : ${parts.length} parts, ${parts.reduce((s, p) => s + p.v, 0)} vertices, ${parts.reduce((s, p) => s + p.i / 3, 0)} triangles`);
  console.log(`page   : REAL_LIFT=${C.REAL_LIFT} RFT=${C.RFT} RAL=${JSON.stringify(C.RAL)}  TUNE=${JSON.stringify(tune)}`);

  // textures: one per distinct p.t, exactly like mats[p.t] in buildReal()
  const missing = [...new Set(parts.map((p) => p.t))].map((t) => `t${t}_${opt.tex}.jpg`).filter((f) => !fs.existsSync(path.join(scanDir, f)));
  if (missing.length) die(`Missing texture file(s) in ${scanDir}: ${missing.join(', ')}`);

  const mats = {};
  const root = new THREE.Group();
  root.name = 'madresa_scan';
  for (const p of parts) {
    const geo = new THREE.BufferGeometry();
    // positions: the page uploads raw uint16; glTF requires FLOAT positions, and
    // every uint16 is exactly representable as float32, so nothing is lost.
    geo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(p.pos), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(p.uv, 2, true));        // uint16, normalised (as in the page)
    geo.setIndex(new THREE.BufferAttribute(p.idx, 1));                       // uint16

    let mat = mats[p.t];
    if (!mat) {
      const bytes = fs.readFileSync(path.join(scanDir, `t${p.t}_${opt.tex}.jpg`));
      const { width, height } = jpegSize(bytes);
      const tex = new THREE.Texture({ width, height, __jpeg: bytes });
      tex.name = `t${p.t}_${opt.tex}`;
      tex.flipY = false;                                  // as in the page (t.flipY=false)
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.userData.mimeType = 'image/jpeg';
      mat = mats[p.t] = new THREE.MeshBasicMaterial({ map: tex });   // unlit -> KHR_materials_unlit, like the page
      mat.color.setScalar(tune.bright);                   // realMats.forEach(mt=>mt.color.setScalar(tune.bright))
      mat.name = `mat_t${p.t}`;
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `scan_part_${String(p.n).padStart(2, '0')}_t${p.t}`;
    root.add(mesh);
  }

  const M = placementMatrix(C, D, tune, opt.units);
  if (opt.bake) {
    root.children.forEach((m) => m.geometry.applyMatrix4(M));
  } else {
    // The page keeps M as realGroup.matrix. glTF stores nodes as translation/rotation/scale, and
    // M is exactly that kind of matrix (uniform scale + 180 deg turn about Y + translation, det > 0).
    M.decompose(root.position, root.quaternion, root.scale);
    root.updateMatrix();
    if (!root.matrix.equals(M) && root.matrix.elements.some((e, i) => Math.abs(e - M.elements[i]) > 1e-9)) {
      die('placement matrix is not a pure translate/rotate/uniform-scale (cannot be stored as a glTF node)');
    }
  }
  root.userData = {
    generator: 'export-glb.mjs', source: 'geo.js (window.__SCANGEO) + index.html realMatrix()',
    units: opt.units, tex: opt.tex, baked: opt.bake, tune,
    constants: { REAL_LIFT: C.REAL_LIFT, RFT: C.RFT, RAL: C.RAL }, geo: { o: D.o, s: D.s }, parts: parts.length,
  };

  installExporterShims();
  const glb = await new GLTFExporter().parseAsync(root, { binary: true, trs: true, onlyVisible: false });
  removeExporterShims();

  const out = resolve(opt.out);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, Buffer.from(glb));
  console.log(`wrote  : ${out}  (${(glb.byteLength / 1048576).toFixed(2)} MB)`);
  return out;
}

// ---------------------------------------------------------------------------
// 7. Validation: (a) container + JSON checks, (b) reload with Three's GLTFLoader
// ---------------------------------------------------------------------------
async function validateGlb(file) {
  const results = [];
  const check = (name, ok, detail = '') => { results.push(ok); console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  - ' + detail : ''}`); };

  console.log(`\nValidating ${file}`);
  const buf = fs.readFileSync(file);
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);

  // --- container
  check('GLB magic "glTF", version 2', dv.getUint32(0, true) === 0x46546c67 && dv.getUint32(4, true) === 2);
  check('GLB length header equals file size', dv.getUint32(8, true) === buf.length, `${buf.length} bytes`);
  const jsonLen = dv.getUint32(12, true);
  check('first chunk is JSON', dv.getUint32(16, true) === 0x4e4f534a);
  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const binHead = 20 + jsonLen;
  check('second chunk is BIN', dv.getUint32(binHead + 4, true) === 0x004e4942);
  const bin = buf.subarray(binHead + 8, binHead + 8 + dv.getUint32(binHead, true));

  // parameters the exporter stored on the root node
  const rootNode = gltf.nodes.find((n) => n.name === 'madresa_scan');
  if (!rootNode || !rootNode.extras) { check('root node "madresa_scan" with export parameters', false); return false; }
  const P = rootNode.extras;
  console.log(`  info  units=${P.units} tex=${P.tex} baked=${P.baked} tune=${JSON.stringify(P.tune)}`);

  // --- expected data, re-decoded from the ORIGINAL geo.js / jpg files
  const scanDir = resolve(opt.scanDir);
  const D = readScanGeo(path.join(scanDir, 'geo.js'));
  const parts = decodeParts(D);
  const C = readPageConstants(resolve(opt.index));
  const nTex = new Set(parts.map((p) => p.t)).size;

  check(`${parts.length} meshes`, gltf.meshes?.length === parts.length, `found ${gltf.meshes?.length}`);
  check(`${parts.length} mesh nodes under the root`, rootNode.children?.length === parts.length);
  check(`${nTex} materials / textures / images`, gltf.materials?.length === nTex && gltf.textures?.length === nTex && gltf.images?.length === nTex,
    `materials=${gltf.materials?.length} textures=${gltf.textures?.length} images=${gltf.images?.length}`);
  check('KHR_materials_unlit declared (matches MeshBasicMaterial)', (gltf.extensionsUsed || []).includes('KHR_materials_unlit'));

  const bufferViewBytes = (i) => { const bv = gltf.bufferViews[i]; return bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength); };
  let allMesh = true, allTex = true, firstBad = '';
  for (const p of parts) {
    const mi = gltf.nodes.find((n) => n.name === `scan_part_${String(p.n).padStart(2, '0')}_t${p.t}`)?.mesh;
    const prim = gltf.meshes[mi]?.primitives?.[0];
    if (!prim) { allMesh = false; firstBad ||= `part ${p.n}: no primitive`; continue; }
    const acc = (i) => gltf.accessors[i];
    const okGeo = acc(prim.attributes.POSITION).count === p.v && acc(prim.attributes.POSITION).componentType === 5126
      && acc(prim.attributes.TEXCOORD_0).count === p.v && acc(prim.attributes.TEXCOORD_0).componentType === 5123 && acc(prim.attributes.TEXCOORD_0).normalized === true
      && acc(prim.indices).count === p.i;
    if (!okGeo) { allMesh = false; firstBad ||= `part ${p.n}: accessor counts/types differ`; }

    const mat = gltf.materials[prim.material];
    const texIdx = mat?.pbrMetallicRoughness?.baseColorTexture?.index;
    const img = gltf.images[gltf.textures[texIdx]?.source];
    const orig = fs.readFileSync(path.join(scanDir, `t${p.t}_${P.tex}.jpg`));
    const embedded = img && img.bufferView !== undefined ? bufferViewBytes(img.bufferView) : null;
    if (!embedded || img.mimeType !== 'image/jpeg' || !sameJpeg(embedded, orig)) {
      allTex = false; firstBad ||= `part ${p.n}: texture t${p.t} missing or bytes differ from the jpg`;
    }
  }
  check('every mesh: POSITION(float32) / TEXCOORD_0(uint16 norm.) / indices counts match geo.js', allMesh, firstBad);
  check(`every mesh has its texture embedded, bytes identical to scan/tN_${P.tex}.jpg (+ glTF 4-byte padding)`, allTex, firstBad);

  // --- reload with Three.js
  globalThis.self ??= globalThis;
  const loader = new GLTFLoader();
  loader.register((parser) => {                              // Node has no <img>/ImageBitmap: decode only the container, keep the bytes
    parser.textureLoader = {
      setCrossOrigin() { return this; }, setRequestHeader() { return this; }, setPath() { return this; },
      load(url, onLoad, _p, onError) {
        resolveObjectURL(url).arrayBuffer().then((ab) => {
          const bytes = Buffer.from(ab); const { width, height } = jpegSize(bytes);
          const t = new THREE.Texture({ width, height, __jpeg: bytes }); onLoad(t);
        }).catch(onError);
      },
    };
    return { name: 'NodeTextureStub' };
  });
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const loaded = await loader.parseAsync(ab, '');
  loaded.scene.updateMatrixWorld(true);

  const meshes = []; loaded.scene.traverse((o) => o.isMesh && meshes.push(o));
  check(`GLTFLoader reloaded ${parts.length} THREE.Mesh objects`, meshes.length === parts.length, `found ${meshes.length}`);

  // independent (plain-arithmetic) expected placement, not using THREE.Matrix4
  const k = C.RFT * D.s, tn = P.tune, th = tn.turn * Math.PI / 180, c = Math.cos(th), s = Math.sin(th);
  const unit = P.units === 'meters' ? 1 / C.RFT : 1;
  const expected = (qx, qy, qz) => {
    let x = -k * qx + (-(D.o[0] + C.RAL.ax) * C.RFT + C.RAL.tx);
    let y = k * qy + ((D.o[1] + 1.6) * C.RFT + C.REAL_LIFT + tn.up);
    let z = -k * qz + (-(D.o[2] + C.RAL.az) * C.RFT + C.RAL.tz);
    x -= 33; z -= 30;                                         // T1 = translate(-33,0,-30)
    const rx = c * x + s * z, rz = -s * x + c * z;            // Ry(turn)
    x = rx + 33 + tn.ew; z = rz + 30 + tn.ns;                 // T2 = translate(33+ew,0,30+ns)
    return [x * unit, y * unit, z * unit];
  };

  const tol = 1e-3 * unit;
  let nTexOk = 0, posErr = 0, uvErr = 0, idxOk = true, countsOk = true;
  const v3 = new THREE.Vector3();
  const box = new THREE.Box3();
  for (const mesh of meshes) {
    const p = parts.find((q) => mesh.name === `scan_part_${String(q.n).padStart(2, '0')}_t${q.t}`);
    if (!p) { countsOk = false; continue; }
    const g = mesh.geometry, pa = g.attributes.position, ua = g.attributes.uv;
    if (pa.count !== p.v || ua.count !== p.v || g.index.count !== p.i) countsOk = false;
    for (let i = 0; i < p.v; i++) {
      v3.fromBufferAttribute(pa, i).applyMatrix4(mesh.matrixWorld);
      const e = expected(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]);
      posErr = Math.max(posErr, Math.abs(v3.x - e[0]), Math.abs(v3.y - e[1]), Math.abs(v3.z - e[2]));
      uvErr = Math.max(uvErr, Math.abs(ua.getX(i) - p.uv[i * 2] / 65535), Math.abs(ua.getY(i) - p.uv[i * 2 + 1] / 65535));
    }
    for (let i = 0; i < p.i; i++) if (g.index.getX(i) !== p.idx[i]) { idxOk = false; break; }
    const img = mesh.material.map?.image;
    const orig = fs.readFileSync(path.join(scanDir, `t${p.t}_${P.tex}.jpg`));
    const dims = jpegSize(orig);
    if (img && img.width === dims.width && img.height === dims.height && sameJpeg(img.__jpeg, orig)) nTexOk++;
    box.expandByObject(mesh);
  }
  check('reloaded vertex / UV / index counts match geo.js', countsOk);
  check('reloaded indices identical to geo.js', idxOk);
  check(`reloaded world positions match independent placement math`, posErr < tol, `max error ${posErr.toExponential(2)} ${P.units}`);
  check('reloaded UVs equal uint16/65535 from geo.js', uvErr < 1e-6, `max error ${uvErr.toExponential(2)}`);
  check(`reloaded textures present with correct size and bytes on ${nTexOk}/${meshes.length} meshes`, nTexOk === meshes.length);
  const size = box.getSize(new THREE.Vector3());
  console.log(`  info  world bounds (${P.units}): min [${box.min.toArray().map((x) => x.toFixed(2))}]  max [${box.max.toArray().map((x) => x.toFixed(2))}]  size [${size.toArray().map((x) => x.toFixed(2))}]`);

  const ok = results.every(Boolean);
  console.log(ok ? '\nVALIDATION PASSED' : '\nVALIDATION FAILED');
  return ok;
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------
(async () => {
  let file;
  if (opt.validateOnly) {
    file = resolve(opt.validateFile || opt.out);
    if (!fs.existsSync(file)) die(`GLB not found: ${file}`);
  } else {
    file = await buildAndExport();
  }
  if (opt.validate || opt.validateOnly) process.exit((await validateGlb(file)) ? 0 : 2);
})().catch((e) => { console.error(e); process.exit(1); });
