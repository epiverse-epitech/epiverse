import { spawn } from 'node:child_process';
import { existsSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { createServer } from 'node:net';

const root = fileURLToPath(new URL('../', import.meta.url));
const api = resolve(root, 'apps/api');
const front = resolve(root, 'apps/app/front-end');
const children = new Set();
let stopping = false;

function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    try { process.kill(-child.pid, 'SIGTERM'); } catch { /* Already exited. */ }
  }
  console.log('\nServeurs arrêtés. Les bases Docker restent disponibles (arrêt : docker compose stop).');
  process.exitCode = code;
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

function run(command, args, cwd = root, env = process.env, persistent = false) {
  if (stopping) throw new Error('Démarrage interrompu.');
  const child = spawn(command, args, { cwd, env, stdio: 'inherit', detached: true });
  children.add(child);
  const finished = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code) => {
      children.delete(child);
      if (persistent && !stopping) {
        console.error(`Le serveur ${command} ${args.join(' ')} s’est arrêté.`);
        stop(code || 1);
      }
      if (code === 0 || stopping) resolve();
      else reject(new Error(`${command} a échoué (code ${code}).`));
    });
  });
  if (persistent) finished.catch((error) => { console.error(error.message); stop(1); });
  return persistent ? child : finished;
}

async function available(port) {
  await new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', () => reject(new Error(`Le port ${port} est occupé. Arrête le serveur existant puis relance npm run dev.`)));
    server.listen(port, '127.0.0.1', () => server.close(resolve));
  });
}

async function ready(url) {
  const deadline = Date.now() + 120_000;
  while (!stopping && Date.now() < deadline) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
      await response.body?.cancel();
      if (response.ok) return;
    } catch { /* Server still starting. */ }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Le serveur ne répond pas : ${url}`);
}

try {
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major < 24 || (major === 24 && minor < 9)) {
    throw new Error(`Node 24.9+ est requis par l’API (version actuelle : ${process.versions.node}). Installe Node 24 puis relance npm run dev.`);
  }
  if (!existsSync(resolve(root, '.env'))) copyFileSync(resolve(root, '.env.example'), resolve(root, '.env'));
  process.loadEnvFile(resolve(root, '.env'));
  const apiEnv = { ...process.env, NODE_ENV: 'development' };
  if (existsSync(resolve(api, '.env'))) {
    // Let Nest/Prisma read their existing configuration from apps/api/.env.
    const { parseEnv } = await import('node:util');
    const { readFileSync } = await import('node:fs');
    Object.assign(apiEnv, parseEnv(readFileSync(resolve(api, '.env'), 'utf8')), process.env);
  }
  apiEnv.DATABASE_URL ??= `postgresql://${encodeURIComponent(process.env.POSTGRES_USER || 'epiverse')}:${encodeURIComponent(process.env.POSTGRES_PASSWORD || 'epiverse_dev')}@localhost:${process.env.POSTGRES_PORT || 5432}/${encodeURIComponent(process.env.POSTGRES_DB || 'epiverse')}?schema=public`;
  const port = Number(apiEnv.PORT || 3000);
  await available(port);
  await available(5173);
  await run('docker', ['compose', 'up', '-d', '--wait', 'postgres', 'redis', 'mongo']);
  for (const cwd of [api, front]) {
    if (!existsSync(resolve(cwd, 'node_modules'))) await run('npm', ['ci'], cwd, cwd === api ? apiEnv : process.env);
  }
  await run('npm', ['exec', '--', 'prisma', 'generate'], api, apiEnv);
  await run('npm', ['exec', '--', 'prisma', 'migrate', 'deploy'], api, apiEnv);
  run('npm', ['run', 'start:dev'], api, apiEnv, true);
  run('npm', ['run', 'dev', '--', '--port', '5173', '--strictPort'], front, {
    ...process.env, VITE_API_URL: '/api', DEV_API_TARGET: `http://localhost:${port}`,
  }, true);
  await Promise.all([ready(`http://localhost:${port}/api/health`), ready('http://localhost:5173/')]);
  if (!stopping) console.log(`\nServeurs prêts et réponses HTTP vérifiées :\n  Front-end : http://localhost:5173/\n  API       : http://localhost:${port}/api/health\n  Swagger   : http://localhost:${port}/api/docs\n\nCtrl+C pour arrêter le front et l’API.`);
} catch (error) {
  console.error(`\n${error.message}`);
  stop(1);
}
