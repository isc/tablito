// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  isReconstructed,
  journeyEntryOf,
  journeyMonths,
  journeyOf,
  mergeJourneys,
  MIN_MONTH_ANSWERS,
} from '../lib/journey';
import { createNewProfile, normalizeProfile } from '../lib/storage';
import { mergeProfiles, stableStringify } from '../lib/syncMerge';
import type { Attempt, JourneyEntry, SessionQuestionLog, SessionResult, UserProfile } from '../types';
import { makeSession } from './helpers/sessions';

// ---------------------------------------------------------------------------
// Le parcours (specs §5.2) : le bilan de chaque séance, gardé sans plafond, et
// les mois d'avant reconstitués à partir des réponses des faits.
// ---------------------------------------------------------------------------

const q = (over: Partial<SessionQuestionLog>): SessionQuestionLog => ({
  kind: 'mult',
  a: 7,
  b: 8,
  correct: true,
  responseTimeMs: 3000,
  answeredWith: 56,
  isBonusReview: false,
  inputMode: 'keypad',
  ...over,
});

const attempt = (date: string, correct: boolean, responseTimeMs: number): Attempt => ({
  date,
  correct,
  responseTimeMs,
  answeredWith: null,
});

function logged(date: string, id: string, questions: SessionQuestionLog[]): SessionResult {
  return makeSession(date, { id, questionsCount: questions.length, questions });
}

describe('journeyEntryOf', () => {
  it('fait le bilan de chaque type de question, sans les révisions bonus', () => {
    const entry = journeyEntryOf(
      logged('2026-11-28', 's1', [
        q({ responseTimeMs: 4000 }),
        q({ responseTimeMs: 2000 }),
        q({ correct: false, responseTimeMs: 9000 }),
        q({ kind: 'div', responseTimeMs: 5000 }),
        q({ kind: 'div', responseTimeMs: 1000, isBonusReview: true }),
      ]),
    );
    expect(entry).toEqual({
      id: 's1',
      date: '2026-11-28',
      // Les temps des bonnes réponses, en dixièmes de seconde, du plus court
      // au plus long ; la fausse n'y entre pas.
      by: { mult: [3, [20, 40]], div: [1, [50]] },
    });
  });

  it('rien à dire sans journal de questions, ni sur des révisions bonus seules', () => {
    expect(journeyEntryOf(makeSession('2026-11-28'))).toBeNull();
    expect(journeyEntryOf(logged('2026-11-28', 's1', [q({ isBonusReview: true })]))).toBeNull();
  });

  it('aucun temps quand aucune réponse n’est juste', () => {
    expect(journeyEntryOf(logged('2026-11-28', 's1', [q({ correct: false })]))!.by.mult).toEqual([1, []]);
  });

  it('une séance sans identifiant se reconnaît à son bilan', () => {
    const session = logged('2026-11-28', 'x', [q({})]);
    delete session.id;
    expect(journeyEntryOf(session)!.id).toBe(journeyEntryOf(structuredClone(session))!.id);
  });
});

// Un profil antérieur au parcours : des réponses d'avril et de mai sur 7 × 8,
// une séance enregistrée le 2026-05-20 avec son journal.
function legacyProfile(): UserProfile {
  const p = createNewProfile('Zoé');
  const f = p.facts.find((x) => x.a === 7 && x.b === 8)!;
  f.history = [
    attempt('2026-04-10', false, 9000),
    attempt('2026-04-12', true, 8000),
    attempt('2026-05-02', true, 5000),
    // Le jour de la séance du journal : comptée par la séance, pas deux fois.
    attempt('2026-05-20', true, 3000),
  ];
  p.sessionHistory = [logged('2026-05-20', 's1', [q({ responseTimeMs: 3000 })])];
  delete p.journey;
  return p;
}

describe('journeyOf', () => {
  it('reconstitue les mois d’avant la plus ancienne séance connue, puis ajoute les séances', () => {
    const journey = journeyOf(legacyProfile());
    expect(journey).toEqual([
      { id: 'month:2026-04', date: '2026-04-01', by: { mult: [2, [80]] } },
      { id: 'month:2026-05', date: '2026-05-01', by: { mult: [1, [50]] } },
      { id: 's1', date: '2026-05-20', by: { mult: [1, [30]] } },
    ]);
    expect(journey.map(isReconstructed)).toEqual([true, true, false]);
  });

  it('sans séance journalisée, toute l’histoire des faits est reconstituée', () => {
    const p = legacyProfile();
    p.sessionHistory = [];
    expect(journeyOf(p).map((e) => e.by.mult![0])).toEqual([2, 2]);
  });

  it('ne reconstitue plus une fois le parcours tenu, mais y ajoute les séances qui lui manquent', () => {
    const p = legacyProfile();
    p.journey = [{ id: 'old', date: '2026-01-05', by: { mult: [10, [25]] } }];
    // Une séance jouée par une version qui ne tenait pas le parcours.
    p.sessionHistory.push(logged('2026-06-01', 's2', [q({})]));
    expect(journeyOf(p).map((e) => e.id)).toEqual(['old', 's1', 's2']);
  });

  it('rend le parcours tel quel quand il a déjà tout', () => {
    const p = legacyProfile();
    p.journey = journeyOf(p);
    expect(journeyOf(p)).toBe(p.journey);
  });

  it('un profil créé le tient dès le départ : rien à reconstituer', () => {
    const p = createNewProfile('Léa');
    p.facts[0].history = [attempt('2026-11-01', true, 3000)];
    expect(normalizeProfile(p).journey).toEqual([]);
  });

  it('la normalisation le pose une fois pour toutes', () => {
    const p = normalizeProfile(legacyProfile());
    expect(p.journey!.map((e) => e.id)).toEqual(['month:2026-04', 'month:2026-05', 's1']);
    // La séance du 2026-05-20 tombe de l'historique plafonné : le parcours la
    // garde, et ne reconstitue pas une deuxième fois.
    p.sessionHistory = [];
    expect(normalizeProfile(p).journey!.map((e) => e.id)).toEqual(['month:2026-04', 'month:2026-05', 's1']);
  });
});

describe('journeyMonths', () => {
  const entry = (id: string, date: string, by: JourneyEntry['by']): JourneyEntry => ({ id, date, by });

  it('un point par mois et par type, à partir de MIN_MONTH_ANSWERS réponses', () => {
    const months = journeyMonths([
      entry('a', '2026-10-03', { mult: [MIN_MONTH_ANSWERS - 1, [40]] }),
      entry('b', '2026-11-03', { mult: [8, [50, 50, 50, 50, 50, 50]], conj: [4, [90, 90]] }),
      entry('c', '2026-11-20', { mult: [12, Array<number>(12).fill(30)] }),
    ]);
    expect(months).toEqual({
      mult: [{ month: '2026-11', answers: 20, accuracy: 0.9, medianMs: 3000 }],
    });
  });

  it('le temps du mois : la médiane de toutes ses bonnes réponses, pas celle des séances', () => {
    const months = journeyMonths([
      entry('a', '2026-11-01', { mult: [10, [20, 21, 22]] }),
      entry('b', '2026-11-02', { mult: [10, [60, 61, 62]] }),
      entry('c', '2026-11-03', { mult: [10, [23, 70]] }),
    ]);
    // Médiane des séances : 6,1 s ; celle des huit réponses : 4,15 s.
    expect(months.mult![0].medianMs).toBe(4150);
  });

  it('un mois sans bonne réponse n’a pas de temps', () => {
    expect(journeyMonths([entry('a', '2026-11-01', { rem: [12, []] })]).rem![0]).toMatchObject({
      accuracy: 0,
      medianMs: 0,
    });
  });
});

describe('Parcours et synchro', () => {
  it('les deux appareils réunis, sans doublon', () => {
    const p = normalizeProfile(legacyProfile());
    const a = structuredClone(p);
    const b = structuredClone(p);
    a.journey!.push({ id: 'sur-a', date: '2026-06-02', by: { mult: [5, [20]] } });
    b.journey!.push({ id: 'sur-b', date: '2026-06-01', by: { mult: [5, [25]] } });
    for (const merged of [mergeProfiles(a, b, null), mergeProfiles(b, a, null)]) {
      expect(merged.journey!.map((e) => e.id)).toEqual(['month:2026-04', 'month:2026-05', 's1', 'sur-b', 'sur-a']);
    }
  });

  it('deux séances du même jour, une par appareil : le même ordre des deux côtés', () => {
    // Sans ordre total, chaque appareil gardait le sien, et chaque synchro
    // voyait un profil changé à republier.
    const p = normalizeProfile(legacyProfile());
    const a = structuredClone(p);
    const b = structuredClone(p);
    a.journey!.push({ id: 'z-sur-a', date: '2026-06-01', by: { mult: [5, [20]] } });
    b.journey!.push({ id: 'a-sur-b', date: '2026-06-01', by: { mult: [5, [25]] } });
    const ab = mergeProfiles(a, b, null);
    const ba = mergeProfiles(b, a, null);
    expect(ab.journey!.slice(-2).map((e) => e.id)).toEqual(['a-sur-b', 'z-sur-a']);
    expect(stableStringify(ab.journey)).toBe(stableStringify(ba.journey));
  });

  it('les mois reconstitués viennent d’un seul appareil : celui qui s’arrête le plus tôt', () => {
    const month = (m: string, n: number) => ({ id: `month:${m}`, date: `${m}-01`, by: { mult: [n, [30]] as [number, number[]] } });
    const session = { id: 's-nov', date: '2026-11-03', by: { mult: [5, [30]] as [number, number[]] } };
    // Mis à jour en octobre, A a reconstitué jusqu'à octobre ; B, plus tard,
    // jusqu'à novembre, où son mois recompte la séance que A a déjà.
    const a = [month('2026-09', 40), month('2026-10', 30), session];
    const b = [month('2026-09', 40), month('2026-10', 45), month('2026-11', 5), session];
    for (const merged of [mergeJourneys(a, b), mergeJourneys(b, a)]) {
      expect(merged).toEqual(a);
    }
  });

  it('un appareil qui ne le tient pas encore prend celui de l’autre', () => {
    const p = normalizeProfile(legacyProfile());
    const old = structuredClone(p);
    delete old.journey;
    expect(mergeProfiles(old, p, null).journey).toEqual(p.journey);
    expect(mergeProfiles(p, old, null).journey).toEqual(p.journey);
  });
});
