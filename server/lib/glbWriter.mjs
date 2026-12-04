// Minimal GLB writer for coloured boxes. No dependencies.

const CUBE_POS = [];
const CUBE_NOR = [];
const CUBE_IDX = [];
{
  const faces = [
    [[1, 0, 0], [[.5, -.5, -.5], [.5, .5, -.5], [.5, .5, .5], [.5, -.5, .5]]],
    [[-1, 0, 0], [[-.5, -.5, .5], [-.5, .5, .5], [-.5, .5, -.5], [-.5, -.5, -.5]]],
    [[0, 1, 0], [[-.5, .5, -.5], [-.5, .5, .5], [.5, .5, .5], [.5, .5, -.5]]],
    [[0, -1, 0], [[-.5, -.5, .5], [-.5, -.5, -.5], [.5, -.5, -.5], [.5, -.5, .5]]],
    [[0, 0, 1], [[-.5, -.5, .5], [.5, -.5, .5], [.5, .5, .5], [-.5, .5, .5]]],
    [[0, 0, -1], [[.5, -.5, -.5], [-.5, -.5, -.5], [-.5, .5, -.5], [.5, .5, -.5]]],
  ];
  faces.forEach(([n, vs], f) => {
    vs.forEach((v) => { CUBE_POS.push(...v); CUBE_NOR.push(...n); });
    const b = f * 4;
    CUBE_IDX.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
}

/**
 * boxes: [{ matrix: number[16] column-major (unit cube -> world), color: [r,g,b,a], name: string }]
 * One shared cube mesh per colour; the node carries the transform.
 */
export function writeBoxGlb(boxes) {
  const pos = Buffer.from(new Float32Array(CUBE_POS).buffer);
  const nor = Buffer.from(new Float32Array(CUBE_NOR).buffer);
  const idx = Buffer.from(new Uint16Array(CUBE_IDX).buffer);
  const bin = Buffer.concat([pos, nor, idx]);
  const colors = [...new Set(boxes.map((b) => b.color.join(',')))];
  const gltf = {
    asset: { version: '2.0', generator: 'saifee-park interior importer (RoomPlan JSON to boxes)' },
    scene: 0,
    scenes: [{ nodes: boxes.map((_, i) => i) }],
    buffers: [{ byteLength: bin.length }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: pos.length, target: 34962 },
      { buffer: 0, byteOffset: pos.length, byteLength: nor.length, target: 34962 },
      { buffer: 0, byteOffset: pos.length + nor.length, byteLength: idx.length, target: 34963 },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 24, type: 'VEC3', min: [-.5, -.5, -.5], max: [.5, .5, .5] },
      { bufferView: 1, componentType: 5126, count: 24, type: 'VEC3' },
      { bufferView: 2, componentType: 5123, count: 36, type: 'SCALAR' },
    ],
    materials: colors.map((c) => {
      const v = c.split(',').map(Number);
      return {
        pbrMetallicRoughness: { baseColorFactor: v, metallicFactor: 0, roughnessFactor: 0.9 },
        alphaMode: v[3] < 1 ? 'BLEND' : 'OPAQUE',
        doubleSided: true,
      };
    }),
    meshes: colors.map((_, i) => ({ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material: i }] })),
    nodes: boxes.map((b) => ({ name: b.name, mesh: colors.indexOf(b.color.join(',')), matrix: b.matrix })),
  };
  let json = Buffer.from(JSON.stringify(gltf), 'utf8');
  json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
  const binPad = Buffer.concat([bin, Buffer.alloc((4 - (bin.length % 4)) % 4)]);
  const total = 12 + 8 + json.length + 8 + binPad.length;
  const head = Buffer.alloc(12);
  head.write('glTF', 0, 'ascii');
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(total, 8);
  const c1 = Buffer.alloc(8);
  c1.writeUInt32LE(json.length, 0);
  c1.writeUInt32LE(0x4e4f534a, 4);
  const c2 = Buffer.alloc(8);
  c2.writeUInt32LE(binPad.length, 0);
  c2.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, c1, json, c2, binPad]);
}
