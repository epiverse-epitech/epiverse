// Banc d'essai : joue le rôle de l'app Expo, qui montera le module de la même façon.
// L'écran affiché dépend de l'adresse : ?ecran=campus, ?ecran=creation ou ?ecran=mesure.
import { DEFAULT_LOOK, copyLook, createCampusGame } from '../src';
import { mountBenchmark } from './benchScreen';
import { mountHtmlCreator } from './creatorHtml';
import { openDressingRoom } from './dressingRoom';
import { showToast } from './toast';

const parent = document.getElementById('app');
if (!parent) throw new Error('Élément #app introuvable dans index.html');

const params = new URLSearchParams(location.search);
const screen = params.get('ecran');
/** Carte de départ du campus (?carte=hall, ?carte=amphi), pour aller droit à une salle. */
const startMap = params.get('carte') ?? undefined;

/** Monte l'écran demandé et renvoie de quoi le démonter. */
function mount(target: HTMLElement): () => void {
  if (screen === 'campus') return mountCampus(target);
  if (screen === 'creation') return mountHtmlCreator(target);
  if (screen === 'mesure') return mountBenchmark(target);
  return mountMenu(target);
}

/**
 * Le campus, et ce que l'app fait quand l'avatar entre dans un bâtiment. C'est l'app qui garde
 * l'apparence de l'avatar (plus tard : dans le profil de l'étudiant, via l'API).
 */
function mountCampus(target: HTMLElement): () => void {
  let look = copyLook(DEFAULT_LOOK);
  let dressing = false;

  const game = createCampusGame(target, {
    debug: true,
    look,
    startMap,
    onEnterBuilding: (buildingId) => {
      if (buildingId !== 'dressing-room') {
        showToast(`Entrée : ${buildingId} (la page de l'organisation s'ouvrirait ici)`);
        return;
      }
      if (dressing) return;
      dressing = true;
      openDressingRoom(game, look, (result) => {
        dressing = false;
        if (result) {
          look = result;
          showToast('Nouvelle tenue validée');
        }
      });
    },
  });
  return () => game.destroy();
}

function mountMenu(target: HTMLElement): () => void {
  const menu = document.createElement('nav');
  menu.setAttribute('aria-label', "Écrans du banc d'essai");
  Object.assign(menu.style, {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    padding: '24px',
    font: '17px system-ui, sans-serif',
  });
  menu.innerHTML = `
    <a href="?ecran=campus">Campus : parvis d'Epitech Lyon</a>
    <a href="?ecran=campus&carte=hall">Campus : hall</a>
    <a href="?ecran=campus&carte=amphi">Campus : amphithéâtre</a>
    <a href="?ecran=creation">Création d'avatar</a>
    <a href="?ecran=mesure">Mesure des FPS</a>
  `;
  menu.querySelectorAll('a').forEach((link) => Object.assign(link.style, { color: '#9fd3f0', padding: '10px 0' }));
  target.append(menu);
  return () => menu.remove();
}

const unmount = mount(parent);

// Rechargement à chaud de Vite : démonter l'écran avant de réexécuter ce fichier,
// sinon deux jeux s'empilent dans la page. (Même souci plus tard avec React et son StrictMode.)
import.meta.hot?.dispose(() => unmount());
