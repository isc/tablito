// Cycles de vie des caches du Service Worker.
//
// Le point sensible : les médias lourds (images mystère, MP3) sont lazy-cachés
// et NE DOIVENT PAS être jetés par le `activate` d'un nouveau build. Ils l'ont
// été pendant longtemps (un seul cache, versionné par build) → les images
// et ~55 Mo d'audio repartaient sur le réseau à chaque déploiement.

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { STANDALONE_DOCS, classify } from './cache-config.mjs';

const SCRIPTS = path.dirname(fileURLToPath(import.meta.url));
const SW_SRC = path.join(SCRIPTS, 'sw.js');

const VERSION = '20260101000000';
const LAZY_GROUPS = { audio: ['/audio/'], media: ['/mystery/', '/splash/'] };
const LAZY_VERSIONS = { audio: 'aaaaaaaaaaaa', media: 'mmmmmmmmmmmm' };

const SHELL_CACHE = `tablito-${VERSION}`;
const AUDIO_CACHE = `tablito-audio-${LAZY_VERSIONS.audio}`;
const MEDIA_CACHE = `tablito-media-${LAZY_VERSIONS.media}`;

const ORIGIN = 'https://tablito.app';
const href = (req) => new URL(typeof req === 'string' ? req : req.url, ORIGIN).href;

class FakeCache {
  constructor() { this.entries = new Map(); }
  async put(req, res) { this.entries.set(href(req), res); }
  async add(url) { this.entries.set(new URL(url, 'https://tablito.app').href, { body: url }); }
  async match(req) { return this.entries.get(req.url) ?? null; }
}

class FakeCaches {
  constructor(names = []) {
    this.store = new Map(names.map((n) => [n, new FakeCache()]));
  }
  async open(name) {
    if (!this.store.has(name)) this.store.set(name, new FakeCache());
    return this.store.get(name);
  }
  async keys() { return [...this.store.keys()]; }
  async delete(name) { return this.store.delete(name); }
  async match(req) {
    const key = typeof req === 'string' ? new URL(req, 'https://tablito.app').href : req.url;
    for (const c of this.store.values()) if (c.entries.has(key)) return c.entries.get(key);
    return null;
  }
}

// Charge sw.js avec ses marqueurs substitués (ce que fait scripts/build.mjs).
async function loadSW(existingCaches = [], network = {}, base = '/') {
  const src = (await fs.readFile(SW_SRC, 'utf8'))
    .replaceAll('__VERSION__', JSON.stringify(VERSION))
    .replaceAll('__BASE__', JSON.stringify(base))
    .replaceAll('__ASSETS__', JSON.stringify(['/index.html']))
    .replaceAll('__LAZY_GROUPS__', JSON.stringify(LAZY_GROUPS))
    .replaceAll('__LAZY_VERSIONS__', JSON.stringify(LAZY_VERSIONS))
    .replaceAll('__STANDALONE_DOCS__', JSON.stringify(STANDALONE_DOCS));
  return runSW(src, existingCaches, network);
}

// Réponse minimale : `body` est l'URL réellement demandée au réseau, pour que
// les tests voient d'où vient ce qui a été mis en cache.
class FakeResponse {
  constructor(body, init = {}) {
    this.body = body;
    this.status = init.status ?? 200;
    this.ok = this.status >= 200 && this.status < 300;
    this.type = 'basic';
  }
  clone() { return new FakeResponse(this.body, this); }
}

// Le réseau vu du SW : par défaut, il rend la copie à jour. `stale` simule le
// cache HTTP du navigateur et le CDN de GitHub Pages juste après un
// déploiement : ils rendent encore l'ANCIENNE copie d'une URL déjà servie —
// seule une URL jamais vue (la version en paramètre) part chercher la nouvelle.
// `status` force le code de toutes les réponses (un 404, par exemple).
function makeFetch(fetched, { stale = false, status = 200 } = {}) {
  return async (req) => {
    const url = href(req);
    fetched.push(url);
    const fresh = !stale || new URL(url).searchParams.has('v');
    return new FakeResponse(fresh ? url : `ancienne copie de ${url}`, { status });
  };
}

// Exécute le source d'un SW et renvoie les handlers qu'il enregistre, plus le
// CacheStorage qu'ils manipulent.
function runSW(src, existingCaches, network = {}) {
  const handlers = {};
  const self = {
    addEventListener: (type, fn) => { handlers[type] = fn; },
    location: { origin: 'https://tablito.app' },
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
    registration: { showNotification: async () => {} },
  };
  const caches = new FakeCaches(existingCaches);
  const fetched = [];

  new Function('self', 'caches', 'fetch', 'Response', src)(
    self,
    caches,
    makeFetch(fetched, network),
    FakeResponse,
  );
  return { handlers, caches, fetched };
}

// Fait passer une requête GET dans le handler `fetch` et attend la réponse.
async function get(handlers, url) {
  const request = { method: 'GET', url: new URL(url, 'https://tablito.app').href, mode: 'no-cors' };
  const waits = [];
  let responded = null;
  handlers.fetch({ request, respondWith: (p) => { responded = p; }, waitUntil: (p) => waits.push(p) });
  const response = await responded;
  await Promise.all(waits); // l'écriture en cache, que le SW doit déclarer
  return response;
}

// Fait passer une NAVIGATION dans le handler `fetch`. Renvoie la réponse promise
// par le SW, ou null s'il s'est abstenu — auquel cas le navigateur gère seul.
function navigate(handlers, url) {
  const request = { method: 'GET', url: new URL(url, 'https://tablito.app').href, mode: 'navigate' };
  let responded = null;
  handlers.fetch({ request, respondWith: (p) => { responded = p; } });
  return responded;
}

// Déclenche un évènement de cycle de vie (`install`, `activate`) et attend ses
// `waitUntil`.
async function lifecycle(handlers, type) {
  const waits = [];
  await handlers[type]({ waitUntil: (p) => waits.push(p) });
  await Promise.all(waits);
}

describe('activate', () => {
  it('garde les caches média quand seule la version du build change', async () => {
    const { handlers, caches } = await loadSW([
      'tablito-20251231000000', // shell du build précédent
      AUDIO_CACHE,
      MEDIA_CACHE,
    ]);

    await lifecycle(handlers, 'activate');

    expect((await caches.keys()).sort()).toEqual([AUDIO_CACHE, MEDIA_CACHE].sort());
  });

  it("purge un cache média dont le contenu a changé, sans toucher aux autres groupes", async () => {
    const { handlers, caches } = await loadSW([
      'tablito-media-ancienhash',
      AUDIO_CACHE,
    ]);

    await lifecycle(handlers, 'activate');

    expect(await caches.keys()).toEqual([AUDIO_CACHE]);
  });
});

describe('preview et prod sur la même origine', () => {
  const BASE = '/previews/ma-pr/';

  it('une preview ne purge que ses propres caches', async () => {
    const prod = [SHELL_CACHE, AUDIO_CACHE, 'tablito-media-prod'];
    const { handlers, caches } = await loadSW(
      [...prod, `tablito-${BASE}20251231000000`, 'tablito-/previews/autre/20251231000000'], {}, BASE,
    );

    await lifecycle(handlers, 'activate');

    expect((await caches.keys()).sort()).toEqual([...prod, 'tablito-/previews/autre/20251231000000'].sort());
  });

  it('la prod emporte les caches des previews', async () => {
    const { handlers, caches } = await loadSW([MEDIA_CACHE, `tablito-${BASE}20251231000000`]);

    await lifecycle(handlers, 'activate');

    expect(await caches.keys()).toEqual([MEDIA_CACHE]);
  });

  it('la prod laisse passer les fichiers des previews sans les ranger', async () => {
    const { handlers, caches, fetched } = await loadSW();

    expect(await get(handlers, `${BASE}src/App.js`)).toBe(null);

    expect(fetched).toEqual([]);
    expect(await caches.keys()).toEqual([]);
  });

  it('une preview range les siens sous son préfixe', async () => {
    const { handlers, caches } = await loadSW([], {}, BASE);

    await get(handlers, `${BASE}src/App.js`);

    expect(await caches.keys()).toEqual([`tablito-${BASE}${VERSION}`]);
  });
});

describe('lazy-cache', () => {
  let sw;
  beforeEach(async () => { sw = await loadSW(); });

  it('écrit une image mystère dans le cache média, pas dans le shell', async () => {
    await get(sw.handlers, '/mystery/ocean/level-3.webp');

    expect([...(await sw.caches.open(MEDIA_CACHE)).entries.keys()])
      .toEqual(['https://tablito.app/mystery/ocean/level-3.webp']);
    expect((await sw.caches.open(SHELL_CACHE)).entries.size).toBe(0);
  });

  it("tient le SW en vie jusqu'à la fin de l'écriture", async () => {
    let written = false;
    sw.caches.open = async () => ({ put: () => new Promise((r) => setTimeout(() => { written = true; r(); }, 20)) });

    await get(sw.handlers, '/mystery/ocean/level-3.webp');

    expect(written).toBe(true);
  });

  it('écrit un MP3 dans le cache audio', async () => {
    await get(sw.handlers, '/audio/tts/fr/bravo.mp3');

    expect((await sw.caches.open(AUDIO_CACHE)).entries.size).toBe(1);
  });

  it('laisse le reste dans le cache shell, versionné par build', async () => {
    await get(sw.handlers, '/guide/img/session.png');

    expect((await sw.caches.open(SHELL_CACHE)).entries.size).toBe(1);
  });

  it('ne retouche pas le réseau pour un média déjà caché', async () => {
    await get(sw.handlers, '/mystery/ocean/level-3.webp');
    await get(sw.handlers, '/mystery/ocean/level-3.webp');

    expect(sw.fetched).toEqual(['https://tablito.app/mystery/ocean/level-3.webp']);
  });
});

// Les documents autonomes (guide, specs, previews de PR) ont leur propre
// index.html : si le shell les masquait, on servirait l'app à la place. La liste
// est celle de cache-config.mjs, pas une copie — c'est elle que le build utilise
// aussi pour les exclure du précache.
describe('documents autonomes', () => {
  it('laisse le navigateur gérer leurs navigations', async () => {
    const { handlers } = await loadSW();

    for (const doc of STANDALONE_DOCS) {
      expect(navigate(handlers, doc), doc).toBe(null);
      expect(navigate(handlers, `${doc}en/index.html`), doc).toBe(null);
    }
  });

  it("sert l'index.html précaché pour une navigation de l'app", async () => {
    const { handlers, fetched } = await loadSW();
    await lifecycle(handlers, 'install');
    const afterInstall = fetched.length;

    const page = await navigate(handlers, '/quelque-chose');
    expect(page.body).toBe(`${ORIGIN}/index.html?v=${VERSION}`);
    expect(fetched).toHaveLength(afterInstall); // cold launch : rien ne part sur le réseau
  });
});

// Régression du 03/10/2026 : un appareil mis à jour dans les minutes qui
// suivaient un déploiement restait figé sur la version d'avant. Le nouveau SW
// s'installait, mais son précache passait par le cache HTTP et le CDN (tout est
// servi en max-age=600), qui rendaient encore les anciennes copies — rangées
// sous le nom du NOUVEAU cache. Le SW étant à jour, plus rien ne les revérifiait
// jusqu'au déploiement suivant.
describe('précache', () => {
  it("relit chaque fichier hors cache, version dans l'URL, et le range sous son URL propre", async () => {
    const { handlers, caches, fetched } = await loadSW([], { stale: true });

    await lifecycle(handlers, 'install');

    expect(fetched).toEqual([`${ORIGIN}/index.html?v=${VERSION}`]);
    const page = await (await caches.open(SHELL_CACHE)).match({ url: `${ORIGIN}/index.html` });
    expect(page.body).toBe(`${ORIGIN}/index.html?v=${VERSION}`);
  });

  it("ne range pas une réponse en erreur, et l'install aboutit quand même", async () => {
    const { handlers, caches } = await loadSW([], { status: 404 });

    await lifecycle(handlers, 'install');

    expect((await caches.open(SHELL_CACHE)).entries.size).toBe(0);
  });
});

// Le précache du VRAI build. Sa liste est dressée par une marche de dist/
// (scripts/build.mjs, étape 4) : un fichier écrit après cette marche en est
// absent, sans le moindre message. C'est arrivé à pwa-register.js, de la
// migration nobuild à septembre 2026 : main.js l'importe au démarrage, et à la
// 1re visite il est chargé avant que le SW ne contrôle la page, donc jamais mis
// en cache à la volée. Passé hors ligne avant une 2e visite en ligne, l'app ne
// démarrait plus (la landing statique, elle, s'affichait).
describe('précache du build', () => {
  let out;
  let sw;

  beforeAll(async () => {
    out = await fs.mkdtemp(path.join(os.tmpdir(), 'tablito-build-'));
    await promisify(execFile)(process.execPath, [path.join(SCRIPTS, 'build.mjs')], {
      env: { ...process.env, OUT_DIR: out, BASE: '/', VERSION },
      timeout: 50_000, // tué avant le délai du hook, pour ne plus écrire pendant afterAll
    });
    sw = runSW(await fs.readFile(path.join(out, 'sw.js'), 'utf8'));
    await lifecycle(sw.handlers, 'install');
  }, 60_000); // le build copie public/ (~80 Mo)

  afterAll(() => fs.rm(out, { recursive: true, force: true }));

  it("précache le module d'enregistrement du SW, importé au démarrage de l'app", async () => {
    const cached = await sw.caches.match('/pwa-register.js');
    expect(cached?.body).toBe(`${ORIGIN}/pwa-register.js?v=${VERSION}`);
  });

  it('précache chaque fichier shell de dist/', async () => {
    const shell = (await fs.readdir(out, { recursive: true, withFileTypes: true }))
      .filter((e) => e.isFile())
      .map((e) => '/' + path.relative(out, path.join(e.parentPath, e.name)).split(path.sep).join('/'))
      .filter((rel) => classify(rel) === 'shell')
      .map((rel) => `https://tablito.app${rel}`);

    const precached = [...(await sw.caches.open(SHELL_CACHE)).entries.keys()];
    expect(precached.sort()).toEqual(shell.sort());
  });
});
