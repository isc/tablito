import { MYSTERY_POOL, type MysteryTheme } from '../types';

const START_DELAY_MS = 1500;

/** L'image d'un thème au niveau de finesse d'une boîte Leitner (1..5). */
export function mysteryImageUrl(theme: MysteryTheme, level: number): string {
  return `${import.meta.env.BASE_URL}mystery/${theme}/level-${level}.webp`;
}

/** Tous les thèmes, pas seulement ceux de l'enfant actif : ~2 Mo, fratrie comprise. */
export const MYSTERY_IMAGE_URLS = MYSTERY_POOL.flatMap((theme) =>
  [1, 2, 3, 4, 5].map((level) => mysteryImageUrl(theme, level)),
);

/**
 * Garde toutes les images mystère sur l'appareil, pour qu'elles s'affichent
 * sans réseau. /mystery/ est hors du précache du SW, pour ne pas retarder une
 * mise à jour sur une connexion faible ; il range chaque image au passage de la
 * requête, qui ne doit donc partir qu'une fois la page CONTRÔLÉE.
 * `serviceWorker.ready` ne suffit pas : il se résout avant le `clients.claim()`,
 * et tout le premier lancement échappait au cache.
 *
 * Une par une, pour laisser la connexion à ce que l'enfant attend. Ce qui a
 * échoué est repris au retour du réseau ou de l'app au premier plan. Renvoie la
 * fonction d'arrêt.
 */
export function keepMysteryImagesCached(): () => void {
  const sw = navigator.serviceWorker;
  if (!sw) return () => {};
  const controller = new AbortController();
  const { signal } = controller;
  let running = false;
  let complete = false;

  const run = async () => {
    if (running || complete || !sw.controller || !navigator.onLine || document.hidden) return;
    running = true;
    let failed = false;
    for (const url of MYSTERY_IMAGE_URLS) {
      if (signal.aborted) return;
      try {
        if (await caches.match(url)) continue;
        const res = await fetch(url, { priority: 'low' });
        await res.blob(); // attend la fin du téléchargement, pas les seuls en-têtes
        failed ||= !res.ok;
      } catch {
        failed = true;
      }
    }
    running = false;
    complete = !failed;
  };

  const timer = window.setTimeout(run, START_DELAY_MS);
  sw.addEventListener('controllerchange', run, { signal });
  window.addEventListener('online', run, { signal });
  document.addEventListener('visibilitychange', run, { signal });
  return () => {
    window.clearTimeout(timer);
    controller.abort();
  };
}
