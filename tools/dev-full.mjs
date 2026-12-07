// Development helper: runs the interior API (port 4173) and the Vite dev server (port 5173) together.
import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const run = (cmd, args, shell = false) => spawn(cmd, args, { cwd: root, stdio: 'inherit', shell });
const api = run(process.execPath, ['server/index.mjs']);
const vite = run('npx', ['vite'], process.platform === 'win32');
const stop = () => { api.kill(); vite.kill(); };
process.on('SIGINT', stop);
process.on('exit', stop);
api.on('exit', (c) => { if (c) { console.error('API server stopped'); stop(); } });
vite.on('exit', stop);
