// @vitest-environment node
import { describe, it, expect } from 'vitest';
import type { UserProfile } from '../types';
import { BADGE_IDS } from '../types';
import {
  activeLevel,
  checkBadges,
  getCompletedExtendedTables,
  getExtendedBadgeDefinitions,
  isExtendedUnlocked,
  unlockedMathLevels,
  visibleBadgeDefinitions,
} from '../lib/badges';
import { createNewProfile } from '../lib/storage';
import { getHardestFacts } from '../lib/hardestFacts';
import { homeIdea } from '../lib/homeIdea';
import { mergeProfiles, syncBaseOf } from '../lib/syncMerge';
import { processAnswer } from '../lib/leitner';

function earn(p: UserProfile, id: string): void {
  p.badges.push({ id, earnedDate: '2027-01-01', icon: '' });
}

function unlocked(): UserProfile {
  const p = createNewProfile('Zoé');
  for (let n = 2; n <= 9; n++) {
    earn(p, `${BADGE_IDS.TABLE_PREFIX}${n}`);
    earn(p, `${BADGE_IDS.DIV_TABLE_PREFIX}${n}`);
    earn(p, `${BADGE_IDS.REM_TABLE_PREFIX}${n}`);
  }
  return p;
}

const visibleIds = (p: UserProfile) => new Set(visibleBadgeDefinitions(p).map((d) => d.id));

describe('isExtendedUnlocked (specs §12bis.3)', () => {
  it('vrai dès les 8 badges « Division avec reste par N », pas avant', () => {
    const p = createNewProfile('Zoé');
    expect(isExtendedUnlocked(p)).toBe(false);
    for (let n = 2; n <= 8; n++) earn(p, `${BADGE_IDS.REM_TABLE_PREFIX}${n}`);
    expect(isExtendedUnlocked(p)).toBe(false);
    earn(p, `${BADGE_IDS.REM_TABLE_PREFIX}9`);
    expect(isExtendedUnlocked(p)).toBe(true);
  });

  it('« Grand maître de la division » seul ne débloque pas', () => {
    const p = createNewProfile('Zoé');
    earn(p, BADGE_IDS.REM_GENIE);
    expect(isExtendedUnlocked(p)).toBe(false);
  });

  it('devient le niveau actif, dernier des niveaux débloqués', () => {
    const p = unlocked();
    expect(unlockedMathLevels(p)).toEqual(['mult', 'div', 'rem', 'ext']);
    expect(activeLevel(p)).toBe('ext');
  });
});

describe('badges du niveau 4 (specs §12bis.8)', () => {
  it('masqués tant que le niveau est fermé, 10 badges une fois ouvert', () => {
    expect(visibleIds(createNewProfile('Zoé')).has(BADGE_IDS.EXT_GENIE)).toBe(false);
    expect(visibleIds(unlocked()).has(BADGE_IDS.EXT_GENIE)).toBe(true);
    expect(getExtendedBadgeDefinitions()).toHaveLength(10);
  });

  it('rien n’est attribué avant le déblocage, même boîtes pleines', () => {
    const p = createNewProfile('Zoé');
    p.extendedFacts = p.extendedFacts!.map((f) => ({ ...f, box: 5 as const, introduced: true }));
    expect(checkBadges(p).some((b) => b.id.startsWith('ext-'))).toBe(false);
  });

  it('première maîtrise, grande table de N (boîte 4+), As des dizaines (boîte 5 partout)', () => {
    const p = unlocked();
    p.extendedFacts = p.extendedFacts!.map((f) =>
      f.factor === 7 ? { ...f, box: f.tens === 8 ? (5 as const) : (4 as const), introduced: true } : f,
    );
    const ids = checkBadges(p).map((b) => b.id);
    expect(ids).toContain(BADGE_IDS.EXT_PREMIERE_MAITRISE);
    expect(ids).toContain(`${BADGE_IDS.EXT_TABLE_PREFIX}7`);
    expect(ids).not.toContain(`${BADGE_IDS.EXT_TABLE_PREFIX}8`);
    expect(ids).not.toContain(BADGE_IDS.EXT_GENIE);

    p.extendedFacts = p.extendedFacts.map((f) => ({ ...f, box: 5 as const, introduced: true }));
    expect(checkBadges(p).map((b) => b.id)).toContain(BADGE_IDS.EXT_GENIE);
    expect(getCompletedExtendedTables(p.extendedFacts)).toEqual(new Set([2, 3, 4, 5, 6, 7, 8, 9]));
  });
});

describe('niveau 4 — espace parent et synchro', () => {
  it('les cases ratées remontent dans les faits difficiles, avec une idée pour la maison', () => {
    const p = unlocked();
    p.extendedFacts = p.extendedFacts!.map((f) =>
      f.factor === 7 && f.tens === 8
        ? { ...processAnswer({ ...f, introduced: true }, false, 4000, '2027-01-10', 'keypad'), introduced: true }
        : f,
    );
    const [hard] = getHardestFacts(p, 10, 5, 'math');
    expect(hard).toMatchObject({ kind: 'ext', key: '7x80', factor: 7, tens: 8, errorCount: 1 });
    expect(homeIdea(hard)).toMatchObject({ kind: 'strategy', title: 'Pense en dizaines' });
  });

  it('la fusion garde, case par case, les réponses des deux appareils', () => {
    const base = unlocked();
    const play = (p: UserProfile, factor: number, tens: number, correct: boolean): UserProfile => ({
      ...p,
      extendedFacts: p.extendedFacts!.map((f) =>
        f.factor === factor && f.tens === tens
          ? { ...processAnswer(f, correct, 2000, '2027-01-10', 'keypad'), introduced: true }
          : f,
      ),
    });
    const a = play(structuredClone(base), 7, 8, true);
    const b = play(structuredClone(base), 6, 4, false);
    const merged = mergeProfiles(a, b, syncBaseOf(base));
    const at = (factor: number, tens: number) =>
      merged.extendedFacts!.find((f) => f.factor === factor && f.tens === tens)!;
    expect(at(7, 8)).toMatchObject({ introduced: true, box: 2 });
    expect(at(6, 4)).toMatchObject({ introduced: true, box: 1 });
    expect(at(6, 4).history).toHaveLength(1);
    // L'image du niveau suit le dépôt, comme celles des autres niveaux.
    const remote = { ...structuredClone(base), extendedMysteryTheme: 'ocean' as const };
    const local = { ...structuredClone(base), extendedMysteryTheme: 'forest' as const };
    expect(mergeProfiles(local, remote, syncBaseOf(base)).extendedMysteryTheme).toBe('ocean');
  });
});
