import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

const viteBin = path.join(ROOT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');

const extraViteArgs = process.argv.slice(2);

const apiProc = spawn(process.execPath, [path.join(ROOT_DIR, 'server', 'index.mjs')], {
  cwd: ROOT_DIR,
  stdio: 'inherit',
  env: process.env,
});

const viteProc = spawn(process.execPath, [viteBin, ...extraViteArgs], {
  cwd: ROOT_DIR,
  stdio: 'inherit',
  env: process.env,
});

let shuttingDown = false;
function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (!apiProc.killed) apiProc.kill();
  if (!viteProc.killed) viteProc.kill();
  process.exit(code);
}

apiProc.on('exit', (code) => {
  if (!shuttingDown) {
    console.error(`[dev:all] 后端服务退出 (code=${code ?? 0})`);
    shutdown(code ?? 1);
  }
});

viteProc.on('exit', (code) => {
  if (!shuttingDown) {
    shutdown(code ?? 0);
  }
});

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
