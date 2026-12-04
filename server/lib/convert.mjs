// USD/USDZ -> GLB conversion through a locally installed Blender (optional dependency).
// Browsers cannot display USDZ, so it must be converted. Without Blender the importer says so and asks for a GLB.

import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));

const SCRIPT = `
import bpy, sys
argv = sys.argv[sys.argv.index('--') + 1:]
src, dst = argv[0], argv[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.usd_import(filepath=src)
n = len([o for o in bpy.data.objects if o.type == 'MESH'])
if n == 0:
    print('IMPORT_RESULT:NO_MESH')
    sys.exit(3)
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_apply=True, export_yup=True)
print('IMPORT_RESULT:OK:' + str(n))
`;

export function findBlender() {
  const env = process.env.BLENDER_PATH;
  if (env && existsSync(env)) return env;
  const roots = ['C:\\\\Program Files\\\\Blender Foundation', '/Applications/Blender.app/Contents/MacOS', '/usr/bin', '/usr/local/bin', '/snap/bin'];
  for (const r of roots) {
    if (!existsSync(r)) continue;
    if (/blender$/i.test(r) || r.includes('MacOS')) {
      const exe = join(r, 'Blender');
      if (existsSync(exe)) return exe;
    }
    for (const name of ['blender', 'blender.exe']) if (existsSync(join(r, name))) return join(r, name);
    try {
      for (const d of readdirSync(r).sort().reverse()) {
        const exe = join(r, d, 'blender.exe');
        if (existsSync(exe)) return exe;
      }
    } catch { /* ignore */ }
  }
  return null;
}

export function usdzSupport() {
  const exe = findBlender();
  return exe ? { available: true, path: exe } : { available: false, path: null };
}

/** @returns {Promise<void>} resolves when dstGlb has been written; rejects with a user-readable Error. */
export function convertUsdToGlb(srcPath, dstGlb) {
  const exe = findBlender();
  if (!exe) {
    return Promise.reject(Object.assign(new Error('USDZ conversion needs Blender, which was not found on this computer. Install Blender (free, blender.org) or set BLENDER_PATH, or upload the scan as GLB instead.'), { status: 422 }));
  }
  const tmpDir = join(HERE, '..', '.tmp');
  mkdirSync(tmpDir, { recursive: true });
  const script = join(tmpDir, 'usd_to_glb.py');
  writeFileSync(script, SCRIPT);
  return new Promise((resolve, reject) => {
    execFile(exe, ['--background', '--factory-startup', '--python', script, '--', srcPath, dstGlb], { timeout: 180_000, maxBuffer: 20 * 1024 * 1024 }, (err, stdout) => {
      if (/IMPORT_RESULT:OK/.test(stdout) && existsSync(dstGlb)) return resolve();
      if (/IMPORT_RESULT:NO_MESH/.test(stdout)) return reject(Object.assign(new Error('The USDZ opened but contains no mesh geometry, so there is nothing to display.'), { status: 422 }));
      if (err && err.killed) return reject(Object.assign(new Error('USDZ conversion timed out after 3 minutes; the file may be too large.'), { status: 422 }));
      return reject(Object.assign(new Error('Blender could not convert this USDZ file. It may be corrupt or use unsupported features. Try exporting as GLB.'), { status: 422 }));
    });
  });
}
