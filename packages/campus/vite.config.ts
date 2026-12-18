import { execFileSync } from 'node:child_process';
import { defineConfig } from 'vite';

/** Résultat d'une commande git, ou null hors d'un dépôt (image Docker, archive). */
function git(...args: string[]): string | null {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

// Inscrite dans les relevés de performance, pour savoir quel code a été mesuré
const changes = git('status', '--porcelain', '--', 'src', 'dev', 'index.html', 'package.json', 'package-lock.json', 'vite.config.ts');
const buildInfo = {
  commit: git('rev-parse', '--short', 'HEAD') ?? 'N/A',
  branche: git('rev-parse', '--abbrev-ref', 'HEAD') ?? 'N/A',
  modifie: changes === null ? 'N/A' : changes === '' ? 'code commité' : 'avec modifications non commitées',
};

export default defineConfig({
  define: { __BUILD_INFO__: JSON.stringify(buildInfo) },
  // host: true = écouter aussi sur le réseau local, pour ouvrir le banc d'essai depuis un téléphone
  server: { host: true },
  preview: { host: true },
});
