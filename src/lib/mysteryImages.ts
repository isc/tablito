import { MYSTERY_THEME_FIELDS, type MysteryTheme, type UserProfile } from '../types';

const LEVELS = [1, 2, 3, 4, 5];
const START_DELAY_MS = 1500;

/** L'image d'un thème au niveau de finesse d'une boîte Leitner (1..5). */
export function mysteryImageUrl(theme: MysteryTheme, level: number): string {
  return `${import.meta.env.BASE_URL}mystery/${theme}/level-${level}.webp`;
}

/** Les images d'un enfant, matières et niveaux pas encore ouverts compris. */
export function mysteryThemesOf(profile: UserProfile): MysteryTheme[] {
  const themes = MYSTERY_THEME_FIELDS.map((field) => profile[field]);
  return [...new Set(themes.filter((theme) => theme !== undefined))];
}

/**
 * Garde sur l'appareil toutes les images de `themes`, pour qu'elles s'affichent
 * sans réseau. /mystery/ est hors du précache du SW, qui les range au passage
 * de la requête : elle ne doit donc partir qu'une fois la page CONTRÔLÉE.
 * `serviceWorker.ready` ne suffit pas, il se résout avant le `clients.claim()`
 * et tout le premier lancement échappait au cache.
 *
 * Une par une, pour laisser une connexion faible à ce que l'enfant attend. Ce
 * qui a échoué est repris au retour du réseau ou de l'app au premier plan.
 * Renvoie la fonction d'arrêt.
 */
export function keepMysteryImagesCached(themes: MysteryTheme[]): () => void {
  const sw = navigator.serviceWorker;
  if (!sw) return () => {};
  let stopped = false;
  let running = false;

  const run = async () => {
    if (running || !sw.controller || document.visibilityState === 'hidden') return;
    running = true;
    for (const theme of themes) {
      for (const level of LEVELS) {
        if (stopped) return;
        const url = mysteryImageUrl(theme, level);
        try {
          // Lire le corps attend la fin du téléchargement, pas les seuls en-têtes.
          if (!(await caches.match(url))) await (await fetch(url, { priority: 'low' })).blob();
        } catch {
          // Hors ligne ou coupé en route : repris au prochain passage.
        }
      }
    }
    running = false;
  };

  const timer = window.setTimeout(run, START_DELAY_MS);
  sw.addEventListener('controllerchange', run);
  window.addEventListener('online', run);
  document.addEventListener('visibilitychange', run);
  return () => {
    stopped = true;
    window.clearTimeout(timer);
    sw.removeEventListener('controllerchange', run);
    window.removeEventListener('online', run);
    document.removeEventListener('visibilitychange', run);
  };
}
