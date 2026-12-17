// Écran de mesure des performances (protocole CAMP-01, ticket #124) : on décrit l'appareil, la scène
// de référence tourne, les durées entre deux images sont relevées avec requestAnimationFrame, puis
// le résultat se télécharge en JSON.
import './bench.css';
import { computeStats, createCampusGame, type FrameStats } from '../src';

const WARMUP_MS = 5_000;
const STANDARD_DURATION_S = 60;
const AVATAR_CHOICES = [1, 10, 50] as const;
const STORAGE_KEY = 'campus-mesure-contexte';
const MISSING = 'N/A';
const RENDERING = 'v2 : plusieurs textures par lot sur mobile, ombre des avatars en image';

/** Ce que le navigateur ne sait pas dire : à saisir par la personne qui mesure. */
const FIELDS = [
  ['auteur', 'Auteur'],
  ['appareil', 'Appareil (ex. OnePlus 9 Pro)'],
  ['systeme', 'Système et version'],
  ['processeur', 'Processeur et carte graphique'],
  ['memoire', 'Mémoire'],
  ['frequenceEcran', "Fréquence de l'écran (Hz)"],
  ['reseau', 'Réseau'],
  ['remarques', 'Remarques (batterie, économie d’énergie…)'],
] as const;

type Context = Record<(typeof FIELDS)[number][0], string>;

interface Run {
  frameTimes: number[];
  invalid: string[];
  startedAt: Date;
}

export function mountBenchmark(parent: HTMLElement): () => void {
  const screen = document.createElement('main');
  screen.className = 'bench';
  parent.append(screen);

  const params = new URLSearchParams(location.search);
  // ?duree=5 sert seulement à essayer l'écran : le résultat est alors marqué hors protocole.
  const durationS = Math.max(1, Number(params.get('duree')) || STANDARD_DURATION_S);
  let stop: () => void = () => {};

  const showForm = (): void => {
    stop();
    const saved = readSaved();
    const preset = Number(params.get('avatars'));
    // Contenu fixe : les valeurs saisies sont posées ensuite par la propriété value, jamais en HTML.
    screen.innerHTML = `
      <h1>Mesure des FPS</h1>
      <p>Scène fixe, ${WARMUP_MS / 1000} s de préparation puis ${durationS} s de mesure. Ne touchez à rien,
      gardez l'onglet au premier plan et ne tournez pas l'appareil.</p>
      <form>
        <label class="field">Nombre d'avatars
          <select name="avatars">${AVATAR_CHOICES.map((n) => `<option value="${n}">${n}</option>`).join('')}</select>
        </label>
        ${FIELDS.map(([name, label]) => `<label class="field">${label}<input name="${name}" maxlength="120" autocomplete="off"></label>`).join('')}
        <button type="submit" class="primary">Lancer la mesure</button>
      </form>
      <p><a href="./">Retour au menu</a></p>`;
    const form = screen.querySelector('form')!;
    for (const [name] of FIELDS) (form.elements.namedItem(name) as HTMLInputElement).value = saved[name] ?? '';
    if ((AVATAR_CHOICES as readonly number[]).includes(preset)) {
      (form.elements.namedItem('avatars') as HTMLSelectElement).value = String(preset);
    }
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const data = new FormData(form);
      const context = Object.fromEntries(FIELDS.map(([name]) => [name, String(data.get(name) ?? '').trim()])) as Context;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(context));
      showRun(Number(data.get('avatars')), context);
    });
  };

  const showRun = (avatars: number, context: Context): void => {
    screen.innerHTML = `
      <div class="bench__stage"></div>
      <div class="bench__hud"><span role="status"></span> <button type="button">Annuler</button></div>`;
    const stage = screen.querySelector<HTMLElement>('.bench__stage')!;
    const status = screen.querySelector<HTMLElement>('[role="status"]')!;
    const game = createCampusGame(stage, { screen: 'benchmark', avatars });
    const cancel = record(durationS * 1000, status, (run) => {
      const report = buildReport(run, avatars, durationS, context, stage.querySelector('canvas'));
      showResult(report);
    });
    stop = () => {
      cancel();
      game.destroy();
      stop = () => {};
    };
    screen.querySelector('button')!.addEventListener('click', showForm);
  };

  const showResult = (report: Report): void => {
    stop();
    const { resultats: r } = report;
    screen.innerHTML = `
      <h1>Résultat</h1>
      <p class="bench__warning" role="alert" hidden></p>
      <table>
        <tr><th>FPS médian</th><td>${r.fpsMedian}</td></tr>
        <tr><th>FPS p5</th><td>${r.fpsP5}</td></tr>
        <tr><th>Durée d'image p95</th><td>${r.frameTimeP95Ms} ms</td></tr>
        <tr><th>Durée d'image maximale</th><td>${r.frameTimeMaxMs} ms</td></tr>
        <tr><th>Images / durée</th><td>${r.frames} en ${r.durationS} s</td></tr>
      </table>
      <p>Cibles indicatives du protocole : ordinateur à 60 Hz, FPS p5 ≥ 60 et p95 ≤ 16,7 ms ;
      mobile, 30 FPS et 33,3 ms.</p>
      <div class="actions">
        <button type="button" data-download class="primary">Télécharger le JSON</button>
        <button type="button" data-again>Nouvelle mesure</button>
      </div>
      <label class="field">Résumé à copier dans le ticket<textarea rows="12" readonly></textarea></label>`;
    if (report.invalide.length > 0) {
      const warning = screen.querySelector<HTMLElement>('.bench__warning')!;
      warning.hidden = false;
      warning.textContent = `Relevé à ne pas retenir : ${report.invalide.join(' ; ')}.`;
    }
    screen.querySelector('textarea')!.value = summary(report);
    screen.querySelector('[data-download]')!.addEventListener('click', () => download(report));
    screen.querySelector('[data-again]')!.addEventListener('click', showForm);
  };

  showForm();
  return () => {
    stop();
    screen.remove();
  };
}

/** Prépare, relève les durées d'image pendant durationMs, puis appelle done. Renvoie l'annulation. */
function record(durationMs: number, status: HTMLElement, done: (run: Run) => void): () => void {
  const frameTimes: number[] = [];
  const invalid = new Set<string>();
  const width = window.innerWidth;
  let origin: number | null = null;
  let previous: number | null = null;
  let startedAt = new Date();
  let elapsed = 0;
  let shown = '';
  let handle = 0;

  const onVisibility = (): void => {
    if (document.hidden) invalid.add("l'onglet est passé en arrière-plan");
  };
  const onResize = (): void => {
    if (window.innerWidth !== width) invalid.add('la fenêtre a changé de largeur (rotation ou redimensionnement)');
  };
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('resize', onResize);
  onVisibility();
  const cleanup = (): void => {
    cancelAnimationFrame(handle);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('resize', onResize);
  };

  const show = (text: string): void => {
    // Le texte ne change qu'une fois par seconde, pour ne pas peser sur la mesure
    if (text !== shown) status.textContent = shown = text;
  };

  const tick = (time: number): void => {
    origin ??= time;
    if (time - origin < WARMUP_MS) {
      show(`Préparation : ${Math.ceil((WARMUP_MS - (time - origin)) / 1000)} s`);
    } else if (previous === null) {
      previous = time; // point de départ de la mesure
      startedAt = new Date();
    } else {
      frameTimes.push(time - previous);
      elapsed += time - previous;
      previous = time;
      show(`Mesure : ${Math.floor(elapsed / 1000)} / ${durationMs / 1000} s`);
      if (elapsed >= durationMs) {
        cleanup();
        done({ frameTimes, invalid: [...invalid], startedAt });
        return;
      }
    }
    handle = requestAnimationFrame(tick);
  };
  handle = requestAnimationFrame(tick);
  return cleanup;
}

type Report = ReturnType<typeof buildReport>;

/** Rassemble les conditions du relevé demandées par le protocole. Valeur inconnue : « N/A ». */
function buildReport(
  run: Run,
  avatars: number,
  durationS: number,
  context: Context,
  canvas: HTMLCanvasElement | null,
) {
  const nav = navigator as Navigator & { deviceMemory?: number; brave?: unknown };
  const stats: FrameStats = computeStats(run.frameTimes);
  const invalid = [...run.invalid];
  if (durationS < STANDARD_DURATION_S) invalid.push(`durée de ${durationS} s au lieu de ${STANDARD_DURATION_S} s`);
  if (import.meta.env.DEV) invalid.push('serveur de développement : mesurer la version compilée');
  const filled = Object.fromEntries(FIELDS.map(([name]) => [name, context[name] || MISSING])) as Context;
  return {
    protocole: 'CAMP-01',
    dateUtc: run.startedAt.toISOString(),
    code: { ...__BUILD_INFO__, url: location.href, version: import.meta.env.DEV ? 'développement' : 'compilée' },
    scenario: {
      scene: 'benchmark : carte du campus, avatars sur trajets fixes, caméra fixe au zoom ×1',
      // À changer avec le rendu, pour ne pas comparer des relevés sans savoir ce qui diffère
      rendu: RENDERING,
      avatars,
      utilisateurs: 1,
      dureeDemandeeS: durationS,
      preparationS: WARMUP_MS / 1000,
      iterations: 1,
      methode: 'durées entre rappels requestAnimationFrame ; FPS par fenêtres d’une seconde',
    },
    saisi: filled,
    detecte: {
      navigateur: `${nav.brave ? 'Brave — ' : ''}${nav.userAgent}`,
      // Certains navigateurs, dont Brave, masquent ou modifient les valeurs suivantes
      coeursLogiques: nav.hardwareConcurrency ?? MISSING,
      memoireApproxGo: nav.deviceMemory ?? MISSING,
      rendu: rendererName(),
      fenetreCss: `${window.innerWidth} × ${window.innerHeight}`,
      ecranCss: `${window.screen.width} × ${window.screen.height}`,
      devicePixelRatio: window.devicePixelRatio,
      canvasPx: canvas ? `${canvas.width} × ${canvas.height}` : MISSING,
    },
    invalide: invalid,
    resultats: stats,
    dureesImagesMs: run.frameTimes.map((t) => Math.round(t * 1000) / 1000),
  };
}

function rendererName(): string {
  const gl = document.createElement('canvas').getContext('webgl');
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  const name = gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : MISSING;
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return name;
}

function summary(report: Report): string {
  const { saisi, detecte, resultats: r, scenario, code } = report;
  return [
    `### Relevé FPS (CAMP-01) — ${report.dateUtc}`,
    ...(report.invalide.length > 0 ? [`**À ne pas retenir :** ${report.invalide.join(' ; ')}`] : []),
    `- Auteur : ${saisi.auteur}`,
    `- Code : \`${code.commit}\` (branche \`${code.branche}\`, ${code.modifie}), version ${code.version}`,
    `- Appareil : ${saisi.appareil} ; système : ${saisi.systeme} ; processeur : ${saisi.processeur} ; mémoire : ${saisi.memoire}`,
    `- Écran : ${saisi.frequenceEcran} Hz ; fenêtre ${detecte.fenetreCss} ; DPR ${detecte.devicePixelRatio} ; canvas ${detecte.canvasPx}`,
    `- Navigateur : ${detecte.navigateur}`,
    `- Rendu détecté : ${detecte.rendu}`,
    `- Réseau : ${saisi.reseau} ; remarques : ${saisi.remarques}`,
    `- Scénario : ${scenario.avatars} avatar(s), ${scenario.dureeDemandeeS} s, ${scenario.scene}`,
    `- Rendu : ${scenario.rendu}`,
    `- **FPS médian ${r.fpsMedian} ; FPS p5 ${r.fpsP5} ; durée d'image p95 ${r.frameTimeP95Ms} ms** (max ${r.frameTimeMaxMs} ms, ${r.frames} images)`,
  ].join('\n');
}

function download(report: Report): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `fps-${report.scenario.avatars}avatars-${report.dateUtc.replace(/[:.]/g, '-')}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function readSaved(): Partial<Context> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<Context>;
  } catch {
    return {};
  }
}
