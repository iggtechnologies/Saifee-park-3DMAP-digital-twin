// GLB parsing/validation. No dependencies. (The box writer lives in glbWriter.mjs.)

const SUPPORTED_EXT = new Set([
  'KHR_materials_unlit', 'KHR_materials_emissive_strength', 'KHR_materials_clearcoat', 'KHR_materials_transmission',
  'KHR_materials_ior', 'KHR_materials_specular', 'KHR_materials_sheen', 'KHR_materials_volume',
  'KHR_texture_transform', 'KHR_mesh_quantization', 'KHR_lights_punctual',
]);

export function parseGlb(buf) {
  if (buf.length < 20) throw new Error('File is too small to be a GLB.');
  if (buf.toString('ascii', 0, 4) !== 'glTF') throw new Error('Not a binary glTF: the first 4 bytes are not "glTF".');
  const version = buf.readUInt32LE(4);
  if (version !== 2) throw new Error(`Unsupported glTF version ${version}; only glTF 2.0 is supported.`);
  const total = buf.readUInt32LE(8);
  if (total !== buf.length) throw new Error(`GLB header says ${total} bytes but the file has ${buf.length}: the upload is truncated or corrupt.`);
  let off = 12, json = null, bin = null;
  while (off + 8 <= buf.length) {
    const len = buf.readUInt32LE(off), type = buf.readUInt32LE(off + 4);
    const start = off + 8, end = start + len;
    if (end > buf.length) throw new Error('A GLB chunk extends past the end of the file.');
    if (type === 0x4e4f534a && !json) json = JSON.parse(buf.toString('utf8', start, end));
    else if (type === 0x004e4942 && !bin) bin = buf.subarray(start, end);
    off = end + ((4 - (len % 4)) % 4);
  }
  if (!json) throw new Error('GLB has no JSON chunk.');
  return { json, bin };
}

/** @returns {{ok:boolean, errors:string[], warnings:string[], stats:object}} */
export function validateGlb(buf) {
  const errors = [], warnings = [];
  let json;
  try {
    ({ json } = parseGlb(buf));
  } catch (e) {
    return { ok: false, errors: [e.message], warnings, stats: {} };
  }
  for (const ext of json.extensionsRequired ?? []) {
    if (!SUPPORTED_EXT.has(ext)) errors.push(`Requires the glTF extension ${ext}, which the viewer does not support. Re-export without it (Draco/meshopt compression is not supported).`);
  }
  for (const b of json.buffers ?? []) {
    if (b.uri && !b.uri.startsWith('data:')) errors.push('GLB references an external buffer file; the GLB must be self-contained.');
  }
  for (const im of json.images ?? []) {
    if (im.uri && !im.uri.startsWith('data:')) errors.push('GLB references an external image file; the GLB must be self-contained.');
  }
  const meshes = json.meshes ?? [];
  const acc = json.accessors ?? [];
  let triangles = 0, positions = 0;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const m of meshes) {
    for (const p of m.primitives ?? []) {
      const mode = p.mode ?? 4;
      const pos = acc[p.attributes?.POSITION];
      if (pos) {
        positions += pos.count;
        if (pos.min && pos.max) for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], pos.min[i]); max[i] = Math.max(max[i], pos.max[i]); }
      }
      if (mode === 4) triangles += ((p.indices !== undefined ? acc[p.indices]?.count : pos?.count) || 0) / 3;
    }
  }
  if (meshes.length === 0 || positions === 0) {
    errors.push('The file contains no 3D geometry (no meshes with vertex positions). A video or an empty scene cannot be turned into a model.');
  }
  if (triangles === 0 && positions > 0) warnings.push('No triangle meshes found (points or lines only).');
  const size = max.map((v, i) => v - min[i]);
  const bounds = Number.isFinite(min[0]) ? { min, max, size } : null;
  if (bounds) {
    const longest = Math.max(...size);
    if (longest > 200) warnings.push(`Model is ${longest.toFixed(0)} units across. Interiors should be in metres; this looks like millimetres or centimetres.`);
    if (longest < 0.5) warnings.push(`Model is only ${longest.toFixed(2)} units across; it may be in the wrong unit or a single object, not a room.`);
  }
  if (buf.length > 80 * 1024 * 1024) warnings.push(`File is ${(buf.length / 1048576).toFixed(0)} MB; large models may load slowly on modest hardware.`);
  if ((json.images ?? []).length > 24) warnings.push('Many textures; consider reducing the texture count for faster loading.');
  return {
    ok: errors.length === 0, errors, warnings,
    stats: {
      meshes: meshes.length, triangles: Math.round(triangles), materials: (json.materials ?? []).length,
      textures: (json.images ?? []).length, bounds, bytes: buf.length,
    },
  };
}
