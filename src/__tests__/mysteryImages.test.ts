import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keepMysteryImagesCached, mysteryImageUrl, MYSTERY_IMAGE_URLS } from '../lib/mysteryImages';
import { createNewProfile } from '../lib/storage';
import { MYSTERY_THEME_FIELDS } from '../types';

describe('MYSTERY_IMAGE_URLS', () => {
  it("couvre l'image de chaque matière et de chaque niveau d'un enfant, pas seulement les multiplications", () => {
    const profile = createNewProfile('Zoé');
    for (const field of MYSTERY_THEME_FIELDS) {
      for (const level of [1, 2, 3, 4, 5]) {
        expect(MYSTERY_IMAGE_URLS).toContain(mysteryImageUrl(profile[field]!, level));
      }
    }
  });
});

describe('keepMysteryImagesCached', () => {
  let sw: EventTarget & { controller: unknown };
  let cached: Set<string>;
  let networkUp: boolean;
  let stop: () => void;
  const lookup = vi.fn(async (url: string) => (cached.has(url) ? {} : undefined));
  const all = MYSTERY_IMAGE_URLS.length;

  beforeEach(() => {
    vi.useFakeTimers();
    lookup.mockClear();
    cached = new Set();
    networkUp = true;
    sw = Object.assign(new EventTarget(), { controller: {} as unknown });
    vi.stubGlobal('caches', { match: lookup });
    vi.stubGlobal('fetch', async (url: string) => {
      if (!networkUp) throw new TypeError('Failed to fetch');
      cached.add(url); // ce que fait le SW au passage
      return { ok: true, blob: async () => new Blob() };
    });
    Object.defineProperty(navigator, 'serviceWorker', { value: sw, configurable: true });
  });
  afterEach(() => {
    stop();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    delete (navigator as { serviceWorker?: unknown }).serviceWorker;
  });

  it('garde toutes les images, puis ne revérifie plus rien', async () => {
    stop = keepMysteryImagesCached();
    await vi.advanceTimersByTimeAsync(2000);
    expect(cached.size).toBe(all);

    lookup.mockClear();
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(0);
    expect(lookup).not.toHaveBeenCalled();
  });

  it('attend que le SW contrôle la page : au 1er lancement, rien ne partait dans son cache', async () => {
    sw.controller = null;
    stop = keepMysteryImagesCached();
    await vi.advanceTimersByTimeAsync(5000);
    expect(cached.size).toBe(0);

    sw.controller = {};
    sw.dispatchEvent(new Event('controllerchange'));
    await vi.advanceTimersByTimeAsync(0);
    expect(cached.size).toBe(all);
  });

  it('reprend au retour du réseau ce qui avait échoué', async () => {
    networkUp = false;
    stop = keepMysteryImagesCached();
    await vi.advanceTimersByTimeAsync(2000);
    expect(cached.size).toBe(0);

    networkUp = true;
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(0);
    expect(cached.size).toBe(all);
  });
});
