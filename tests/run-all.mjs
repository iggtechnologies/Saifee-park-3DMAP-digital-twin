// Runs every test file in its own process and prints a combined summary. Exit code 1 if anything failed.
// usage: npm test            (server + logic tests; no browser needed)
//        npm test -- --e2e   (also runs the headless-Chrome end-to-end suite; needs Chrome and the built app)
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const files = ['test-validation.mjs', 'test-import.mjs', 'test-persistence.mjs', 'test-routing.mjs', 'test-navigation-api.mjs', 'test-masjid-proximity.mjs', 'test-apk-download.mjs'];
const e2e = process.argv.includes('--e2e');

let pass = 0;
let fail = 0;
const failed = [];
for (const f of files) {
  const r = spawnSync(process.execPath, [join(here, f)], { cwd: root, encoding: 'utf8', timeout: 240_000 });
  const out = (r.stdout ?? '') + (r.stderr ?? '');
  process.stdout.write(out);
  for (const line of out.split(/\r?\n/)) {
    if (line.startsWith('PASS')) pass++;
    else if (line.startsWith('FAIL')) { fail++; failed.push(line); }
  }
  if (r.status !== 0 && !out.includes('FAIL')) { fail++; failed.push(`FAIL  ${f} crashed (exit ${r.status})`); }
}
if (e2e) {
  const r = spawnSync('python', [join(root, 'tests', 'e2e.py')], { cwd: root, encoding: 'utf8', timeout: 900_000 });
  const out = (r.stdout ?? '') + (r.stderr ?? '');
  process.stdout.write(out);
  for (const line of out.split(/\r?\n/)) {
    if (line.startsWith('PASS')) pass++;
    else if (line.startsWith('FAIL')) { fail++; failed.push(line); }
  }
}
console.log(`\n${pass} passed, ${fail} failed`);
if (failed.length) console.log(failed.join('\n'));
process.exit(fail ? 1 : 0);
