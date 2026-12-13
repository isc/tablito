// @vitest-environment node
import { describe, it, expect } from 'vitest';
import type { SessionItem, UserProfile } from '../types';
import { BADGE_IDS, extendedAnswer, extendedProduct } from '../types';
import { createNewProfile, normalizeProfile } from '../lib/storage';
import { composeDailySession, MAX_MAINTENANCE } from '../lib/dailyComposer';
import { selectExtendedQuestions } from '../lib/extendedComposer';
import {
  createInitialExtendedFacts,
  getExtendedFactKey,
  parentRemainderKey,
} from '../lib/extendedFacts';
import { getRemainderFactKey } from '../lib/remainderFacts';
import { MIN_QUESTIONS } from '../lib/sessionComposer';
import { itemDisplay } from '../lib/sessionItemView';

const NOW = '2027-01-10';
const mastered = { box: 5 as const, introduced: true, lastSeen: '2027-01-01', nextDue: '2099-12-31' };

// Profil niveau 4 : les trois niveaux précédents en boîte 5 (rien de dû), et
// les badges de déblocage des quatre niveaux.
function level4Profile(): UserProfile {
  const p = createNewProfile('Zoé');
  p.facts = p.facts.map((f) => ({ ...f, ...mastered }));
  p.divisionFacts = p.divisionFacts!.map((f) => ({ ...f, ...mastered }));
  p.remainderFacts = p.remainderFacts!.map((f) => ({ ...f, ...mastered }));
  for (let n = 2; n <= 9; n++) {
    for (const prefix of [BADGE_IDS.TABLE_PREFIX, BADGE_IDS.DIV_TABLE_PREFIX, BADGE_IDS.REM_TABLE_PREFIX]) {
      p.badges.push({ id: `${prefix}${n}`, earnedDate: '2027-01-01', icon: '' });
    }
  }
  return p;
}

const ext = (session: SessionItem[]) =>
  session.flatMap((i) => (i.kind === 'ext' ? [i] : []));

describe('inventaire du niveau 4 (specs §12bis.2)', () => {
  it('64 cases, non commutatives, un chiffre fois des dizaines', () => {
    const facts = createInitialExtendedFacts();
    expect(facts).toHaveLength(64);
    expect(new Set(facts.map((f) => getExtendedFactKey(f.factor, f.tens))).size).toBe(64);
    expect(getExtendedFactKey(7, 8)).not.toBe(getExtendedFactKey(8, 7));
    expect(extendedProduct({ factor: 7, tens: 8 })).toBe(560);
    expect(facts.every((f) => f.box === 1 && !f.introduced)).toBe(true);
  });

  it('la multiplication attend le produit, la division les dizaines', () => {
    const fact = { factor: 7, tens: 8 };
    expect(extendedAnswer({ fact, form: 'mult' })).toBe(560);
    expect(extendedAnswer({ fact, form: 'div' })).toBe(80);
  });

  it('affiche 7 × 80, 80 × 7 ou 560 ÷ 7 selon la forme', () => {
    const base = { kind: 'ext' as const, fact: createInitialExtendedFacts().find((f) => f.factor === 7 && f.tens === 8)!, isIntroduction: false, isRetry: false, isBonusReview: false };
    expect(itemDisplay({ ...base, form: 'mult', swapped: false })).toEqual({ left: 7, op: '×', right: 80 });
    expect(itemDisplay({ ...base, form: 'mult', swapped: true })).toEqual({ left: 80, op: '×', right: 7 });
    expect(itemDisplay({ ...base, form: 'div', swapped: false })).toEqual({ left: 560, op: '÷', right: 7 });
  });

  it('la case parente est la zone du niveau 3 de mêmes coordonnées', () => {
    expect(parentRemainderKey({ factor: 7, tens: 8 })).toBe(getRemainderFactKey(7, 8));
  });

  it('un profil antérieur reçoit ses 64 cases et une image à lui', () => {
    const p = level4Profile();
    delete p.extendedFacts;
    delete p.extendedMysteryTheme;
    const n = normalizeProfile(p);
    expect(n.extendedFacts).toHaveLength(64);
    expect(n.extendedMysteryTheme).toBeDefined();
    expect([n.mysteryTheme, n.divisionMysteryTheme, n.remainderMysteryTheme]).not.toContain(
      n.extendedMysteryTheme,
    );
  });
});

describe('selectExtendedQuestions (specs §12bis.3)', () => {
  it('2 intros au plus, en multiplication dans l’ordre de la case, doubles d’abord', () => {
    const { intros, due } = selectExtendedQuestions(level4Profile(), NOW, 0);
    expect(intros).toHaveLength(2);
    expect(due).toHaveLength(0);
    for (const q of intros) {
      expect(q.form).toBe('mult');
      expect(q.swapped).toBe(false);
      expect(q.fact.factor === 2 || q.fact.tens === 2).toBe(true);
    }
  });

  it('jamais deux intros de même chiffre ni de même produit', () => {
    for (let i = 0; i < 30; i++) {
      const { intros } = selectExtendedQuestions(level4Profile(), NOW, 0);
      const [a, b] = intros;
      expect(a.fact.factor).not.toBe(b.fact.factor);
      expect(extendedProduct(a.fact)).not.toBe(extendedProduct(b.fact));
    }
  });

  it('n’introduit pas une case dont la zone parente est sous la boîte 4', () => {
    const p = level4Profile();
    p.remainderFacts = p.remainderFacts!.map((f) => ({ ...f, box: 3 as const }));
    expect(selectExtendedQuestions(p, NOW, 0).intros).toHaveLength(0);
    // Une seule zone solide : sa case, et elle seule.
    p.remainderFacts = p.remainderFacts.map((f) =>
      f.divisor === 6 && f.quotient === 7 ? { ...f, box: 4 as const } : f,
    );
    const { intros } = selectExtendedQuestions(p, NOW, 0);
    expect(intros.map((q) => getExtendedFactKey(q.fact.factor, q.fact.tens))).toEqual(['6x70']);
  });

  it('pas d’intro au-delà de 3 cases fragiles (plafond du §3.4bis)', () => {
    const p = level4Profile();
    p.extendedFacts = p.extendedFacts!.map((f, i) =>
      i < 4 ? { ...f, introduced: true, box: 1 as const, nextDue: NOW } : f,
    );
    const { intros, due } = selectExtendedQuestions(p, NOW, 0);
    expect(intros).toHaveLength(0);
    expect(due).toHaveLength(4);
  });

  it('les places de l’entretien comptent dans le budget de révisions', () => {
    const p = level4Profile();
    p.extendedFacts = p.extendedFacts!.map((f) => ({ ...f, introduced: true, box: 2 as const, nextDue: NOW }));
    expect(selectExtendedQuestions(p, NOW, 0).due).toHaveLength(15);
    expect(selectExtendedQuestions(p, NOW, 6).due).toHaveLength(9);
  });
});

describe('composeDailySession — niveau 4 actif (specs §12bis.6)', () => {
  it('débloqué : la séance du jour introduit des cases du niveau 4', () => {
    const session = composeDailySession(level4Profile(), NOW);
    const intros = session.filter((i) => i.isIntroduction);
    expect(intros).toHaveLength(2);
    expect(intros.every((i) => i.kind === 'ext')).toBe(true);
    expect(session.indexOf(intros[1])).toBe(1);
  });

  it('sans les 8 badges « Division avec reste par N », la séance reste au niveau 3', () => {
    const p = level4Profile();
    p.badges = p.badges.filter((b) => b.id !== `${BADGE_IDS.REM_TABLE_PREFIX}9`);
    expect(ext(composeDailySession(p, NOW))).toHaveLength(0);
  });

  it('le plancher se comble par des révisions bonus quand rien n’est dû', () => {
    const session = composeDailySession(level4Profile(), NOW);
    expect(session).toHaveLength(MIN_QUESTIONS);
    expect(session.filter((i) => i.isBonusReview)).toHaveLength(MIN_QUESTIONS - 2);
  });

  it('l’entretien des trois niveaux est plafonné quand le niveau 4 remplit la séance', () => {
    const p = level4Profile();
    p.extendedFacts = p.extendedFacts!.map((f) => ({ ...f, introduced: true, box: 2 as const, nextDue: NOW }));
    p.facts = p.facts.map((f, i) => (i < 5 ? { ...f, nextDue: NOW } : f));
    p.divisionFacts = p.divisionFacts!.map((f, i) => (i < 5 ? { ...f, nextDue: NOW } : f));
    p.remainderFacts = p.remainderFacts!.map((f, i) => (i < 5 ? { ...f, nextDue: NOW } : f));
    const session = composeDailySession(p, NOW);
    expect(session).toHaveLength(15);
    expect(session.filter((i) => i.kind !== 'ext')).toHaveLength(MAX_MAINTENANCE);
    expect(session.some((i) => i.isBonusReview)).toBe(false);
  });

  it('le plafond cède jusqu’au plancher plutôt que de poser des révisions bonus', () => {
    const p = level4Profile();
    // Niveau 4 terminé, rien de dû ; 20 faits d'entretien dus.
    p.extendedFacts = p.extendedFacts!.map((f) => ({ ...f, ...mastered }));
    p.facts = p.facts.map((f, i) => (i < 10 ? { ...f, nextDue: NOW } : f));
    p.remainderFacts = p.remainderFacts!.map((f, i) => (i < 10 ? { ...f, nextDue: NOW } : f));
    const session = composeDailySession(p, NOW);
    expect(session).toHaveLength(MIN_QUESTIONS);
    expect(session.some((i) => i.isBonusReview)).toBe(false);
    expect(ext(session)).toHaveLength(0);
  });

  it('l’entretien sert les plus fragiles d’abord, les trois niveaux confondus', () => {
    const p = level4Profile();
    p.extendedFacts = p.extendedFacts!.map((f) => ({ ...f, introduced: true, box: 2 as const, nextDue: NOW }));
    p.facts = p.facts.map((f) => ({ ...f, nextDue: NOW }));
    p.remainderFacts = p.remainderFacts!.map((f, i) =>
      i < 6 ? { ...f, box: 1 as const, nextDue: NOW } : f,
    );
    const maintenance = composeDailySession(p, NOW).filter((i) => i.kind !== 'ext');
    expect(maintenance.every((i) => i.kind === 'rem' && i.fact.box === 1)).toBe(true);
  });

  it('jamais côte à côte : même chiffre, même produit, ou le fait de table de la case', () => {
    const p = level4Profile();
    p.extendedFacts = p.extendedFacts!.map((f) => ({ ...f, introduced: true, box: 2 as const, nextDue: NOW }));
    p.facts = p.facts.map((f) => ({ ...f, nextDue: NOW }));
    const anchor = (i: SessionItem) =>
      i.kind === 'mult'
        ? [i.fact.a, i.fact.b]
        : i.kind === 'ext'
          ? [i.fact.factor, i.fact.tens].sort()
          : [];
    let clashes = 0;
    for (let run = 0; run < 40; run++) {
      const session = composeDailySession(p, NOW);
      for (let k = 1; k < session.length; k++) {
        const a = session[k - 1];
        const b = session[k];
        if (a.kind === 'ext' && b.kind === 'ext') {
          if (a.fact.factor === b.fact.factor || extendedProduct(a.fact) === extendedProduct(b.fact)) clashes++;
        } else if (a.kind === 'ext' || b.kind === 'ext') {
          if (anchor(a).join() === anchor(b).join()) clashes++;
        }
      }
    }
    // L'entrelacement est glouton : il évite le conflit tant qu'un autre choix
    // existe. Sur 15 questions aux chiffres variés, il en existe presque toujours.
    expect(clashes).toBeLessThanOrEqual(2);
  });
});
