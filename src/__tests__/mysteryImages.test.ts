import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keepMysteryImagesCached, mysteryImageUrl, mysteryThemesOf } from '../lib/mysteryImages';
import { createNewProfile } from '../lib/storage';
import { MYSTERY_THEME_FIELDS } from '../types';

describe('mysteryThemesOf', () => {
  it("rend l'image de chaque matière et de chaque niveau, pas seulement celle des multiplications", () => {
    const profile = createNewProfile('Zoé');
    const themes = mysteryThemesOf(profile);
    expect(themes).toHaveLength(MYSTERY_THEME_FIELDS.length);
    for (const field of MYSTERY_THEME_FIELDS) expect(themes).toContain(profile[field]);
  });
});

describe('keepMysteryImagesCached', () => {
  let sw: EventTarget & { controller: unknown };
  let cached: Set<string>;
  let online: boolean;
  let stop: () => void;
  const fetchMock = vi.fn(async (url: string) => {
    if (!online) throw new TypeError('Failed to fetch');
    cached.add(url); // ce que fait le SW au passage
    return { blob: async () => new Blob() };
  });
  const urls = [1, 2, 3, 4, 5].flatMap((l) => [mysteryImageUrl('ocean', l), mysteryImageUrl('city', l)]);

  beforeEach(() => {
    vi.useFakeTimers();
    fetchMock.mockClear();
    cached = new Set();
    online = true;
    sw = Object.assign(new EventTarget(), { controller: {} as unknown });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('caches', { match: async (url: string) => (cached.has(url) ? {} : undefined) });
    Object.defineProperty(navigator, 'serviceWorker', { value: sw, configurable: true });
  });
  afterEach(() => {
    stop();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    delete (navigator as { serviceWorker?: unknown }).serviceWorker;
  });

  it('télécharge les cinq niveaux de chaque thème, puis plus rien', async () => {
    stop = keepMysteryImagesCached(['ocean', 'city']);
    await vi.advanceTimersByTimeAsync(2000);
    expect([...cached].sort()).toEqual([...urls].sort());

    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchMock).toHaveBeenCalledTimes(urls.length);
  });

  it('attend que le SW contrôle la page : au 1er lancement, rien ne partait dans son cache', async () => {
    sw.controller = null;
    stop = keepMysteryImagesCached(['ocean', 'city']);
    await vi.advanceTimersByTimeAsync(5000);
    expect(fetchMock).not.toHaveBeenCalled();

    sw.controller = {};
    sw.dispatchEvent(new Event('controllerchange'));
    await vi.advanceTimersByTimeAsync(0);
    expect(cached.size).toBe(urls.length);
  });

  it('reprend au retour du réseau ce qui avait échoué', async () => {
    online = false;
    stop = keepMysteryImagesCached(['ocean', 'city']);
    await vi.advanceTimersByTimeAsync(2000);
    expect(cached.size).toBe(0);

    online = true;
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(0);
    expect(cached.size).toBe(urls.length);
  });
});
