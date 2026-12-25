// Le jour change à minuit heure locale, plus à minuit UTC. Une version d'avant
// décembre 2026 a daté en UTC ce qui est déjà enregistré, et peut encore tourner
// sur un autre appareil : aucune série ne doit y casser.

import { cleanup, render } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import ParentOverview from '../components/ParentOverview';
import { buildContext } from '../lib/feedback';
import { newFactBudget } from '../lib/leitner';
import { addProfile, loadProfile, normalizeProfile } from '../lib/storage';
import { applyStreakUpdate, getActiveStreak, playedToday, settleStreak, streakAfterSession } from '../lib/streak';
import { mergeProfiles, stableStringify, syncBaseOf } from '../lib/syncMerge';
import { isToday, todayISO } from '../lib/utils';
import type { SessionResult, UserProfile } from '../types';
import { practising, playSession, resetDevices } from './helpers/devices';
import { flushMacrotasks } from './helpers/dom';

const zone = (tz: string) => vi.stubEnv('TZ', tz);
/** Fixe l'horloge à une heure locale (« 2026-10-24T20:00 ») du fuseau courant. */
const at = (local: string) => vi.setSystemTime(new Date(local));

const withLastSession = (p: UserProfile, over: Partial<SessionResult>): UserProfile => ({
  ...p,
  sessionHistory: p.sessionHistory.map((s, i, all) => (i === all.length - 1 ? { ...s, ...over } : s)),
});
/** Une séance jouée maintenant, close comme App la clôt. */
function play(p: UserProfile, id: string): UserProfile {
  const today = todayISO();
  const settled = normalizeProfile(structuredClone(p));
  const played = playSession(settled, today, true, id);
  return withLastSession(
    { ...played, ...streakAfterSession(settled, applyStreakUpdate(settled, today), today) },
    { localDay: true },
  );
}
/** La même, par une version qui date en UTC et ne connaît pas `localDay`. */
function playOld(p: UserProfile, id: string): UserProfile {
  const tz = process.env.TZ!;
  zone('UTC');
  const { localDay: _, ...last } = play(p, id).sessionHistory.at(-1)!;
  const played = play(p, id);
  zone(tz);
  return { ...played, sessionHistory: [...played.sessionHistory.slice(0, -1), last] };
}
const doneToday = (p: UserProfile) => playedToday(p.sessionHistory, p.lastSessionDate, todayISO());
/** Léa sans séance du 23 : la première est celle du scénario. */
const fresh = (): UserProfile => ({ ...practising(), currentStreak: 0, streakFreezes: 0, freezeProgress: 0, lastSessionDate: null, lastMathSessionDate: null });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  resetDevices();
  localStorage.setItem('multiplix-lang', 'fr');
  localStorage.setItem('multiplix-skip-install', '1');
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe('todayISO', () => {
  it.each([
    ['Europe/Paris', '2026-10-24T22:30:00Z', '2026-10-25'], // 0 h 30, heure d'été
    ['Europe/Paris', '2026-10-25T22:30:00Z', '2026-10-25'], // 23 h 30, après le changement
    ['Europe/Paris', '2026-10-25T23:30:00Z', '2026-10-26'],
    ['America/New_York', '2026-10-25T01:00:00Z', '2026-10-24'], // 21 h la veille
    ['America/New_York', '2026-11-02T04:30:00Z', '2026-11-01'], // changement d'heure
    ['America/New_York', '2026-11-02T05:30:00Z', '2026-11-02'],
  ])('%s, %s : %s', (tz, instant, day) => {
    zone(tz);
    vi.setSystemTime(new Date(instant));
    expect(todayISO()).toBe(day);
  });
});

it('isToday admet un jour d’avance, pas deux', () => {
  expect(isToday('2026-10-25', '2026-10-24')).toBe(true);
  expect(isToday('2026-10-26', '2026-10-24')).toBe(false);
  expect(isToday('2026-10-23', '2026-10-24')).toBe(false);
  expect(isToday(null, '2026-10-24')).toBe(false);
});

it('une découverte datée d’un jour d’avance compte dans le plafond du jour', () => {
  const facts = [{ introduced: true, box: 3 as const, introducedAt: '2026-10-25' }, { introduced: false, box: 1 as const }];
  const before = [{ ...facts[0], introducedAt: '2026-10-20' }, facts[1]];
  expect(newFactBudget(before, '2026-10-24', 2) - newFactBudget(facts, '2026-10-24', 2)).toBe(1);
});

it('un avis compte les jours depuis le début au fuseau local', () => {
  zone('America/New_York');
  at('2026-10-24T21:00');
  expect(buildContext({ ...practising(), startDate: '2026-10-23' }).stats!.days_since_start).toBe(1);
});

describe('une séance par jour local, sur un changement d’heure', () => {
  it.each([
    ['Europe/Paris', ['2026-10-24T00:30', '2026-10-25T23:30', '2026-10-26T00:30']],
    ['Europe/Paris', ['2026-03-28T23:30', '2026-03-29T00:30', '2026-03-30T00:30']],
    ['America/New_York', ['2026-10-31T21:00', '2026-11-01T10:00', '2026-11-02T21:00']],
  ])('%s %j', (tz, times) => {
    zone(tz);
    let p = fresh();
    for (const [i, t] of times.entries()) {
      at(t);
      p = play(p, `s${i}`);
    }
    expect(p.currentStreak).toBe(3);
  });

  it('un vrai jour manqué coûte toujours la série', () => {
    zone('Asia/Tokyo');
    at('2026-10-24T08:00');
    const p = play(fresh(), 's');
    at('2026-10-26T08:00');
    expect(getActiveStreak(p, todayISO())).toBe(0);
  });
});

describe('passage à la nouvelle version', () => {
  it.each([
    ['Europe/Paris', '20:00'],
    ['Europe/Paris', '00:30'],
    ['Asia/Tokyo', '08:00'],
    ['America/New_York', '20:30'],
    ['America/New_York', '08:00'],
  ])('%s, chaque jour à %s : la série tient, sans gel', (tz, hour) => {
    zone(tz);
    let p = fresh();
    for (const day of [20, 21, 22]) {
      at(`2026-10-${day}T${hour}`);
      p = playOld(p, `o${day}`);
    }
    expect(p.currentStreak).toBe(3);
    for (const day of [23, 24, 25]) {
      at(`2026-10-${day}T${hour}`);
      expect(settleStreak(p, todayISO()).changed).toBe(false);
      if (!doneToday(p)) p = play(p, `n${day}`);
    }
    expect(p.currentStreak).toBe(6);
  });

  it('rejouer le soir de la mise à jour ne compte pas deux fois ni ne recule la date', () => {
    zone('America/New_York');
    at('2026-10-24T20:30');
    const old = playOld(fresh(), 'o');
    expect(old.lastSessionDate).toBe('2026-10-25');
    const p = play(old, 'n');
    expect(p.currentStreak).toBe(1);
    expect(p.lastSessionDate).toBe('2026-10-25');
  });

  it('l’accueil ferme la séance déjà faite ce soir-là, et l’espace parent la compte aujourd’hui', async () => {
    zone('America/New_York');
    at('2026-10-24T20:30');
    addProfile(playOld(fresh(), 'o'));
    render(<App />);
    await flushMacrotasks(30);
    expect(document.body.textContent).toContain('MathsFait');
    cleanup();
    render(<ParentOverview profile={loadProfile()!} onOpenPage={() => {}} />);
    expect(document.querySelector('.parent-activity-heading')!.textContent).toContain('séance faite');
    cleanup();
    // Le lendemain, la même date est celle du jour : la séance est proposée.
    at('2026-10-25T08:00');
    render(<App />);
    await flushMacrotasks(30);
    expect(document.body.textContent).not.toContain('MathsFait');
  });
});

describe('deux appareils, un seul à jour', () => {
  // Toutes les façons d'alterner sur six jours : un bit par jour, 1 = l'ancien.
  it.each([
    ['America/New_York', '20:30'],
    ['America/New_York', '08:00'],
    ['Asia/Tokyo', '08:00'],
    ['Asia/Tokyo', '18:00'],
    ['Europe/Paris', '00:30'],
    ['Europe/Paris', '18:00'],
  ])('%s, %s : jouer chaque jour ne casse jamais la série sur l’appareil à jour', (tz, hour) => {
    zone(tz);
    const drops: string[] = [];
    for (let pattern = 0; pattern < 64; pattern++) {
      let mine = fresh();
      for (let i = 0; i < 6; i++) {
        at(`2026-10-${22 + i}T${hour}`); // le 25, Paris change d'heure
        const before = mine.currentStreak;
        if (pattern & (1 << i)) {
          const theirs = playOld(structuredClone(mine), `o${i}`);
          mine = normalizeProfile(mergeProfiles(mine, theirs, syncBaseOf(mine)));
        } else if (!doneToday(mine)) {
          mine = play(mine, `n${i}`);
        }
        if (mine.currentStreak < Math.max(1, before)) drops.push(`${pattern.toString(2)} jour ${i}`);
      }
    }
    expect(drops).toEqual([]);
  });

  it('une série que l’ancien a cru cassée sans y jouer est rendue, et les deux copies s’accordent', () => {
    zone('America/New_York');
    at('2026-10-24T18:00');
    const mine = play({ ...practising(), streakFreezes: 0 }, 'n');
    expect(mine.currentStreak).toBe(13);
    const broken = { ...structuredClone(mine), currentStreak: 0, freezeSettledDate: '2026-10-25' };
    const a = mergeProfiles(mine, broken, syncBaseOf(mine));
    const b = mergeProfiles(broken, mine, syncBaseOf(broken));
    expect(a.currentStreak).toBe(13);
    expect(stableStringify(b)).toBe(stableStringify(a));
  });

  it('un vrai jour manqué entre deux séances datées en UTC reste manqué', () => {
    for (const tz of ['Europe/Paris', 'America/New_York']) {
      zone(tz);
      at('2026-10-20T12:00');
      const mine = playOld(fresh(), 'a');
      at('2026-10-22T12:00');
      const theirs = playOld(structuredClone(mine), 'b');
      expect(mergeProfiles(mine, theirs, syncBaseOf(mine)).currentStreak).toBe(1);
    }
  });
});
